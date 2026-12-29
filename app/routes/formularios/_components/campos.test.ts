import { describe, expect, it } from "vitest";
import type { Campo } from "~/types/formulario";
import {
  adicionar,
  adicionarOpcao,
  atualizar,
  mover,
  remover,
  removerOpcao,
  reordenar,
} from "./campos";

const base: Campo[] = [
  { id: "a", label: "A", tipo: "text", obrigatorio: false },
  { id: "b", label: "B", tipo: "checkbox", obrigatorio: false, opcoes: [{ valor: "Sim" }] },
];

describe("operações do editor", () => {
  it("trocar para lista cria a primeira opção, e voltar para texto tira as opções", () => {
    const lista = atualizar(base, { campo: 0 }, { tipo: "select" });
    expect(lista[0].opcoes).toEqual([{ valor: "" }]);
    expect(atualizar(lista, { campo: 0 }, { tipo: "text" })[0]).not.toHaveProperty("opcoes");
  });

  it("sair de checkbox tira a seleção múltipla", () => {
    const multipla = atualizar(base, { campo: 1 }, { permiteMultiplas: true });
    expect(atualizar(multipla, { campo: 1 }, { tipo: "select" })[1]).not.toHaveProperty(
      "permiteMultiplas",
    );
  });

  it("adiciona, edita, move e remove pergunta condicional dentro da opção", () => {
    let campos = adicionar(base, { campo: 1, opcao: 0 });
    campos = adicionar(campos, { campo: 1, opcao: 0 });
    campos = atualizar(campos, { campo: 1, opcao: 0, sub: 1 }, { label: "Segunda" });
    campos = mover(campos, { campo: 1, opcao: 0, sub: 1 }, -1);
    expect(campos[1].opcoes![0].subCampos!.map((s) => s.label)).toEqual(["Segunda", ""]);
    campos = remover(campos, { campo: 1, opcao: 0, sub: 0 });
    expect(campos[1].opcoes![0].subCampos).toHaveLength(1);
  });

  it("mover além da ponta não faz nada, e nada muta a lista original", () => {
    expect(mover(base, { campo: 0 }, -1)).toEqual(base);
    adicionarOpcao(base, { campo: 1 });
    removerOpcao(base, { campo: 1 }, 0);
    expect(base[1].opcoes).toEqual([{ valor: "Sim" }]);
  });
});

describe("reordenar", () => {
  const lista: Campo[] = ["a", "b", "c", "d"].map((id) => ({
    id,
    label: id.toUpperCase(),
    tipo: "text",
    obrigatorio: false,
  }));
  const ids = (campos: Campo[]) => campos.map((c) => c.id);

  it("leva a última para o topo de uma vez, sem mutar a original", () => {
    expect(ids(reordenar(lista, 3, 0))).toEqual(["d", "a", "b", "c"]);
    expect(ids(lista)).toEqual(["a", "b", "c", "d"]);
  });

  it("leva a primeira para o meio", () => {
    expect(ids(reordenar(lista, 0, 2))).toEqual(["b", "c", "a", "d"]);
  });

  it("destino fora da lista ou igual à origem não muda nada", () => {
    expect(reordenar(lista, 1, 1)).toEqual(lista);
    expect(reordenar(lista, 1, 4)).toEqual(lista);
    expect(reordenar(lista, 4, 0)).toEqual(lista);
  });

  it("leva junto as condicionais da pergunta", () => {
    expect(reordenar(base, 1, 0)[0].opcoes).toEqual([{ valor: "Sim" }]);
  });
});
