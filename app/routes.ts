import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  route("login", "routes/login.tsx"),
  route("change-password", "routes/change-password.tsx"),

  // Tudo aqui dentro exige sessão (guard no clientMiddleware do layout).
  layout("routes/app-layout.tsx", [
    index("routes/dashboard/route.tsx"),
    route("users", "routes/users/route.tsx"),
    // @modulo:chat
    route("chat", "routes/chat/route.tsx"),
    // @modulo:fim
    // @modulo:formularios
    route("formularios", "routes/formularios/route.tsx"),
    route("formularios/novo", "routes/formularios/editor.tsx", { id: "formularios-novo" }),
    route("formularios/:id", "routes/formularios/editor.tsx"),
    // @modulo:fim
    route("profile", "routes/profile.tsx"),
    route("*", "routes/not-found.tsx"),
  ]),
] satisfies RouteConfig;
