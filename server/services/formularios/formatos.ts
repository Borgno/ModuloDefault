// Formato de uma pergunta de texto. O front repete as regras em app/lib/formulario/formatos.ts.
export const FORMATOS_TEXTO = ["email", "telefone", "numero"] as const;
export type FormatoTexto = (typeof FORMATOS_TEXTO)[number];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Número positivo com até duas casas, vírgula ou ponto na decimal e sem separador de milhar: "1.234"
// seria ambíguo entre mil e um vírgula dois.
const NUMERO_RE = /^\d{1,12}([.,]\d{1,2})?$/;

// Mensagem de erro para o valor fora do formato, ou null quando o valor serve.
export function erroDeFormato(formato: FormatoTexto | undefined, valor: string): string | null {
  if (!formato || valor === "") return null;
  if (formato === "email") {
    return valor.length <= 254 && EMAIL_RE.test(valor) ? null : "Informe um e-mail válido.";
  }
  if (formato === "numero") {
    return NUMERO_RE.test(valor) && /[1-9]/.test(valor)
      ? null
      : "Informe um número maior que zero, com até duas casas decimais e sem ponto de milhar.";
  }
  const digitos = valor.replace(/\D/g, "").length;
  return digitos >= 10 && digitos <= 13 ? null : "Informe o telefone com DDD.";
}

// Tipos de arquivo que uma pergunta de anexo pode exigir. O front repete a lista, com as extensões, em
// app/lib/formulario/tiposArquivo.ts. Conferir o arquivo enviado (extensão e conteúdo) fica com o
// projeto que recebe as respostas.
export const TIPOS_ARQUIVO = ["pdf", "imagem", "word", "planilha"] as const;
export type TipoArquivo = (typeof TIPOS_ARQUIVO)[number];
