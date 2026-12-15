import { describe, expect, it } from "vitest";
import { canGeneratePassword, generatePassword } from "./generatePassword";

describe("generatePassword", () => {
  it("usa o primeiro nome e o último sobrenome, sem acento, com quatro dígitos", () => {
    expect(generatePassword("José da Silva")).toMatch(/^Jose\.silva@\d{4}$/);
  });

  it("acerta maiúsculas e ignora espaços e pontuação", () => {
    expect(generatePassword("  ANA   d'Ávila  ")).toMatch(/^Ana\.davila@\d{4}$/);
  });

  it("nome de uma palavra fica sem sobrenome", () => {
    expect(generatePassword("Carla")).toMatch(/^Carla@\d{4}$/);
  });

  it("devolve null sem letras", () => {
    expect(generatePassword("  ")).toBeNull();
    expect(generatePassword("123")).toBeNull();
    expect(canGeneratePassword("123")).toBe(false);
    expect(canGeneratePassword("Ana")).toBe(true);
  });
});
