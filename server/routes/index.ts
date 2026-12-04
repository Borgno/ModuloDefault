import type { Router } from "../lib/router";
import auditEvents from "./auditEvents";
import me from "./me";
import sessions from "./sessions";
import users from "./users";
import userStats from "./userStats";
import events from "./events";
import noticeMute from "./noticeMute";
import notifications from "./notifications";
import pushKey from "./pushKey";
import pushSubscriptions from "./pushSubscriptions";
import contacts from "./contacts";
import conversations from "./conversations";
import formularios from "./formularios";

// Módulos montados sob /api/v1, como [path, router].
export const modules: Array<[string, Router]> = [
  ["/sessions", sessions],
  ["/me", me],
  ["/users", users],
  ["/auditEvents", auditEvents],
  ["/userStats", userStats],
  ["/notifications", notifications],
  ["/events", events],
  ["/pushSubscriptions", pushSubscriptions],
  ["/pushKey", pushKey],
  ["/noticeMute", noticeMute],
  ["/conversations", conversations],
  ["/contacts", contacts],
  ["/formularios", formularios],
];
