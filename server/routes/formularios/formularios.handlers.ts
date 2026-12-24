import type { RouteHandler } from "@hono/zod-openapi";
import {
  createFormulario,
  deleteFormulario,
  getFormulario,
  listFormularios,
  updateFormulario,
} from "../../services/formularios/formularios.service";
import type { HonoEnv } from "../../types";
import type {
  createFormularioRoute,
  deleteFormularioRoute,
  getFormularioRoute,
  listFormulariosRoute,
  updateFormularioRoute,
} from "./formularios.routes";

export const listFormulariosHandler: RouteHandler<typeof listFormulariosRoute, HonoEnv> = async (
  c,
) => {
  return c.json(await listFormularios(c.req.valid("query")), 200);
};

export const createFormularioHandler: RouteHandler<typeof createFormularioRoute, HonoEnv> = async (
  c,
) => {
  const formulario = await createFormulario(c.get("user").id, c.req.valid("json"));
  c.header("Location", `/api/v1/formularios/${formulario.id}`);
  return c.json(formulario, 201);
};

export const getFormularioHandler: RouteHandler<typeof getFormularioRoute, HonoEnv> = async (c) => {
  return c.json(await getFormulario(c.req.valid("param").id), 200);
};

export const updateFormularioHandler: RouteHandler<typeof updateFormularioRoute, HonoEnv> = async (
  c,
) => {
  const formulario = await updateFormulario(
    c.get("user").id,
    c.req.valid("param").id,
    c.req.valid("json"),
  );
  return c.json(formulario, 200);
};

export const deleteFormularioHandler: RouteHandler<typeof deleteFormularioRoute, HonoEnv> = async (
  c,
) => {
  await deleteFormulario(c.get("user").id, c.req.valid("param").id);
  return c.body(null, 204);
};
