// Regras dos campos de um formulário que o schema da rota não cobre: opções só onde fazem sentido,
// e ids únicos na árvore inteira (o id é a chave da resposta em `dados`).

import type { FormatoTexto, TipoArquivo } from "./formatos";

export type TipoCampo = "text" | "checkbox" | "select" | "lista-textos" | "arquivo";

type CampoBase = {
  id: string;
  label: string;
  tipo: TipoCampo;
  obrigatorio: boolean;
  permiteMultiplas?: boolean;
  permiteMultiplosArquivos?: boolean;
  tiposArquivo?: TipoArquivo[];
  formato?: FormatoTexto;
};
export type SubCampo = CampoBase & { opcoes?: { valor: string }[] };
export type Campo = CampoBase & { opcoes?: { valor: string; subCampos?: SubCampo[] }[] };

export type ErroCampo = { field: string; message: string };

const TEM_OPCOES = new Set<TipoCampo>(["checkbox", "select"]);

// Tira o que não vale para o tipo, como o editor antigo fazia ao trocar o tipo: opção esquecida
// num campo de texto viraria coluna fantasma nas respostas e na planilha.
function limpar<T extends SubCampo>(campo: T, opcoes: T["opcoes"]): T {
  const limpo: T = { ...campo, opcoes: TEM_OPCOES.has(campo.tipo) ? opcoes : undefined };
  if (campo.tipo !== "checkbox") delete limpo.permiteMultiplas;
  if (campo.tipo !== "arquivo") delete limpo.permiteMultiplosArquivos;
  // Lista vazia é o mesmo que sem lista; repetido sai.
  if (campo.tipo !== "arquivo" || !campo.tiposArquivo?.length) delete limpo.tiposArquivo;
  else limpo.tiposArquivo = [...new Set(campo.tiposArquivo)];
  if (campo.tipo !== "text") delete limpo.formato;
  if (limpo.opcoes === undefined) delete limpo.opcoes;
  return limpo;
}

export function normalizarCampos(campos: Campo[]): { campos: Campo[]; erros: ErroCampo[] } {
  const erros: ErroCampo[] = [];
  const vistos = new Set<string>();

  function conferir(campo: SubCampo, field: string) {
    if (vistos.has(campo.id)) {
      erros.push({ field: `${field}.id`, message: "Há duas perguntas com o mesmo id." });
    }
    vistos.add(campo.id);
    if (TEM_OPCOES.has(campo.tipo) && !campo.opcoes?.length) {
      erros.push({ field: `${field}.opcoes`, message: "Adicione ao menos uma opção." });
    }
  }

  const normalizados = campos.map((campo, i) => {
    conferir(campo, `campos.${i}`);
    const opcoes = campo.opcoes?.map((opcao, j) => {
      const subCampos = opcao.subCampos?.map((sub, k) => {
        conferir(sub, `campos.${i}.opcoes.${j}.subCampos.${k}`);
        return limpar(sub, sub.opcoes);
      });
      return subCampos?.length ? { valor: opcao.valor, subCampos } : { valor: opcao.valor };
    });
    return limpar(campo, opcoes);
  });

  return { campos: normalizados, erros };
}
