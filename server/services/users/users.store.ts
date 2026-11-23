import { randomUUID } from "node:crypto";
import { store, type StoredUser } from "../../lib/memoryStore";
import { ApiProblem } from "../../lib/problem";
import { inPeriod, matchesTerm, type SearchFilter } from "../../lib/search";
import { getDummyHash, hashPassword, verifyPassword } from "../auth/password.service";
import { paginate, sortBy } from "../pagination";
import { ROLES, type RoleCode, type UserRecord, type UsersStore } from "./users.model";

// Usuários em memória. Arquivo do projeto: quem tem banco reescreve este store e mantém o contrato
// do users.model.

// Cópia sem o hash: o service não altera o registro guardado nem vê a senha.
function toRecord(user: StoredUser): UserRecord {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    active: user.active,
    mustChangePassword: user.mustChangePassword,
    sessionVersion: user.sessionVersion,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function stored(id: string) {
  const user = store.users.get(id);
  if (!user) throw new ApiProblem(404, "USER_NOT_FOUND", "Usuário não encontrado.");
  return user;
}

const roleName = (role: RoleCode) => ROLES.find((r) => r.code === role)?.name ?? role;

// O valor já chega normalizado. Cargo casa o código ou o nome ("adm", "administrador"); status casa
// pelo começo, para "ati" não trazer os inativos.
function matchesFilter(user: StoredUser, { key, value }: SearchFilter) {
  switch (key) {
    case "nome":
      return matchesTerm(user.fullName, value);
    case "email":
      return matchesTerm(user.email, value);
    case "cargo":
      return matchesTerm(user.role, value) || matchesTerm(roleName(user.role), value);
    case "status":
      return (user.active ? "ativo" : "inativo").startsWith(value);
    default:
      return true;
  }
}

export const usersStore: UsersStore = {
  async findById(id) {
    const user = store.users.get(id);
    return user ? toRecord(user) : null;
  },

  async findByIds(ids) {
    return ids.flatMap((id) => {
      const user = store.users.get(id);
      return user ? [toRecord(user)] : [];
    });
  },

  async findByEmail(email) {
    for (const user of store.users.values()) if (user.email === email) return toRecord(user);
    return null;
  },

  async findByLoginName(name) {
    const prefix = `${name}@`;
    return [...store.users.values()].filter((user) => user.email.startsWith(prefix)).map(toRecord);
  },

  async list(query) {
    const filtered = [...store.users.values()]
      .filter((user) => !query.text || matchesTerm(`${user.fullName} ${user.email}`, query.text))
      .filter((user) => query.filters.every((filter) => matchesFilter(user, filter)))
      .filter((user) => inPeriod(user.createdAt, query.period))
      .filter((user) => !query.role || user.role === query.role)
      .filter((user) => query.active === undefined || user.active === query.active)
      .filter((user) => user.id !== query.excludeId);

    const sorted = sortBy(filtered, query.sort, (user, field) => {
      switch (field) {
        case "fullName":
          return user.fullName.toLowerCase();
        case "email":
          return user.email;
        case "lastLoginAt":
          return user.lastLoginAt?.getTime() ?? null;
        default:
          return user.createdAt.getTime();
      }
    });

    const page = paginate(sorted, query.page, query.pageSize);
    return { data: page.data.map(toRecord), total: page.meta.total };
  },

  async insert(input) {
    const now = new Date();
    const user: StoredUser = {
      id: randomUUID(),
      email: input.email,
      fullName: input.fullName,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      active: true,
      mustChangePassword: input.mustChangePassword,
      sessionVersion: 1,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    store.users.set(user.id, user);
    return toRecord(user);
  },

  async update(id, patch) {
    const user = stored(id);
    Object.assign(user, patch, { updatedAt: new Date() });
    return toRecord(user);
  },

  async verifyPassword(user, password) {
    const hash = user ? store.users.get(user.id)?.passwordHash : undefined;
    return verifyPassword(password, hash ?? (await getDummyHash()));
  },

  async setPassword(id, password) {
    const user = stored(id);
    user.passwordHash = await hashPassword(password);
    user.updatedAt = new Date();
  },

  async stats() {
    const users = [...store.users.values()];
    const active = users.filter((user) => user.active);
    return {
      total: users.length,
      active: active.length,
      pendingPasswordChange: active.filter((user) => user.mustChangePassword).length,
      byRole: ROLES.map(({ code }) => ({
        role: code,
        count: users.filter((user) => user.role === code).length,
      })),
      recentLogins: users
        .filter((user) => user.lastLoginAt)
        .sort((a, b) => b.lastLoginAt!.getTime() - a.lastLoginAt!.getTime())
        .slice(0, 5)
        .map(toRecord),
    };
  },
};
