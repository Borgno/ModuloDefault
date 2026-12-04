import { createRoute } from "@hono/zod-openapi";
import { problemResponses } from "../../lib/problem";
import { requireAuth } from "../../middleware/auth";
import {
  FormularioIdParamSchema,
  FormularioListSchema,
  FormularioSchema,
  ListFormulariosQuerySchema,
  SaveFormularioSchema,
} from "./formularios.schemas";

// Todo usuário com sessão gerencia formulários, como no ModuloForms. O projeto que quiser restringir
// põe requireRole aqui.
const autenticado = [requireAuth()];

export const listFormulariosRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Formularios"],
  summary: "Lista formulários, com busca, ordenação e paginação na query",
  middleware: autenticado,
  request: { query: ListFormulariosQuerySchema },
  responses: {
    200: { description: "OK", content: { "application/json": { schema: FormularioListSchema } } },
    ...problemResponses(401, 403, 422),
  },
});

export const createFormularioRoute = createRoute({
  method: "post",
  path: "/",
  tags: ["Formularios"],
  summary: "Cria um formulário",
  middleware: autenticado,
  request: {
    body: { required: true, content: { "application/json": { schema: SaveFormularioSchema } } },
  },
  responses: {
    201: { description: "Criado", content: { "application/json": { schema: FormularioSchema } } },
    ...problemResponses(400, 401, 403, 422),
  },
});

export const getFormularioRoute = createRoute({
  method: "get",
  path: "/{id}",
  tags: ["Formularios"],
  summary: "Detalhe de um formulário, com as perguntas",
  middleware: autenticado,
  request: { params: FormularioIdParamSchema },
  responses: {
    200: { description: "OK", content: { "application/json": { schema: FormularioSchema } } },
    ...problemResponses(401, 403, 404, 422),
  },
});

export const updateFormularioRoute = createRoute({
  method: "put",
  path: "/{id}",
  tags: ["Formularios"],
  summary: "Substitui título, descrição e perguntas",
  middleware: autenticado,
  request: {
    params: FormularioIdParamSchema,
    body: { required: true, content: { "application/json": { schema: SaveFormularioSchema } } },
  },
  responses: {
    200: { description: "OK", content: { "application/json": { schema: FormularioSchema } } },
    ...problemResponses(400, 401, 403, 404, 422),
  },
});

export const deleteFormularioRoute = createRoute({
  method: "delete",
  path: "/{id}",
  tags: ["Formularios"],
  summary: "Apaga o formulário",
  middleware: autenticado,
  request: { params: FormularioIdParamSchema },
  responses: {
    204: { description: "Apagado" },
    ...problemResponses(401, 403, 404, 422),
  },
});
