import type { FormatoTexto } from "~/types/formulario";

// As regras de server/services/formularios/formatos.ts, repetidas porque o front não importa o
// servidor. Dão o erro antes do envio; quem recebe a resposta confere de novo.
export const FORMATOS: { value: FormatoTexto | "livre"; label: string }[] = [
  { value: "livre", label: "Texto livre" },
  { value: "email", label: "E-mail" },
  { value: "telefone", label: "Telefone" },
  { value: "numero", label: "Número" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NUMERO_RE = /^\d{1,12}([.,]\d{1,2})?$/;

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
