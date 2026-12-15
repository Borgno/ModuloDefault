import type { SearchFilter, SearchPeriod } from "../../lib/search";

// Contrato entre o users.service (regra, igual em todo projeto) e o users.store (acesso a dados, de
// cada projeto). O store do Default guarda em memória; o projeto com banco troca só o store.

export const ROLES = [
  { code: "admin", name: "Administrador" },
  { code: "user", name: "Usuário" },
] as const;

export type RoleCode = (typeof ROLES)[number]["code"];

// O usuário como o service vê. A senha não sai do store: ele confere e troca (verifyPassword e
// setPassword), e cada projeto guarda do jeito dele (hash próprio, Supabase Auth...).
export type UserRecord = {
  id: string;
  email: string;
  fullName: string;
  role: RoleCode;
  active: boolean;
  mustChangePassword: boolean;
  // Vai dentro do token de sessão. Incrementar derruba todas as sessões abertas do usuário.
  sessionVersion: number;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type NewUser = {
  // Já normalizado (minúsculo, sem espaço nas pontas).
  email: string;
  fullName: string;
  password: string;
  role: RoleCode;
  mustChangePassword: boolean;
};

// `updatedAt` o store acerta sozinho.
export type UserPatch = Partial<
  Pick<
    UserRecord,
    | "email"
    | "fullName"
    | "role"
    | "active"
    | "mustChangePassword"
    | "sessionVersion"
    | "lastLoginAt"
  >
>;

export type UserSortField = "fullName" | "email" | "lastLoginAt" | "createdAt";

// A busca já interpretada pelo service (parseSearch).
export type UserListQuery = {
  text: string | null;
  filters: SearchFilter[];
  period: SearchPeriod;
  role?: RoleCode;
  active?: boolean;
  // Fora da lista (a própria pessoa, na lista de contatos).
  excludeId?: string;
  // Campo, com "-" na frente para decrescente. Campo fora de UserSortField vale como createdAt.
  sort: string;
  page: number;
  pageSize: number;
};

export type UserStats = {
  total: number;
  active: number;
  pendingPasswordChange: number;
  byRole: { role: RoleCode; count: number }[];
  // Os 5 logins mais recentes.
  recentLogins: UserRecord[];
};

export type UsersStore = {
  findById(id: string): Promise<UserRecord | null>;
  findByIds(ids: string[]): Promise<UserRecord[]>;
  findByEmail(email: string): Promise<UserRecord | null>;
  // Os usuários com o e-mail `${name}@...`, em qualquer domínio.
  findByLoginName(name: string): Promise<UserRecord[]>;
  list(query: UserListQuery): Promise<{ data: UserRecord[]; total: number }>;
  insert(input: NewUser): Promise<UserRecord>;
  update(id: string, patch: UserPatch): Promise<UserRecord>;
  // Sem usuário, paga o mesmo custo de conferir uma senha: o tempo do login não diz se o e-mail existe.
  verifyPassword(user: UserRecord | null, password: string): Promise<boolean>;
  setPassword(id: string, password: string): Promise<void>;
  stats(): Promise<UserStats>;
};
