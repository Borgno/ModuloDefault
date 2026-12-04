import type { SearchFilter, SearchPeriod } from "../../lib/search";
import type { Campo } from "./campos";

// Contrato entre o formularios.service (regra) e o formularios.store (acesso a dados, de cada
// projeto). O store do Default guarda em memória; o projeto com banco troca só o store. As perguntas
// são uma árvore (opção abre condicional): no banco, cabem numa coluna jsonb.

export type FormularioRecord = {
  id: string;
  titulo: string;
  // HTML do editor de texto (negrito, itálico, sublinhado, link). Null sem descrição.
  descricao: string | null;
  campos: Campo[];
  criadoPorId: string;
  criadoEm: Date;
  atualizadoEm: Date;
};

export type NewFormulario = Pick<
  FormularioRecord,
  "titulo" | "descricao" | "campos" | "criadoPorId"
>;

// `atualizadoEm` o store acerta sozinho.
export type FormularioPatch = Pick<FormularioRecord, "titulo" | "descricao" | "campos">;

// A busca já interpretada pelo service (parseSearch).
export type FormularioListQuery = {
  text: string | null;
  filters: SearchFilter[];
  period: SearchPeriod;
  // Campo, com "-" na frente para decrescente: titulo, criadoEm ou atualizadoEm.
  sort: string;
  page: number;
  pageSize: number;
};

export type FormulariosStore = {
  findById(id: string): Promise<FormularioRecord | null>;
  list(query: FormularioListQuery): Promise<{ data: FormularioRecord[]; total: number }>;
  insert(input: NewFormulario): Promise<FormularioRecord>;
  // Erro 404 quando o formulário não existe.
  update(id: string, patch: FormularioPatch): Promise<FormularioRecord>;
  delete(id: string): Promise<void>;
};
