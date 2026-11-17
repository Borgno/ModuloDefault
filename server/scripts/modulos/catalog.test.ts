import { describe, expect, it } from "vitest";
import { addDependencies, devEnv, processPackageJson } from "./catalog";

describe("devEnv", () => {
  it("preenche o segredo de sessão e a senha de dev, e mantém o resto", () => {
    const example =
      "PORT=3000\n# comentário\nSESSION_SECRET=\nSEED_PASSWORD=\nVAPID_SUBJECT=mailto:x\n";
    expect(devEnv(example, "segredo")).toBe(
      "PORT=3000\n# comentário\nSESSION_SECRET=segredo\nSEED_PASSWORD=12345678\nVAPID_SUBJECT=mailto:x\n",
    );
  });

  it("gera um segredo diferente a cada projeto", () => {
    const example = "SESSION_SECRET=\n";
    expect(devEnv(example)).not.toBe(devEnv(example));
    expect(devEnv(example).trim().length).toBeGreaterThan("SESSION_SECRET=".length + 32);
  });
});

describe("processPackageJson", () => {
  it("tira o script modulos e as dependências dos módulos de fora", () => {
    const pkg = {
      name: "modulo-default",
      scripts: { dev: "x", modulos: "tsx server/scripts/modulos.ts" },
      dependencies: { hono: "1", "web-push": "2" },
    };
    const out = JSON.parse(
      processPackageJson(Buffer.from(JSON.stringify(pkg)), ["web-push"], "meu").toString(),
    );
    expect(out).toEqual({ name: "meu", scripts: { dev: "x" }, dependencies: { hono: "1" } });
  });
});

describe("addDependencies", () => {
  const fromDefault = JSON.stringify({
    dependencies: { hono: "^4", "web-push": "^3.6.7" },
    devDependencies: { "@types/web-push": "^3.6.4" },
  });

  it("acrescenta no campo e com a versão do Default, em ordem alfabética", () => {
    const project = JSON.stringify({
      name: "meu",
      dependencies: { zod: "^4", hono: "^4" },
      devDependencies: { vitest: "^3" },
    });
    const { text, added } = addDependencies(project, fromDefault, ["web-push", "@types/web-push"]);
    expect(added).toEqual(["web-push@^3.6.7", "@types/web-push@^3.6.4"]);
    const pkg = JSON.parse(text);
    expect(Object.keys(pkg.dependencies)).toEqual(["hono", "web-push", "zod"]);
    expect(pkg.devDependencies).toEqual({ "@types/web-push": "^3.6.4", vitest: "^3" });
  });

  it("não troca a versão que o projeto já tem, nem em outro campo", () => {
    const project = JSON.stringify({
      dependencies: { "web-push": "^3.0.0", "@types/web-push": "^3.0.0" },
    });
    const { added } = addDependencies(project, fromDefault, ["web-push", "@types/web-push"]);
    expect(added).toEqual([]);
  });
});
