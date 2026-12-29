import type { RouteHandler } from "@hono/zod-openapi";
import { getCookie } from "hono/cookie";
import { endSession, login } from "../../services/auth/auth.service";
import { clearSessionCookie, SESSION_COOKIE, setSessionCookie } from "../../lib/sessionCookie";
import type { HonoEnv } from "../../types";
import type { createSessionRoute, deleteCurrentSessionRoute } from "./sessions.routes";

export const createSessionHandler: RouteHandler<typeof createSessionRoute, HonoEnv> = async (c) => {
  const { email, password } = c.req.valid("json");
  const { user, token } = await login({ email, password });

  setSessionCookie(c, token);
  c.header("Location", "/api/v1/sessions/current");
  return c.json(user, 201);
};

export const deleteCurrentSessionHandler: RouteHandler<
  typeof deleteCurrentSessionRoute,
  HonoEnv
> = async (c) => {
  await endSession(getCookie(c, SESSION_COOKIE));
  clearSessionCookie(c);
  return c.body(null, 204);
};
