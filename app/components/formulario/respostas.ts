import { erroDeFormato } from "~/lib/formulario/formatos";
import type { Campo, SubCampo } from "~/types/formulario";

// Estado do formulário sendo respondido: o valor de cada pergunta pelo id, e os arquivos à parte.
export type Valores = Record<string, string | string[]>;
export type Arquivos = Record<string, File[]>;

export const ehMultipla = (campo: SubCampo) =>
  campo.tipo === "lista-textos" || (campo.tipo === "checkbox" && Boolean(campo.permiteMultiplas));

// As perguntas que estão na tela: as principais e as condicionais da opção escolhida.
export function visiveis(campos: Campo[], valores: Valores): SubCampo[] {
  return campos.flatMap((campo) => {
    const valor = valores[campo.id];
    const escolhidas = Array.isArray(valor) ? valor : valor ? [valor] : [];
    return [
      campo,
      ...(campo.opcoes ?? [])
        .filter((opcao) => escolhidas.includes(opcao.valor))
        .flatMap((opcao) => opcao.subCampos ?? []),
    ];
  });
}

// Regras de obrigatória e de formato, para mostrar o erro antes de enviar. O projeto que recebe as
// respostas confere de novo no servidor dele.
export function faltando(campos: Campo[], valores: Valores, arquivos: Arquivos) {
  const erros: Record<string, string> = {};
  for (const campo of visiveis(campos, valores)) {
    if (campo.tipo === "text") {
      const valor = valores[campo.id];
      const erro = erroDeFormato(campo.formato, typeof valor === "string" ? valor.trim() : "");
      if (erro) erros[campo.id] = erro;
    }
    if (!campo.obrigatorio) continue;
    if (campo.tipo === "arquivo") {
      if (!arquivos[campo.id]?.length) erros[campo.id] = "Anexe um arquivo.";
      continue;
    }
    const valor = valores[campo.id];
    const preenchido = Array.isArray(valor)
      ? valor.some((item) => item.trim() !== "")
      : Boolean(valor?.trim());
    if (!preenchido) erros[campo.id] = "Responda esta pergunta.";
  }
  return erros;
}

// O corpo do envio para a rota de respostas do projeto: só as perguntas visíveis, listas sem item
// vazio, e os arquivos em partes "arquivo:<id>".
export function montarEnvio(campos: Campo[], valores: Valores, arquivos: Arquivos) {
  const form = new FormData();
  const dados: Valores = {};
  for (const campo of visiveis(campos, valores)) {
    if (campo.tipo === "arquivo") {
      for (const arquivo of arquivos[campo.id] ?? []) form.append(`arquivo:${campo.id}`, arquivo);
      continue;
    }
    const valor = valores[campo.id];
    if (valor === undefined) continue;
    dados[campo.id] = Array.isArray(valor) ? valor.filter((item) => item.trim() !== "") : valor;
  }
  form.append("dados", JSON.stringify(dados));
  return form;
}
