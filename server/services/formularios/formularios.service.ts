import { isDeepStrictEqual } from "node:util";
import { changedFields } from "../../lib/changes";
import { ApiProblem } from "../../lib/problem";
import { parseSearch } from "../../lib/search";
import { recordAudit } from "../audit/audit.service";
import { normalizarCampos, type Campo } from "./campos";
import type { FormularioRecord } from "./formularios.model";
import { formulariosStore } from "./formularios.store";

// Criador de formulários: título, descrição e a árvore de perguntas. O que o projeto faz com o
// formulário (link público, respostas, anexos) fica no projeto, que lê as perguntas daqui.

export type PublicFormulario = {
  id: string;
  titulo: string;
  descricao: string | null;
  campos: Campo[];
  criadoEm: string;
  atualizadoEm: string;
};

function toPublic(formulario: FormularioRecord): PublicFormulario {
  return {
    id: formulario.id,
    titulo: formulario.titulo,
    descricao: formulario.descricao,
    campos: formulario.campos,
    criadoEm: formulario.criadoEm.toISOString(),
    atualizadoEm: formulario.atualizadoEm.toISOString(),
  };
}

export type FormularioInput = {
  titulo: string;
  descricao: string | null;
  campos: Campo[];
};

// Ids únicos na árvore e opção onde o tipo pede, que o schema da rota não cobre. Tira também o que
// não vale para o tipo (opção esquecida num campo de texto, por exemplo).
function validar(input: FormularioInput) {
  const { campos, erros } = normalizarCampos(input.campos);
  if (erros.length > 0) {
    throw new ApiProblem(422, "VALIDATION_FAILED", "Os dados enviados são inválidos.", {
      errors: erros,
    });
  }
  return campos;
}

// --- Leitura -------------------------------------------------------------------------------------

export type ListFormulariosQuery = {
  search?: string;
  sort: string;
  page: number;
  pageSize: number;
};

// Chaves de `campo:valor` da busca de formulários. `de:` e `ate:` (data de criação) valem em toda lista.
export const FORMULARIO_SEARCH_KEYS = ["titulo"] as const;

export async function listFormularios(query: ListFormulariosQuery) {
  const { search, ...rest } = query;
  const { data, total } = await formulariosStore.list({
    ...parseSearch(search, FORMULARIO_SEARCH_KEYS),
    ...rest,
  });
  return {
    data: data.map(toPublic),
    meta: { page: query.page, pageSize: query.pageSize, total },
  };
}

async function getRecord(id: string) {
  const formulario = await formulariosStore.findById(id);
  if (!formulario) {
    throw new ApiProblem(404, "FORMULARIO_NOT_FOUND", "Formulário não encontrado.");
  }
  return formulario;
}

export async function getFormulario(id: string) {
  return toPublic(await getRecord(id));
}

// --- Escrita -------------------------------------------------------------------------------------

export async function createFormulario(actorId: string, input: FormularioInput) {
  const campos = validar(input);
  const formulario = await formulariosStore.insert({
    titulo: input.titulo,
    descricao: input.descricao,
    campos,
    criadoPorId: actorId,
  });
  await recordAudit({
    actorId,
    action: "formulario.created",
    targetType: "formulario",
    targetId: formulario.id,
    targetLabel: formulario.titulo,
    data: { titulo: formulario.titulo, perguntas: campos.length },
  });
  return toPublic(formulario);
}

// O editor manda o formulário inteiro. O audit guarda o de/para do título e só marca que a descrição
// ou as perguntas mudaram: o HTML e a árvore inteiros a cada edição pesariam no histórico.
export async function updateFormulario(actorId: string, id: string, input: FormularioInput) {
  const before = await getRecord(id);
  const campos = validar(input);

  const changes: Record<string, unknown> = changedFields(
    { titulo: before.titulo },
    { titulo: input.titulo },
  );
  if (input.descricao !== before.descricao) changes.descricao = true;
  if (!isDeepStrictEqual(campos, before.campos)) changes.campos = true;
  if (Object.keys(changes).length === 0) return toPublic(before);

  const formulario = await formulariosStore.update(id, {
    titulo: input.titulo,
    descricao: input.descricao,
    campos,
  });
  await recordAudit({
    actorId,
    action: "formulario.updated",
    targetType: "formulario",
    targetId: id,
    targetLabel: formulario.titulo,
    data: changes,
  });
  return toPublic(formulario);
}

export async function deleteFormulario(actorId: string, id: string) {
  const before = await getRecord(id);
  await formulariosStore.delete(id);
  await recordAudit({
    actorId,
    action: "formulario.deleted",
    targetType: "formulario",
    targetId: id,
    targetLabel: before.titulo,
    data: { titulo: before.titulo, perguntas: before.campos.length },
  });
}
