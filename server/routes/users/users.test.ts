import { beforeEach, describe, expect, it } from "vitest";
import { store } from "../../lib/memoryStore";
import { findUserByEmail } from "../../services/users/users.service";
import { usersStore } from "../../services/users/users.store";
import {
  ADMIN_EMAIL,
  jsonRequest,
  loginAs,
  SEED_PASSWORD,
  setupApp,
  USER_EMAIL,
} from "../../test/helpers";

type UserBody = {
  id: string;
  email: string;
  role: string;
  active: boolean;
  mustChangePassword: boolean;
};
type ListBody = { data: UserBody[]; meta: { page: number; pageSize: number; total: number } };

let app: Awaited<ReturnType<typeof setupApp>>;
let admin: string;

beforeEach(async () => {
  app = await setupApp();
  admin = await loginAs(app, ADMIN_EMAIL);
});

const get = (path: string, cookie = admin) => app.request(path, { headers: { Cookie: cookie } });
const newUser = {
  email: "ana@borgno.local",
  fullName: "Ana",
  role: "user",
  password: "inicial-123",
};

async function createAna() {
  const res = await app.request("/api/v1/users", jsonRequest("POST", newUser, admin));
  return (await res.json()) as UserBody;
}

describe("autorização", () => {
  it("usuário comum recebe 403 em Problem Details", async () => {
    const user = await loginAs(app, USER_EMAIL);
    const res = await get("/api/v1/users", user);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "FORBIDDEN" });
  });

  it("sem sessão recebe 401", async () => {
    expect((await app.request("/api/v1/users")).status).toBe(401);
  });
});

describe("GET /api/v1/users", () => {
  it("lista com meta de paginação, ordenada por nome", async () => {
    const res = await get("/api/v1/users");
    expect(res.status).toBe(200);
    const body = (await res.json()) as ListBody;
    expect(body.meta).toEqual({ page: 1, pageSize: 20, total: 2 });
    expect(body.data.map((u) => u.email)).toEqual([ADMIN_EMAIL, USER_EMAIL]);
  });

  it("filtra por busca, role e status na query", async () => {
    await createAna();
    const bySearch = (await (await get("/api/v1/users?search=ANA")).json()) as ListBody;
    expect(bySearch.data.map((u) => u.email)).toEqual(["ana@borgno.local"]);

    const byRole = (await (await get("/api/v1/users?role=admin")).json()) as ListBody;
    expect(byRole.data.map((u) => u.email)).toEqual([ADMIN_EMAIL]);

    await usersStore.update((await findUserByEmail(USER_EMAIL))!.id, { active: false });
    const inactive = (await (await get("/api/v1/users?active=false")).json()) as ListBody;
    expect(inactive.data.map((u) => u.email)).toEqual([USER_EMAIL]);
  });

  it("a busca aceita campo:valor, período e texto sem acento", async () => {
    await createAna();
    const emails = async (search: string) => {
      const body = (await (
        await get(`/api/v1/users?search=${encodeURIComponent(search)}`)
      ).json()) as ListBody;
      return body.data.map((u) => u.email);
    };

    expect(await emails("usuario")).toEqual([USER_EMAIL]);
    expect(await emails("cargo:administrador")).toEqual([ADMIN_EMAIL]);
    expect(await emails("cargo:user email:ana")).toEqual(["ana@borgno.local"]);
    expect(await emails("ate:01/01/2000")).toEqual([]);

    await usersStore.update((await findUserByEmail(USER_EMAIL))!.id, { active: false });
    expect(await emails("status:inativo")).toEqual([USER_EMAIL]);
    expect(await emails("status:ati")).toEqual([ADMIN_EMAIL, "ana@borgno.local"]);
  });

  it("busca com menos de 3 caracteres responde 422", async () => {
    expect((await get("/api/v1/users?search=an")).status).toBe(422);
  });

  it("pagina e ordena de forma decrescente", async () => {
    await createAna();
    const body = (await (
      await get("/api/v1/users?sort=-fullName&page=2&pageSize=2")
    ).json()) as ListBody;
    // Decrescente por nome: Usuário Comum, Ana, Administrador. A página 2 (de 2) tem só o último.
    expect(body.meta).toEqual({ page: 2, pageSize: 2, total: 3 });
    expect(body.data.map((u) => u.email)).toEqual([ADMIN_EMAIL]);
  });

  it("responde 422 para query inválida", async () => {
    expect((await get("/api/v1/users?pageSize=500")).status).toBe(422);
    expect((await get("/api/v1/users?sort=senha")).status).toBe(422);
    expect((await get("/api/v1/users?active=talvez")).status).toBe(422);
  });
});

