import type { TipoArquivo } from "~/types/formulario";

// Os tipos de server/services/formularios/formatos.ts, repetidos porque o front não importa o servidor.
// Aqui só a extensão é conferida, para avisar antes do envio; o projeto que recebe o arquivo confere
// também o conteúdo.
export const TIPOS_ARQUIVO: { value: TipoArquivo; label: string; extensoes: string[] }[] = [
  { value: "pdf", label: "PDF", extensoes: [".pdf"] },
  { value: "imagem", label: "Imagem", extensoes: [".jpg", ".jpeg", ".png", ".webp"] },
  { value: "word", label: "Word", extensoes: [".doc", ".docx"] },
  { value: "planilha", label: "Excel", extensoes: [".xls", ".xlsx"] },
];

const NOMES: Record<TipoArquivo, string> = {
  pdf: "PDF",
  imagem: "imagem (JPG, PNG ou WEBP)",
  word: "Word",
  planilha: "Excel",
};

const extensoesDe = (tipos: TipoArquivo[]) =>
  TIPOS_ARQUIVO.filter((tipo) => tipos.includes(tipo.value)).flatMap((tipo) => tipo.extensoes);

// Valor do atributo accept do input de arquivo. Sem tipos, undefined: qualquer arquivo.
export function acceptDe(tipos: TipoArquivo[] | undefined) {
  return tipos?.length ? extensoesDe(tipos).join(",") : undefined;
}

export function tipoAceito(arquivo: File, tipos: TipoArquivo[] | undefined) {
  if (!tipos?.length) return true;
  const ponto = arquivo.name.lastIndexOf(".");
  const extensao = ponto === -1 ? "" : arquivo.name.slice(ponto).toLowerCase();
  return extensoesDe(tipos).includes(extensao);
}

// "PDF", "PDF ou Word", "PDF, Word ou Excel".
export function nomesDosTipos(tipos: TipoArquivo[]) {
  const nomes = tipos.map((tipo) => NOMES[tipo]);
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} ou ${nomes.at(-1)}` : nomes[0];
}

// A mesma mensagem do servidor.
export const mensagemDeTipo = (tipos: TipoArquivo[]) => `Envie só arquivo ${nomesDosTipos(tipos)}.`;
