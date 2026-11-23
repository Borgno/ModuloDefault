import { queryOptions } from "@tanstack/react-query";
import { api } from "~/lib/api";
import { ROLE_LABELS } from "~/lib/labels";
import type { Page } from "~/types/api";
import type { Role, User } from "~/types/user";

// Um registro achado pela busca global (Ctrl+K). `to` é para onde o Enter leva.
export type SearchResult = { id: string; title: string; detail?: string; to: string };

export type SearchSource = {
  id: string;
  // Título do grupo no modal e nome no placeholder ("Buscar telas e usuários").
  heading: string;
  // Dica com a busca vazia: o que se procura e as chaves de `campo:valor`.
  hint: string;
  // Sem roles, todo usuário busca. Como no menu, esconder é conforto: o backend é quem barra.
  roles?: Role[];
  query: (term: string) => ReturnType<typeof searchQuery>;
};

// Quantos registros por fonte: o modal é para achar rápido, a lista completa fica na tela da fonte.
const RESULTS = 8;

const searchQuery = (
  key: string,
  term: string,
  fetch: (signal: AbortSignal) => Promise<SearchResult[]>,
) =>
  queryOptions({
    queryKey: [key, "globalSearch", term],
    queryFn: ({ signal }) => fetch(signal),
  });

// Fontes de registros da busca global. No template, os usuários, com a mesma gramática da lista
// (texto livre e `campo:valor`). Cada sistema troca ou soma as fontes do seu domínio aqui.
export const SEARCH_SOURCES: SearchSource[] = [
  {
    id: "users",
    heading: "Usuários",
    hint: "Usuários por nome, e-mail ou campo:valor (cargo:admin, status:inativo).",
    roles: ["admin"],
    query: (term) =>
      // Chave começando em "users": criar ou editar usuário invalida a busca junto com a lista.
      searchQuery("users", term, async (signal) => {
        const params = new URLSearchParams({
          search: term,
          sort: "fullName",
          page: "1",
          pageSize: String(RESULTS),
        });
        const page = await api.get<Page<User>>(`/users?${params}`, { signal });
        return page.data.map((user) => ({
          id: user.id,
          title: user.fullName,
          detail: `${user.email} · ${ROLE_LABELS[user.role]}${user.active ? "" : " · Inativo"}`,
          to: `/users?userId=${user.id}`,
        }));
      }),
  },
];

export function visibleSearchSources(role: Role) {
  return SEARCH_SOURCES.filter((source) => !source.roles || source.roles.includes(role));
}
