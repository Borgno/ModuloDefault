import type { Campo, SubCampo, TipoCampo } from "~/types/formulario";

// Operações do editor sobre a árvore de perguntas, sem mutar o estado: cada uma devolve a lista nova.
// Um caminho aponta para uma pergunta principal ({ campo }) ou para uma condicional dentro de uma
// opção ({ campo, opcao, sub }).
export type Caminho = { campo: number; opcao?: number; sub?: number };

export const TIPOS: { value: TipoCampo; label: string }[] = [
  { value: "text", label: "Texto" },
  { value: "checkbox", label: "Caixa de seleção" },
  { value: "select", label: "Lista" },
  { value: "lista-textos", label: "Lista de textos" },
  { value: "arquivo", label: "Arquivo (anexo)" },
];

export const temOpcoes = (tipo: TipoCampo) => tipo === "checkbox" || tipo === "select";

// O id é a chave da resposta: nasce uma vez e não muda quando a pergunta é editada.
export function novoId() {
  return `campo_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
}

export function novoCampo(): Campo {
  return { id: novoId(), label: "", tipo: "text", obrigatorio: false };
}

const ehSub = (caminho: Caminho) => caminho.opcao !== undefined && caminho.sub !== undefined;

function irmaos(campos: Campo[], caminho: Caminho): SubCampo[] {
  if (!ehSub(caminho)) return campos;
  const opcao = campos[caminho.campo].opcoes![caminho.opcao!];
  opcao.subCampos ??= [];
  return opcao.subCampos;
}

const indice = (caminho: Caminho) => (ehSub(caminho) ? caminho.sub! : caminho.campo);

function editar(campos: Campo[], fn: (copia: Campo[]) => void) {
  const copia = structuredClone(campos);
  fn(copia);
  return copia;
}

export function pegar(campos: Campo[], caminho: Caminho): SubCampo {
  return irmaos(structuredClone(campos), caminho)[indice(caminho)];
}

// Trocar o tipo cria a primeira opção ou tira as que não valem mais, como o editor antigo.
export function atualizar(campos: Campo[], caminho: Caminho, mudanca: Partial<SubCampo>) {
  return editar(campos, (copia) => {
    const lista = irmaos(copia, caminho);
    const campo = { ...lista[indice(caminho)], ...mudanca };
    if (mudanca.tipo) {
      if (temOpcoes(mudanca.tipo)) campo.opcoes ??= [{ valor: "" }];
      else delete campo.opcoes;
      if (mudanca.tipo !== "checkbox") delete campo.permiteMultiplas;
      if (mudanca.tipo !== "arquivo") {
        delete campo.permiteMultiplosArquivos;
        delete campo.tiposArquivo;
      }
      if (mudanca.tipo !== "text") delete campo.formato;
    }
    lista[indice(caminho)] = campo;
  });
}

export function adicionar(campos: Campo[], dentroDe?: { campo: number; opcao: number }) {
  return editar(campos, (copia) => {
    if (!dentroDe) copia.push(novoCampo());
    else irmaos(copia, { ...dentroDe, sub: 0 }).push(novoCampo());
  });
}

export function remover(campos: Campo[], caminho: Caminho) {
  return editar(campos, (copia) => {
    irmaos(copia, caminho).splice(indice(caminho), 1);
  });
}

export function mover(campos: Campo[], caminho: Caminho, direcao: -1 | 1) {
  return editar(campos, (copia) => {
    const lista = irmaos(copia, caminho);
    const de = indice(caminho);
    const para = de + direcao;
    if (para < 0 || para >= lista.length) return;
    [lista[de], lista[para]] = [lista[para], lista[de]];
  });
}

// Arrastar uma pergunta principal: tira da posição de origem e põe na de destino, de uma vez.
export function reordenar(campos: Campo[], de: number, para: number) {
  return editar(campos, (copia) => {
    if (de === para || para < 0 || para >= copia.length || !copia[de]) return;
    const [campo] = copia.splice(de, 1);
    copia.splice(para, 0, campo);
  });
}

export function adicionarOpcao(campos: Campo[], caminho: Caminho) {
  return editar(campos, (copia) => {
    const campo = irmaos(copia, caminho)[indice(caminho)];
    (campo.opcoes ??= []).push({ valor: "" });
  });
}

export function atualizarOpcao(campos: Campo[], caminho: Caminho, opcao: number, valor: string) {
  return editar(campos, (copia) => {
    irmaos(copia, caminho)[indice(caminho)].opcoes![opcao].valor = valor;
  });
}

export function removerOpcao(campos: Campo[], caminho: Caminho, opcao: number) {
  return editar(campos, (copia) => {
    irmaos(copia, caminho)[indice(caminho)].opcoes!.splice(opcao, 1);
  });
}

// Perguntas principais e as condicionais dentro das opções.
export function contarPerguntas(campos: Campo[]) {
  return campos.reduce(
    (total, campo) =>
      total +
      1 +
      (campo.opcoes ?? []).reduce((soma, opcao) => soma + (opcao.subCampos?.length ?? 0), 0),
    0,
  );
}
