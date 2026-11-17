import { describe, expect, it } from "vitest";
import { MarkerError, markedModules, stripMarkers } from "./markers";

const source = [
  "import a from 'a';",
  "// @modulo:notificacoes",
  "import b from 'b';",
  "// @modulo:chat",
  "import c from 'c';",
  "// @modulo:fim",
  "// @modulo:fim",
  "export default [",
  "  a,",
  "  {/* @modulo:chat */}",
  "  c,",
  "  {/* @modulo:fim */}",
  "];",
].join("\n");

describe("stripMarkers", () => {
  it("mantém tudo, marcadores incluídos, com os módulos instalados", () => {
    expect(stripMarkers(source, new Set(["notificacoes", "chat"]))).toBe(source);
  });

  it("tira o trecho do módulo ausente, e o aninhado junto com o de fora", () => {
    expect(stripMarkers(source, new Set())).toBe(
      ["import a from 'a';", "export default [", "  a,", "];"].join("\n"),
    );
  });

  it("tira só o trecho interno quando falta o módulo aninhado", () => {
    expect(stripMarkers(source, new Set(["notificacoes"]))).toBe(
      [
        "import a from 'a';",
        "// @modulo:notificacoes",
        "import b from 'b';",
        "// @modulo:fim",
        "export default [",
        "  a,",
        "];",
      ].join("\n"),
    );
  });

  it("aceita # e <!-- --> como comentário", () => {
    const text = [
      "A=1",
      "# @modulo:x",
      "B=2",
      "# @modulo:fim",
      "<!-- @modulo:x -->",
      "texto",
      "<!-- @modulo:fim -->",
    ].join("\n");
    expect(stripMarkers(text, new Set())).toBe("A=1");
  });

  it("não deixa linha em branco dobrada nem no começo do arquivo", () => {
    const text = [
      "// @modulo:x",
      "import x;",
      "// @modulo:fim",
      "",
      "a;",
      "",
      "// @modulo:x",
      "b;",
      "// @modulo:fim",
      "",
      "c;",
    ].join("\n");
    expect(stripMarkers(text, new Set())).toBe(["a;", "", "c;"].join("\n"));
  });

  it("recusa trecho sem fim e fim sem trecho", () => {
    expect(() => stripMarkers("// @modulo:x\nlinha", new Set())).toThrow(MarkerError);
    expect(() => stripMarkers("linha\n// @modulo:fim", new Set())).toThrow(MarkerError);
  });

  it("ignora o marcador no meio de uma linha de código", () => {
    const text = 'const s = "// @modulo:x";';
    expect(stripMarkers(text, new Set())).toBe(text);
  });
});

describe("markedModules", () => {
  it("lista os módulos citados, sem o fim", () => {
    expect([...markedModules(source)].sort()).toEqual(["chat", "notificacoes"]);
  });
});