describe("POST /api/v1/users", () => {
  it("cria com 201, Location, senha definitiva por padrão e audit", async () => {
    const res = await app.request("/api/v1/users", jsonRequest("POST", newUser, admin));
    expect(res.status).toBe(201);
    const body = (await res.json()) as UserBody;
    expect(res.headers.get("Location")).toBe(`/api/v1/users/${body.id}`);
    expect(body).toMatchObject({
      email: "ana@borgno.local",
      role: "user",
      active: true,
      mustChangePassword: false,
    });
    expect(store.auditEvents.at(-1)).toMatchObject({
      action: "user.created",
      targetId: body.id,
      data: { mustChangePassword: false },
    });

    // Senha definitiva: o app abre direto, sem passar pela troca.
    const ana = await loginAs(app, newUser.email, newUser.password);
    expect((await get("/api/v1/notifications", ana)).status).toBe(200);
  });

  it("com mustChangePassword, obriga a troca no primeiro login", async () => {
    const res = await app.request(
      "/api/v1/users",
      jsonRequest("POST", { ...newUser, mustChangePassword: true }, admin),
    );
    expect(await res.json()).toMatchObject({ mustChangePassword: true });
    expect(store.auditEvents.at(-1)).toMatchObject({ data: { mustChangePassword: true } });
  });

  it("responde 409 EMAIL_TAKEN com o campo, mesmo com maiúsculas", async () => {
    const res = await app.request(
      "/api/v1/users",
      jsonRequest("POST", { ...newUser, email: "USER@borgno.local" }, admin),
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ code: "EMAIL_TAKEN", errors: [{ field: "email" }] });
  });

  it("responde 422 com os campos inválidos", async () => {
    const res = await app.request(
      "/api/v1/users",
      jsonRequest("POST", { email: "x", fullName: "", role: "root", password: "123" }, admin),
    );
    expect(res.status).toBe(422);
    const body = (await res.json()) as { errors: { field: string }[] };
    expect(body.errors.map((e) => e.field).sort()).toEqual([
      "email",
      "fullName",
      "password",
      "role",
    ]);
  });
});

describe("GET /api/v1/users/{id}", () => {
  it("responde 404 para id inexistente e 422 para id malformado", async () => {
    expect((await get("/api/v1/users/00000000-0000-4000-8000-000000000000")).status).toBe(404);
    expect((await get("/api/v1/users/abc")).status).toBe(422);
  });

  it("responde 405 com Allow para DELETE, que não existe de propósito", async () => {
    const ana = await createAna();
    const res = await app.request(`/api/v1/users/${ana.id}`, {
      method: "DELETE",
      headers: { Cookie: admin },
    });
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("GET, PATCH");
  });
});

