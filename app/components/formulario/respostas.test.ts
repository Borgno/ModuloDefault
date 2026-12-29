import { describe, expect, it } from "vitest";
import type { Campo } from "~/types/formulario";
import { faltando, montarEnvio, visiveis } from "./respostas";

const campos: Campo[] = [
  { id: "nome", label: "Nome", tipo: "text", obrigatorio: true },
  {
    id: "veiculo",
    label: "Veículo",
    tipo: "select",
    obrigatorio: false,
    opcoes: [
      {
        valor: "Carro",
        subCampos: [{ id: "placa", label: "Placa", tipo: "text", obrigatorio: true }],
      },
      { valor: "Moto" },
    ],
  },
  { id: "itens", label: "Itens", tipo: "lista-textos", obrigatorio: true },
  { id: "laudo", label: "Laudo", tipo: "arquivo", obrigatorio: true },
];

describe("formulário público", () => {
  it("a condicional aparece só com a opção escolhida", () => {
    expect(visiveis(campos, { veiculo: "Moto" }).map((c) => c.id)).not.toContain("placa");
    expect(visiveis(campos, { veiculo: "Carro" }).map((c) => c.id)).toContain("placa");
  });

  it("aponta as obrigatórias vazias, inclusive a condicional e a lista só com item em branco", () => {
    expect(
      Object.keys(faltando(campos, { nome: " ", veiculo: "Carro", itens: [" "] }, {})),
    ).toEqual(["nome", "placa", "itens", "laudo"]);
  });

  it("envia só o que está visível, e os arquivos em partes próprias", () => {
    const arquivo = new File(["x"], "x.pdf");
    const form = montarEnvio(
      campos,
      { nome: "Ana", veiculo: "Moto", placa: "sobra", itens: ["pneu", ""] },
      { laudo: [arquivo] },
    );
    expect(JSON.parse(form.get("dados") as string)).toEqual({
      nome: "Ana",
      veiculo: "Moto",
      itens: ["pneu"],
    });
    expect(form.getAll("arquivo:laudo")).toHaveLength(1);
  });
});
