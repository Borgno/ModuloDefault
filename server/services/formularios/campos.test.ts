import { describe, expect, it } from "vitest";
import { normalizarCampos, type Campo } from "./campos";

const texto = (id: string): Campo => ({ id, label: "Nome", tipo: "text", obrigatorio: true });

describe("normalizarCampos", () => {
  it("tira opções e flags que não valem para o tipo", () => {
    const { campos, erros } = normalizarCampos([
      { ...texto("a"), opcoes: [{ valor: "sobra" }], permiteMultiplas: true },
      { id: "b", label: "Doc", tipo: "arquivo", obrigatorio: false, permiteMultiplas: true },
      {
        id: "c",
        label: "Cor",
        tipo: "select",
        obrigatorio: false,
        permiteMultiplosArquivos: true,
        opcoes: [{ valor: "Azul", subCampos: [] }],
      },
    ]);

    expect(erros).toEqual([]);
    expect(campos).toEqual([
      texto("a"),
      { id: "b", label: "Doc", tipo: "arquivo", obrigatorio: false },
      { id: "c", label: "Cor", tipo: "select", obrigatorio: false, opcoes: [{ valor: "Azul" }] },
    ]);
  });

  it("mantém as perguntas condicionais e limpa cada uma pelo próprio tipo", () => {
    const { campos } = normalizarCampos([
      {
        id: "a",
        label: "Tem veículo?",
        tipo: "checkbox",
        obrigatorio: true,
        permiteMultiplas: false,
        opcoes: [
          {
            valor: "Sim",
            subCampos: [{ ...texto("placa"), opcoes: [{ valor: "sobra" }] }],
          },
        ],
      },
    ]);

    expect(campos[0].opcoes?.[0].subCampos).toEqual([texto("placa")]);
    expect(campos[0].permiteMultiplas).toBe(false);
  });

  it("recusa id repetido em qualquer nível e lista sem opção", () => {
    const { erros } = normalizarCampos([
      texto("a"),
      {
        id: "b",
        label: "Lista",
        tipo: "select",
        obrigatorio: false,
        opcoes: [{ valor: "X", subCampos: [texto("a")] }],
      },
      { id: "c", label: "Vazia", tipo: "checkbox", obrigatorio: false, opcoes: [] },
    ]);

    expect(erros).toEqual([
      { field: "campos.1.opcoes.0.subCampos.0.id", message: "Há duas perguntas com o mesmo id." },
      { field: "campos.2.opcoes", message: "Adicione ao menos uma opção." },
    ]);
  });
});
