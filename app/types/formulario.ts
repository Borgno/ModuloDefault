// Espelha os schemas de server/routes/formularios/formularios.schemas.ts. O frontend não importa o
// servidor (regra do ESLint), então o contrato é repetido aqui.

export type TipoCampo = "text" | "checkbox" | "select" | "lista-textos" | "arquivo";
export type TipoArquivo = "pdf" | "imagem" | "word" | "planilha";
export type FormatoTexto = "email" | "telefone" | "numero";

type CampoBase = {
  id: string;
  label: string;
  tipo: TipoCampo;
  obrigatorio: boolean;
  permiteMultiplas?: boolean;
  permiteMultiplosArquivos?: boolean;
  // Só para arquivo. Sem a lista, vale qualquer arquivo.
  tiposArquivo?: TipoArquivo[];
  // Só para texto. Sem ele, texto livre.
  formato?: FormatoTexto;
};

export type SubCampo = CampoBase & { opcoes?: { valor: string }[] };
export type Campo = CampoBase & { opcoes?: { valor: string; subCampos?: SubCampo[] }[] };

export type Formulario = {
  id: string;
  titulo: string;
  descricao: string | null;
  campos: Campo[];
  criadoEm: string;
  atualizadoEm: string;
};

export type SaveFormularioInput = {
  titulo: string;
  descricao: string | null;
  campos: Campo[];
};
