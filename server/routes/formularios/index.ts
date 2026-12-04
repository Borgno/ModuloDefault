import { createRouter } from "../../lib/router";
import {
  createFormularioHandler,
  deleteFormularioHandler,
  getFormularioHandler,
  listFormulariosHandler,
  updateFormularioHandler,
} from "./formularios.handlers";
import {
  createFormularioRoute,
  deleteFormularioRoute,
  getFormularioRoute,
  listFormulariosRoute,
  updateFormularioRoute,
} from "./formularios.routes";

const formularios = createRouter();
formularios.openapi(listFormulariosRoute, listFormulariosHandler);
formularios.openapi(createFormularioRoute, createFormularioHandler);
formularios.openapi(getFormularioRoute, getFormularioHandler);
formularios.openapi(updateFormularioRoute, updateFormularioHandler);
formularios.openapi(deleteFormularioRoute, deleteFormularioHandler);

export default formularios;
