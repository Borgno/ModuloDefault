import { describe, expect, it } from "vitest";
import { ehHtml, normalizarHtml, textoParaHtml } from "./richText";

describe("richText", () => {
  it("reconhece a descrição gravada pelo editor", () => {
    expect(ehHtml("<p>Olá</p>")).toBe(true);
    expect(ehHtml("Preencha até sexta.\nObrigado")).toBe(false);
    expect(ehHtml("a < b > c")).toBe(false);
  });

  it("converte a descrição antiga em um parágrafo por linha, escapando o texto", () => {
    expect(textoParaHtml("Linha 1\nLinha <2>")).toBe("<p>Linha 1</p><p>Linha &lt;2&gt;</p>");
    expect(textoParaHtml("<p>já é HTML</p>")).toBe("<p>já é HTML</p>");
    expect(textoParaHtml("")).toBe("");
  });

  it("trata o editor vazio como descrição vazia", () => {
    expect(normalizarHtml("<p></p>")).toBe("");
    expect(normalizarHtml("<p>a</p>")).toBe("<p>a</p>");
  });
});
