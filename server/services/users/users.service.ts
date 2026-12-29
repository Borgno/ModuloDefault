import { ApiProblem } from "../../lib/problem";
import { parseSearch } from "../../lib/search";
import { recordAudit } from "../audit/audit.service";
import { notifyUser } from "../notifications/notifications.service";
import type { RoleCode, UserRecord } from "./users.model";
import { ROLES } from "./users.model";
import { usersStore } from "./users.store";

export type { RoleCode, UserRecord };

// O que sai do servidor. Nunca inclui o sessionVersion.
export type PublicUser = {
  id: string;
  email: string;
  fullName: string;
  role: RoleCode;
  active: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    active: user.active,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function findUserByEmail(email: string) {
  return usersStore.findByEmail(normalizeEmail(email));
}

export async function getUserRecord(id: string) {
  const user = await usersStore.findById(id);
  if (!user) throw new ApiProblem(404, "USER_NOT_FOUND", "Usuário não encontrado.");
  return user;
}

export async function getUser(id: string) {
  return toPublicUser(await getUserRecord(id));
}

// Nome de cada id, para quem mostra autor ou membro. Id sem usuário fica de fora.
export async function userNames(ids: Iterable<string>) {
  const users = await usersStore.findByIds([...new Set(ids)]);
  return new Map(users.map((user) => [user.id, user.fullName]));
}

async function assertEmailFree(email: string) {
  if (await usersStore.findByEmail(email)) {
    throw new ApiProblem(409, "EMAIL_TAKEN", "Já existe um usuário com este e-mail.", {
      errors: [{ field: "email", message: "Já existe um usuário com este e-mail." }],
    });
  }
}

// Ids de quem casa com o texto (nome ou e-mail), para outra lista buscar por pessoa. O texto já vem
// normalizado do parseSearch.
export async function searchUserIds(text: string) {
  const { data } = await usersStore.list({
    text,
    filters: [],
    period: { from: null, to: null },
    sort: "fullName",
    page: 1,
    pageSize: 1000,
  });
  return data.map((user) => user.id);
}

async function insertUser(input: {
  email: string;
  fullName: string;
  password: string;
  role: RoleCode;
  mustChangePassword: boolean;
}) {
  const email = normalizeEmail(input.email);
  await assertEmailFree(email);
  return usersStore.insert({ ...input, email, fullName: input.fullName.trim() });
}

// Usuários de desenvolvimento e teste, os mesmos em todos os sistemas. Nunca existem em produção: o
// start só chama o seed fora dela.
export const SEED_PASSWORD = "test1234";
export const SEED_ADMIN_EMAIL = "admin@borgno.local";
export const SEED_USER_EMAIL = "user@borgno.local";

// Cria só as contas que faltam: com banco, o seed roda em todo start e a conta já existe.
export async function seedUsers() {
  const seeds = [
    { email: SEED_ADMIN_EMAIL, fullName: "Administrador", role: "admin" as const },
    { email: SEED_USER_EMAIL, fullName: "Usuário Comum", role: "user" as const },
  ];
  for (const seed of seeds) {
    if (await usersStore.findByEmail(seed.email)) continue;
    await insertUser({ ...seed, password: SEED_PASSWORD, mustChangePassword: false });
  }
}

const roleName = (role: RoleCode) => ROLES.find((r) => r.code === role)?.name ?? role;

// --- Gestão (admin) -------------------------------------------------------------------------

export type ListUsersQuery = {
  search?: string;
  role?: RoleCode;
  active?: boolean;
  sort: string;
  page: number;
  pageSize: number;
};

// Chaves de `campo:valor` da busca de usuários. `de:` e `ate:` (data de criação) valem em toda lista.
export const USER_SEARCH_KEYS = ["nome", "email", "cargo", "status"] as const;

export async function listUsers(query: ListUsersQuery) {
  const { search, ...rest } = query;
  const { data, total } = await usersStore.list({
    ...parseSearch(search, USER_SEARCH_KEYS),
    ...rest,
  });
  return {
    data: data.map(toPublicUser),
    meta: { page: query.page, pageSize: query.pageSize, total },
  };
}

// O usuário criado entra com a senha definida pelo admin. Com mustChangePassword, troca no primeiro login.
export async function createUser(
  actorId: string,
  input: {
    email: string;
    fullName: string;
    role: RoleCode;
    password: string;
    mustChangePassword: boolean;
  },
) {
  const user = await insertUser(input);
  await recordAudit({
    actorId,
    action: "user.created",
    targetType: "user",
    targetId: user.id,
    targetLabel: user.fullName,
    data: { email: user.email, role: user.role, mustChangePassword: user.mustChangePassword },
  });
  return toPublicUser(user);
}

export async function updateUser(
  actorId: string,
  id: string,
  patch: { email?: string; fullName?: string; role?: RoleCode; active?: boolean },
) {
  const before = await getUserRecord(id);
  const losesAdmin =
    before.role === "admin" &&
    before.active &&
    ((patch.role !== undefined && patch.role !== "admin") || patch.active === false);

  // O admin não tira o próprio acesso: sem essa trava, um clique errado tranca a pessoa para fora.
  // Isso também garante que sempre sobra ao menos um admin ativo: quem chama já é um.
  if (id === actorId && losesAdmin) {
    throw new ApiProblem(
      409,
      "SELF_LOCKOUT",
      "Você não pode desativar nem remover o próprio acesso de admin.",
    );
  }

  const email = patch.email === undefined ? undefined : normalizeEmail(patch.email);
  const emailChanged = email !== undefined && email !== before.email;
  if (emailChanged) await assertEmailFree(email);

  const fullName = patch.fullName?.trim();
  const nameChanged = fullName !== undefined && fullName !== before.fullName;
  const roleChanged = patch.role !== undefined && patch.role !== before.role;
  const activeChanged = patch.active !== undefined && patch.active !== before.active;

  const user = await usersStore.update(id, {
    ...(emailChanged && { email }),
    ...(nameChanged && { fullName }),
    ...(roleChanged && { role: patch.role }),
    ...(activeChanged && { active: patch.active }),
    // Desativar derruba as sessões: sem isso, reativar devolveria a vida aos cookies antigos.
    ...(activeChanged && !patch.active && { sessionVersion: before.sessionVersion + 1 }),
  });

  if (emailChanged) {
    await recordAudit({
      actorId,
      action: "user.emailChanged",
      targetType: "user",
      targetId: id,
      targetLabel: user.fullName,
      data: { from: before.email, to: user.email },
    });
  }
  if (nameChanged) {
    await recordAudit({
      actorId,
      action: "user.updated",
      targetType: "user",
      targetId: id,
      targetLabel: user.fullName,
      data: { from: before.fullName, to: user.fullName },
    });
  }
  if (roleChanged) {
    await recordAudit({
      actorId,
      action: "user.roleChanged",
      targetType: "user",
      targetId: id,
      targetLabel: user.fullName,
      data: { from: before.role, to: user.role },
    });
  }
  if (activeChanged) {
    await recordAudit({
      actorId,
      action: user.active ? "user.activated" : "user.deactivated",
      targetType: "user",
      targetId: id,
      targetLabel: user.fullName,
    });
  }

  // Exemplo de uso das notificações: a pessoa fica sabendo do que um admin mudou na conta dela. Cada
  // projeto chama o notifyUser dos próprios eventos.
  if (id !== actorId && (roleChanged || (activeChanged && user.active))) {
    const senderName = (await usersStore.findById(actorId))?.fullName;
    if (user.active && roleChanged) {
      await notifyUser(id, {
        title: "Seu cargo mudou",
        body: `Agora você é ${roleName(user.role)}.`,
        url: "/profile",
        senderName,
      });
    }
    if (activeChanged && user.active) {
      await notifyUser(id, {
        title: "Sua conta foi reativada",
        body: "Você voltou a ter acesso.",
        url: "/",
        senderName,
      });
    }
  }

  return toPublicUser(user);
}

// Grava a senha definida pelo admin e derruba as sessões abertas do usuário. Com mustChangePassword, a
// pessoa troca a senha no próximo login; sem ele, a senha é definitiva.
export async function resetPassword(
  actorId: string,
  id: string,
  input: { password: string; mustChangePassword: boolean },
) {
  const before = await getUserRecord(id);
  await usersStore.setPassword(id, input.password);
  const user = await usersStore.update(id, {
    mustChangePassword: input.mustChangePassword,
    sessionVersion: before.sessionVersion + 1,
  });
  await recordAudit({
    actorId,
    action: "user.passwordReset",
    targetType: "user",
    targetId: id,
    targetLabel: user.fullName,
    data: { mustChangePassword: input.mustChangePassword },
  });
  return toPublicUser(user);
}

// --- Próprio usuário ------------------------------------------------------------------------

export function updateOwnProfile(userId: string, input: { fullName: string }) {
  return updateUser(userId, userId, { fullName: input.fullName });
}

// Derruba as outras sessões do usuário. Quem trocou recebe um token novo (o handler reemite o cookie).
// Devolve o sessionVersion novo.
export async function changeOwnPassword(
  userId: string,
  input: { currentPassword: string; newPassword: string },
) {
  const user = await getUserRecord(userId);

  if (!(await usersStore.verifyPassword(user, input.currentPassword))) {
    throw new ApiProblem(422, "INVALID_CURRENT_PASSWORD", "A senha atual não confere.", {
      errors: [{ field: "currentPassword", message: "A senha atual não confere." }],
    });
  }
  if (input.currentPassword === input.newPassword) {
    throw new ApiProblem(422, "SAME_PASSWORD", "A nova senha precisa ser diferente da atual.", {
      errors: [{ field: "newPassword", message: "A nova senha precisa ser diferente da atual." }],
    });
  }

  await usersStore.setPassword(userId, input.newPassword);
  const updated = await usersStore.update(userId, {
    mustChangePassword: false,
    sessionVersion: user.sessionVersion + 1,
  });
  await recordAudit({
    actorId: userId,
    action: "user.passwordChanged",
    targetType: "user",
    targetId: userId,
    targetLabel: user.fullName,
  });
  return updated.sessionVersion;
}

// --- Números para o dashboard ------------------------------------------------------------------

export async function getUserStats() {
  const stats = await usersStore.stats();
  return {
    total: stats.total,
    active: stats.active,
    inactive: stats.total - stats.active,
    pendingPasswordChange: stats.pendingPasswordChange,
    byRole: stats.byRole,
    recentLogins: stats.recentLogins.map((user) => ({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      lastLoginAt: user.lastLoginAt!.toISOString(),
    })),
  };
}
