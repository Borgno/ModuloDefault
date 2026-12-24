import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { store } from "../../lib/memoryStore";
import { jsonRequest, loginAs, setupApp, USER_EMAIL } from "../../test/helpers";

type FormularioBody = {
  id: string;
  titulo: string;
  descricao: string | null;
  campos: unknown[];
  criadoEm: string;
  atualizadoEm: string;
};
type ListBody = { data: FormularioBody[]; meta: { total: number } };
type ProblemBody = { code: string; errors?: { field: string; message: string }[] };

let app: Awaited<ReturnType<typeof setupApp>>;
let user: string;

beforeEach(async () => {
  app = await setupApp();
  // Usuário comum: todo usuário com sessão gerencia formulários.
  user = await loginAs(app, USER_EMAIL);
});

const campos = [
  { id: "nome", label: "Nome", tipo: "text", obrigatorio: true },
  {
    id: "veiculo",
    label: "Tem veículo?",
    tipo: "checkbox",
    obrigatorio: false,
    permiteMultiplas: false,
    opcoes: [
      {
        valor: "Sim",
        subCampos: [{ id: "placa", label: "Placa", tipo: "text", obrigatorio: true }],
      },
      { valor: "Não" },
    ],
  },
];
const vistoria = { titulo: "Vistoria", descricao: "<p>Antes da viagem</p>", campos };

const send = (method: string, path: string, body?: unknown) =>
  app.request(`/api/v1/formularios${path}`, jsonRequest(method, body, user));

const lastAudit = () => store.auditEvents.at(-1);

async function criar(body: object = vistoria) {
  const res = await send("POST", "", body);
  expect(res.status).toBe(201);
  return (await res.json()) as FormularioBody;
}

describe("autorização", () => {
  it("sem sessão responde 401", async () => {
    expect((await app.request("/api/v1/formularios")).status).toBe(401);
  });
});

describe("POST /api/v1/formularios", () => {
  it("cria com as perguntas, Location e audit", async () => {
    const res = await send("POST", "", vistoria);
    expect(res.status).toBe(201);
    const body = (await res.json()) as FormularioBody;
    expect(res.headers.get("Location")).toBe(`/api/v1/formularios/${body.id}`);
    expect(body).toMatchObject({ titulo: "Vistoria", campos });
    expect(lastAudit()).toMatchObject({
      action: "formulario.created",
      targetType: "formulario",
      targetId: body.id,
      data: { titulo: "Vistoria", perguntas: 2 },
    });
  });

  it("descrição vazia vira null", async () => {
    expect((await criar({ ...vistoria, descricao: "  " })).descricao).toBeNull();
  });

  it("recusa pergunta sem texto, tipo desconhecido, id repetido e escolha sem opção", async () => {
    const semTexto = await send("POST", "", {
      ...vistoria,
      campos: [{ id: "a", label: " ", tipo: "text", obrigatorio: true }],
    });
    expect(semTexto.status).toBe(422);

    const tipo = await send("POST", "", {
      ...vistoria,
      campos: [{ id: "a", label: "A", tipo: "data", obrigatorio: true }],
    });
    expect(tipo.status).toBe(422);

    const repetido = await send("POST", "", {
      ...vistoria,
      campos: [campos[0], { ...campos[0], label: "Outro" }],
    });
    expect(repetido.status).toBe(422);
    expect(((await repetido.json()) as ProblemBody).errors?.[0].field).toBe("campos.1.id");

    const semOpcao = await send("POST", "", {
      ...vistoria,
      campos: [{ id: "a", label: "A", tipo: "select", obrigatorio: true, opcoes: [] }],
    });
    expect(((await semOpcao.json()) as ProblemBody).errors).toEqual([
      { field: "campos.0.opcoes", message: "Adicione ao menos uma opção." },
    ]);
    expect(store.formularios.size).toBe(0);
  });

  it("tira a opção esquecida num campo de texto", async () => {
    const body = await criar({
      ...vistoria,
      campos: [{ ...campos[0], opcoes: [{ valor: "sobra" }] }],
    });
    expect(body.campos).toEqual([campos[0]]);
  });
});

describe("GET /api/v1/formularios", () => {
  it("lista com busca sem acento, chave titulo: e paginação", async () => {
    await criar();
    await criar({ ...vistoria, titulo: "Inspeção do veículo" });

    const todos = (await (await send("GET", "?sort=titulo")).json()) as ListBody;
    expect(todos.meta.total).toBe(2);
    expect(todos.data.map((f) => f.titulo)).toEqual(["Inspeção do veículo", "Vistoria"]);

    const semAcento = (await (await send("GET", "?search=INSPECAO")).json()) as ListBody;
    expect(semAcento.data.map((f) => f.titulo)).toEqual(["Inspeção do veículo"]);
    const chave = (await (await send("GET", "?search=titulo:vist")).json()) as ListBody;
    expect(chave.data.map((f) => f.titulo)).toEqual(["Vistoria"]);

    const pagina = (await (await send("GET", "?pageSize=1&page=2&sort=titulo")).json()) as ListBody;
    expect(pagina.data.map((f) => f.titulo)).toEqual(["Vistoria"]);
  });

  it("detalhe traz as perguntas e responde 404 para id inexistente", async () => {
    const { id } = await criar();
    expect(await (await send("GET", `/${id}`)).json()).toMatchObject({ campos });

    const res = await send("GET", `/${randomUUID()}`);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ code: "FORMULARIO_NOT_FOUND" });
  });
});

describe("PUT /api/v1/formularios/{id}", () => {
  it("substitui tudo e registra o de/para do título no audit", async () => {
    const { id } = await criar();
    const res = await send("PUT", `/${id}`, {
      ...vistoria,
      titulo: "Vistoria do caminhão",
      campos: [campos[0]],
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ titulo: "Vistoria do caminhão", campos: [campos[0]] });
    expect(lastAudit()).toMatchObject({
      action: "formulario.updated",
      data: { titulo: { from: "Vistoria", to: "Vistoria do caminhão" }, campos: true },
    });
  });

  it("salva sem audit quando nada mudou", async () => {
    const { id } = await criar();
    await send("PUT", `/${id}`, vistoria);
    expect(lastAudit()).toMatchObject({ action: "formulario.created" });
  });

  it("responde 404 para id inexistente", async () => {
    expect((await send("PUT", `/${randomUUID()}`, vistoria)).status).toBe(404);
  });
});

describe("DELETE /api/v1/formularios/{id}", () => {
  it("apaga e guarda no audit", async () => {
    const { id } = await criar();
    expect((await send("DELETE", `/${id}`)).status).toBe(204);
    expect((await send("GET", `/${id}`)).status).toBe(404);
    expect(lastAudit()).toMatchObject({
      action: "formulario.deleted",
      targetId: id,
      data: { titulo: "Vistoria" },
    });
  });

  it("responde 404 para id inexistente", async () => {
    expect((await send("DELETE", `/${randomUUID()}`)).status).toBe(404);
  });
});
