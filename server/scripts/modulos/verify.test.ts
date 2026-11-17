import { expect, it } from "vitest";
import { verify } from "../modulos";

// Marcador aberto, módulo fora do catálogo ou caminho que sumiu quebram a criação de projetos.
it("o catálogo de módulos e os marcadores do Default estão em ordem", () => {
  expect(verify()).toEqual([]);
});
