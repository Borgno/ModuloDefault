import type { Router } from "../lib/router";
import auditEvents from "./auditEvents";
import me from "./me";
import sessions from "./sessions";
import users from "./users";
import userStats from "./userStats";
// @modulo:notificacoes
import events from "./events";
import noticeMute from "./noticeMute";
import notifications from "./notifications";
import pushKey from "./pushKey";
import pushSubscriptions from "./pushSubscriptions";
// @modulo:fim
// @modulo:chat
import contacts from "./contacts";
import conversations from "./conversations";
// @modulo:fim
// @modulo:formularios
import formularios from "./formularios";
// @modulo:fim

// Módulos montados sob /api/v1, como [path, router].
export const modules: Array<[string, Router]> = [
  ["/sessions", sessions],
  ["/me", me],
  ["/users", users],
  ["/auditEvents", auditEvents],
  ["/userStats", userStats],
  // @modulo:notificacoes
  ["/notifications", notifications],
  ["/events", events],
  ["/pushSubscriptions", pushSubscriptions],
  ["/pushKey", pushKey],
  ["/noticeMute", noticeMute],
  // @modulo:fim
  // @modulo:chat
  ["/conversations", conversations],
  ["/contacts", contacts],
  // @modulo:fim
  // @modulo:formularios
  ["/formularios", formularios],
  // @modulo:fim
];
