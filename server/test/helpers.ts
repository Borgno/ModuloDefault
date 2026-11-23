import { createApp } from "../app";
import { resetStore } from "../lib/memoryStore";
import { resetLoginThrottle } from "../services/auth/loginThrottle.service";
// @modulo:notificacoes
import { forgetSquelches } from "../services/notifications/push.service";
import { closeAllStreams } from "../services/notifications/stream.service";
// @modulo:fim
import {
  SEED_ADMIN_EMAIL,
  SEED_PASSWORD,
  SEED_USER_EMAIL,
  seedUsers,
} from "../services/users/users.service";

export { SEED_PASSWORD };
export const ADMIN_EMAIL = SEED_ADMIN_EMAIL;
export const USER_EMAIL = SEED_USER_EMAIL;

export async function setupApp() {
  resetStore();
  // @modulo:notificacoes
  closeAllStreams();
  forgetSquelches();
  // @modulo:fim
  resetLoginThrottle();
  await seedUsers();
  return createApp();
}

type App = Awaited<ReturnType<typeof setupApp>>;

export function jsonRequest(method: string, body?: unknown, cookie?: string): RequestInit {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  return { method, headers, body: body === undefined ? undefined : JSON.stringify(body) };
}

// Faz login e devolve o cookie "session=..." pronto para o header Cookie.
export async function loginAs(app: App, email: string, password = SEED_PASSWORD) {
  const res = await app.request("/api/v1/sessions", jsonRequest("POST", { email, password }));
  if (res.status !== 201) throw new Error(`login falhou: ${res.status}`);
  const setCookie = res.headers.get("Set-Cookie") ?? "";
  return setCookie.split(";")[0];
}
