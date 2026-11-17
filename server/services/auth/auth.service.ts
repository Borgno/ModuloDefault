import { ApiProblem } from "../../lib/problem";
import {
  findUserByEmail,
  normalizeEmail,
  toPublicUser,
  type PublicUser,
} from "../users/users.service";
import { store } from "../../lib/memoryStore";
// @modulo:notificacoes
import { dropSessionSubscriptions } from "../notifications/push.service";
// @modulo:fim
import { recordFailure, recordSuccess, retryAfterSeconds } from "./loginThrottle.service";
import { getDummyHash, verifyPassword } from "./password.service";
import { createSessionToken, readSessionToken, type Session } from "./session.service";

const INVALID_CREDENTIALS = "Usuário ou senha incorretos.";

// O login é o nome de usuário (a parte antes do "@" do e-mail) ou o e-mail completo. Se o mesmo nome
// existe em domínios diferentes, a busca por nome falha para não entrar na conta errada.
export function findUserByLogin(login: string) {
  const normalized = normalizeEmail(login);
  if (normalized.includes("@")) return findUserByEmail(normalized);
  const prefix = `${normalized}@`;
  const matches = [...store.users.values()].filter((user) => user.email.startsWith(prefix));
  return matches.length === 1 ? matches[0] : undefined;
}

export async function login(input: { email: string; password: string; ip: string }) {
  const email = normalizeEmail(input.email);

  const retryAfter = retryAfterSeconds(email, input.ip);
  if (retryAfter !== null) {
    throw new ApiProblem(429, "TOO_MANY_ATTEMPTS", "Muitas tentativas. Tente de novo mais tarde.", {
      headers: { "Retry-After": String(retryAfter) },
    });
  }

  const user = findUserByLogin(email);
  // E-mail inexistente também paga o custo do bcrypt: a resposta leva o mesmo tempo nos dois casos.
  const valid = await verifyPassword(input.password, user?.passwordHash ?? (await getDummyHash()));

  if (!user || !valid) {
    recordFailure(email, input.ip);
    throw new ApiProblem(401, "INVALID_CREDENTIALS", INVALID_CREDENTIALS);
  }

  recordSuccess(email);

  // Só quem acertou a senha descobre que a conta está desativada.
  if (!user.active) {
    throw new ApiProblem(403, "USER_INACTIVE", "Este usuário está desativado.");
  }

  user.lastLoginAt = new Date();
  return { user: toPublicUser(user), token: createSessionToken(user.id, user.sessionVersion) };
}

// Usuário e sessão do cookie, ou null se o token é inválido, o usuário sumiu, foi desativado ou teve a
// senha resetada depois do login (sessionVersion mudou).
export function resolveSession(
  token: string | undefined,
): { user: PublicUser; session: Session } | null {
  const session = readSessionToken(token);
  if (!session) return null;
  const user = store.users.get(session.userId);
  if (!user || !user.active || user.sessionVersion !== session.version) return null;
  return { user: toPublicUser(user), session };
}

// Token novo da mesma sessão, depois de uma troca de senha que derrubou as outras sessões.
export function issueSessionToken(userId: string, sessionId: string) {
  const user = store.users.get(userId);
  if (!user) throw new ApiProblem(404, "USER_NOT_FOUND", "Usuário não encontrado.");
  return createSessionToken(user.id, user.sessionVersion, Date.now(), sessionId);
}

// Logout: o que estava preso a esta sessão (o Web Push deste navegador) deixa de valer. O cookie é
// apagado pelo handler mesmo sem sessão válida.
export function endSession(token: string | undefined) {
  const session = readSessionToken(token);
  if (!session) return;
  // @modulo:notificacoes
  dropSessionSubscriptions(session.id);
  // @modulo:fim
}