describe("PATCH /api/v1/users/{id}", () => {
  it("troca a role e registra de/para no audit", async () => {
    const ana = await createAna();
    const res = await app.request(
      `/api/v1/users/${ana.id}`,
      jsonRequest("PATCH", { role: "admin" }, admin),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ role: "admin" });
    expect(store.auditEvents.at(-1)).toMatchObject({
      action: "user.roleChanged",
      data: { from: "user", to: "admin" },
    });
  });

  it("desativar derruba a sessão do usuário na hora", async () => {
    const user = await loginAs(app, USER_EMAIL);
    const target = (await findUserByEmail(USER_EMAIL))!;
    await app.request(`/api/v1/users/${target.id}`, jsonRequest("PATCH", { active: false }, admin));
    expect((await get("/api/v1/me", user)).status).toBe(401);
    expect(store.auditEvents.at(-1)).toMatchObject({ action: "user.deactivated" });
  });

  it("o admin não desativa nem rebaixa a si mesmo", async () => {
    const me = (await findUserByEmail(ADMIN_EMAIL))!;
    for (const patch of [{ active: false }, { role: "user" }]) {
      const res = await app.request(`/api/v1/users/${me.id}`, jsonRequest("PATCH", patch, admin));
      expect(res.status).toBe(409);
      expect(await res.json()).toMatchObject({ code: "SELF_LOCKOUT" });
    }
  });

  it("troca o e-mail, registra de/para no audit e o login passa a ser o novo", async () => {
    const ana = await createAna();
    const res = await app.request(
      `/api/v1/users/${ana.id}`,
      jsonRequest("PATCH", { email: "  Ana.Nova@borgno.local " }, admin),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ email: "ana.nova@borgno.local" });
    expect(store.auditEvents.at(-1)).toMatchObject({
      action: "user.emailChanged",
      data: { from: "ana@borgno.local", to: "ana.nova@borgno.local" },
    });
    await expect(loginAs(app, "ana@borgno.local", newUser.password)).rejects.toThrow();
    await loginAs(app, "ana.nova@borgno.local", newUser.password);
  });

  it("responde 409 EMAIL_TAKEN ao trocar para o e-mail de outro usuário", async () => {
    const ana = await createAna();
    const res = await app.request(
      `/api/v1/users/${ana.id}`,
      jsonRequest("PATCH", { email: USER_EMAIL }, admin),
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ code: "EMAIL_TAKEN", errors: [{ field: "email" }] });
  });

  it("o mesmo e-mail não conta como troca nem gera audit", async () => {
    const ana = await createAna();
    const res = await app.request(
      `/api/v1/users/${ana.id}`,
      jsonRequest("PATCH", { email: "ANA@borgno.local" }, admin),
    );
    expect(res.status).toBe(200);
    expect(store.auditEvents.at(-1)).toMatchObject({ action: "user.created" });
  });

  it("responde 422 para corpo vazio", async () => {
    const ana = await createAna();
    const res = await app.request(`/api/v1/users/${ana.id}`, jsonRequest("PATCH", {}, admin));
    expect(res.status).toBe(422);
  });
});

describe("POST /api/v1/users/{id}/passwordResets", () => {
  const resetUser = async (body: unknown) => {
    const target = (await findUserByEmail(USER_EMAIL))!;
    return app.request(
      `/api/v1/users/${target.id}/passwordResets`,
      jsonRequest("POST", body, admin),
    );
  };

  it("grava a senha definitiva por padrão e derruba a sessão do usuário", async () => {
    const userSession = await loginAs(app, USER_EMAIL);

    const res = await resetUser({ password: "Usuario.comum@4821" });
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ email: USER_EMAIL, mustChangePassword: false });

    expect((await get("/api/v1/me", userSession)).status).toBe(401);
    await expect(loginAs(app, USER_EMAIL, SEED_PASSWORD)).rejects.toThrow();

    const fresh = await loginAs(app, USER_EMAIL, "Usuario.comum@4821");
    expect(await (await get("/api/v1/me", fresh)).json()).toMatchObject({
      mustChangePassword: false,
    });
    expect(store.auditEvents.at(-1)).toMatchObject({
      action: "user.passwordReset",
      data: { mustChangePassword: false },
    });
  });

  it("com mustChangePassword, obriga a troca no próximo login", async () => {
    const res = await resetUser({ password: "temporaria-123", mustChangePassword: true });
    expect(res.status).toBe(201);

    const fresh = await loginAs(app, USER_EMAIL, "temporaria-123");
    expect(await (await get("/api/v1/me", fresh)).json()).toMatchObject({
      mustChangePassword: true,
    });
    expect(store.auditEvents.at(-1)).toMatchObject({ data: { mustChangePassword: true } });
  });

  it("responde 422 sem senha ou com senha curta", async () => {
    expect((await resetUser({})).status).toBe(422);
    expect((await resetUser({ password: "123" })).status).toBe(422);
  });
});

describe("GET /api/v1/auditEvents", () => {
  it("lista o histórico do alvo, mais recente primeiro, com o nome de quem fez", async () => {
    const ana = await createAna();
    await app.request(`/api/v1/users/${ana.id}`, jsonRequest("PATCH", { role: "admin" }, admin));

    const res = await get(`/api/v1/auditEvents?targetType=user&targetId=${ana.id}`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: { action: string; actor: { fullName: string } }[] };
    expect(body.data.map((e) => e.action)).toEqual(["user.roleChanged", "user.created"]);
    expect(body.data[0].actor.fullName).toBe("Administrador");
  });

  it("usuário comum recebe 403", async () => {
    const user = await loginAs(app, USER_EMAIL);
    expect((await get("/api/v1/auditEvents", user)).status).toBe(403);
  });
});
