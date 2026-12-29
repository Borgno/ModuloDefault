import { beforeEach, describe, expect, it } from "vitest";
import { store } from "../../lib/memoryStore";
import { recordAudit } from "../../services/audit/audit.service";
import { findUserByEmail } from "../../services/users/users.service";
import { ADMIN_EMAIL, loginAs, setupApp, USER_EMAIL } from "../../test/helpers";

let app: Awaited<ReturnType<typeof setupApp>>;
let admin: string;
let adminId: string;
let userId: string;

beforeEach(async () => {
  app = await setupApp();
  admin = await loginAs(app, ADMIN_EMAIL);
  adminId = (await findUserByEmail(ADMIN_EMAIL))!.id;
  userId = (await findUserByEmail(USER_EMAIL))!.id;
  const form = { targetType: "formulario", targetId: "f1" } as const;
  await recordAudit({
    ...form,
    actorId: userId,
    action: "formulario.created",
    targetLabel: "Vistoria",
  });
  await recordAudit({
    ...form,
    actorId: adminId,
    action: "formulario.deleted",
    targetLabel: "Vistoria de saída",
  });
  await recordAudit({
    actorId: adminId,
    action: "user.passwordReset",
    targetType: "user",
    targetId: userId,
    targetLabel: "Usuário Comum",
  });
});

const get = (query: Record<string, string> = {}, cookie = admin) =>
  app.request(`/api/v1/auditEvents?${new URLSearchParams(query)}`, { headers: { Cookie: cookie } });

async function actions(query: Record<string, string>) {
  const res = await get(query);
  expect(res.status).toBe(200);
  return ((await res.json()) as { data: { action: string }[] }).data.map((event) => event.action);
}

describe("GET /api/v1/auditEvents", () => {
  it("sem filtro, traz todos os domínios, do mais recente para o mais antigo", async () => {
    expect(await actions({})).toEqual([
      "user.passwordReset",
      "formulario.deleted",
      "formulario.created",
    ]);
  });

  it("devolve o nome do registro e de quem fez", async () => {
    const body = (await (await get({ pageSize: "1" })).json()) as { data: unknown[]; meta: object };
    expect(body.data[0]).toMatchObject({
      targetLabel: "Usuário Comum",
      actor: { id: adminId, fullName: "Administrador" },
    });
    expect(body.meta).toEqual({ page: 1, pageSize: 1, total: 3 });
  });

  it("filtra por tipo, por alvo e por quem fez", async () => {
    expect(await actions({ targetType: "formulario" })).toHaveLength(2);
    expect(await actions({ targetId: userId })).toEqual(["user.passwordReset"]);
    expect(await actions({ actorId: userId })).toEqual(["formulario.created"]);
  });

  it("a busca olha o nome do registro e o nome ou e-mail de quem fez", async () => {
    expect(await actions({ search: "saida" })).toEqual(["formulario.deleted"]);
    expect(await actions({ search: "user@borgno" })).toEqual(["formulario.created"]);
    // "Comum" é o autor de um evento e o registro de outro; registro: fica só com o segundo.
    expect(await actions({ search: "comum" })).toEqual([
      "user.passwordReset",
      "formulario.created",
    ]);
    expect(await actions({ search: "registro:comum" })).toEqual(["user.passwordReset"]);
  });

  it("de: e ate: recortam pelo dia de Brasília", async () => {
    // 02:00 UTC do dia 11 ainda é dia 10 em Brasília.
    store.auditEvents[0].createdAt = new Date("2026-03-11T02:00:00Z");
    expect(await actions({ search: "de:10/03/2026 ate:10/03/2026" })).toEqual([
      "formulario.created",
    ]);
    expect(await actions({ search: "de:11/03/2026 ate:11/03/2026" })).toEqual([]);
  });

  it("recusa tipo desconhecido com 422, sem sessão com 401 e usuário comum com 403", async () => {
    expect((await get({ targetType: "pedido" })).status).toBe(422);
    expect((await get({}, "")).status).toBe(401);
    expect((await get({}, await loginAs(app, USER_EMAIL))).status).toBe(403);
  });
});
