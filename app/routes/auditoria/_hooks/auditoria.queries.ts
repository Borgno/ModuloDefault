import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { AUDIT_TARGETS } from "~/config/audit";
import { api } from "~/lib/api";
import type { AuditEvent, Page } from "~/types/api";
import type { User } from "~/types/user";

export const PAGE_SIZE = 20;

// Parâmetros da lista, lidos da URL. O período vai dentro da busca (`de:` e `ate:`).
export type AuditParams = {
  search?: string;
  targetType?: string;
  actorId?: string;
  page: number;
};

export function auditParamsFrom(searchParams: URLSearchParams): AuditParams {
  const targetType = searchParams.get("targetType");
  return {
    search: searchParams.get("search") || undefined,
    targetType: targetType && targetType in AUDIT_TARGETS ? targetType : undefined,
    actorId: searchParams.get("actorId") || undefined,
    page: Math.max(1, Number(searchParams.get("page")) || 1),
  };
}

export const auditEventsQuery = (params: AuditParams) =>
  queryOptions({
    queryKey: ["auditEvents", "list", params],
    queryFn: ({ signal }) => {
      const query = new URLSearchParams({ page: String(params.page), pageSize: String(PAGE_SIZE) });
      if (params.search) query.set("search", params.search);
      if (params.targetType) query.set("targetType", params.targetType);
      if (params.actorId) query.set("actorId", params.actorId);
      return api.get<Page<AuditEvent>>(`/auditEvents?${query}`, { signal });
    },
    // Sempre busca de novo ao abrir: assim nenhum outro módulo precisa invalidar a auditoria.
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

// Opções do filtro "Quem fez". Quem não couber nas 100 ainda aparece pela busca, que olha o nome e o
// e-mail de quem fez.
export const actorOptionsQuery = queryOptions({
  queryKey: ["users", "auditFilter"],
  queryFn: ({ signal }) => api.get<Page<User>>("/users?sort=fullName&pageSize=100", { signal }),
  staleTime: 5 * 60_000,
});
