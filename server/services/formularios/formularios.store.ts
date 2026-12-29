import { randomUUID } from "node:crypto";
import { store } from "../../lib/memoryStore";
import { ApiProblem } from "../../lib/problem";
import { inPeriod, matchesTerm, type SearchFilter } from "../../lib/search";
import { paginate, sortBy } from "../pagination";
import type { FormularioRecord, FormulariosStore } from "./formularios.model";

// Formulários em memória. Arquivo do projeto: quem tem banco reescreve este store e mantém o contrato
// do formularios.model.

// Cópia funda: o service não altera o registro guardado, nem a árvore de perguntas.
const copy = (formulario: FormularioRecord): FormularioRecord => structuredClone(formulario);

function stored(id: string) {
  const formulario = store.formularios.get(id);
  if (!formulario) {
    throw new ApiProblem(404, "FORMULARIO_NOT_FOUND", "Formulário não encontrado.");
  }
  return formulario;
}

function matchesFilter(formulario: FormularioRecord, { key, value }: SearchFilter) {
  return key === "titulo" ? matchesTerm(formulario.titulo, value) : true;
}

export const formulariosStore: FormulariosStore = {
  async findById(id) {
    const formulario = store.formularios.get(id);
    return formulario ? copy(formulario) : null;
  },

  async list(query) {
    const filtered = [...store.formularios.values()]
      .filter((f) => !query.text || matchesTerm(f.titulo, query.text))
      .filter((f) => query.filters.every((filter) => matchesFilter(f, filter)))
      .filter((f) => inPeriod(f.criadoEm, query.period));

    const sorted = sortBy(filtered, query.sort, (f, field) => {
      switch (field) {
        case "titulo":
          return f.titulo.toLowerCase();
        case "atualizadoEm":
          return f.atualizadoEm.getTime();
        default:
          return f.criadoEm.getTime();
      }
    });
    const { data, meta } = paginate(sorted, query.page, query.pageSize);
    return { data: data.map(copy), total: meta.total };
  },

  async insert(input) {
    const now = new Date();
    const formulario: FormularioRecord = {
      ...structuredClone(input),
      id: randomUUID(),
      criadoEm: now,
      atualizadoEm: now,
    };
    store.formularios.set(formulario.id, formulario);
    return copy(formulario);
  },

  async update(id, patch) {
    const formulario = stored(id);
    Object.assign(formulario, structuredClone(patch), { atualizadoEm: new Date() });
    return copy(formulario);
  },

  async delete(id) {
    stored(id);
    store.formularios.delete(id);
  },
};
