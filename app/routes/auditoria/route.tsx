import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { PageHeader } from "~/components/layout/PageHeader";
import { DataTable, type Column } from "~/components/patterns/DataTable";
import { FilterButton, FilterField } from "~/components/patterns/FilterButton";
import { SearchableSelect } from "~/components/patterns/SearchableSelect";
import { Badge } from "~/components/ui/badge";
import { APP_NAME } from "~/config/app";
import { AUDIT_TARGETS } from "~/config/audit";
import { useListParams } from "~/hooks/useListParams";
import { useListSearch } from "~/hooks/useListSearch";
import { auditAction, auditTargetLabel } from "~/lib/audit";
import { requireRole } from "~/lib/auth";
import { formatDateTime } from "~/lib/format";
import { queryClient } from "~/lib/queryClient";
import type { SearchKey } from "~/lib/search";
import type { AuditEvent } from "~/types/api";
import type { Route } from "./+types/route";
import { AuditDrawer } from "./_components/AuditDrawer";
import {
  actorOptionsQuery,
  auditEventsQuery,
  auditParamsFrom,
  PAGE_SIZE,
} from "./_hooks/auditoria.queries";

export const meta: Route.MetaFunction = () => [{ title: `Auditoria | ${APP_NAME}` }];

export const clientMiddleware: Route.ClientMiddlewareFunction[] = [
  async ({ request }) => {
    await requireRole(request, "admin");
  },
];

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  void queryClient.prefetchQuery(
    auditEventsQuery(auditParamsFrom(new URL(request.url).searchParams)),
  );
  return null;
}

function ActionBadge({ event }: { event: AuditEvent }) {
  const { label, tone } = auditAction(event);
  return <Badge variant={tone}>{label}</Badge>;
}

// Linha gravada antes de o nome existir mostra o id.
const nameOf = (event: AuditEvent) => event.targetLabel ?? event.targetId;

const columns: Column<AuditEvent>[] = [
  {
    key: "createdAt",
    header: "Quando",
    className: "whitespace-nowrap",
    cell: (event) => <span className="font-mono text-xs">{formatDateTime(event.createdAt)}</span>,
  },
  {
    key: "target",
    header: "Registro",
    cell: (event) => (
      <div>
        <p className="font-bold">{nameOf(event)}</p>
        <p className="font-inter text-xs text-muted-foreground">
          {auditTargetLabel(event.targetType)}
        </p>
      </div>
    ),
  },
  { key: "action", header: "Ação", cell: (event) => <ActionBadge event={event} /> },
  {
    key: "actor",
    header: "Quem fez",
    cell: (event) => (
      <span className="font-inter text-xs">{event.actor?.fullName ?? "Sistema"}</span>
    ),
  },
];

function AuditMobileCard({ event }: { event: AuditEvent }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="truncate font-bold">{nameOf(event)}</p>
      <ActionBadge event={event} />
      <p className="flex items-center gap-1.5 font-inter text-xs text-muted-foreground">
        <span className="min-w-0 truncate">{event.actor?.fullName ?? "Sistema"}</span>
        <span aria-hidden>·</span>
        <span className="shrink-0 font-mono">{formatDateTime(event.createdAt)}</span>
      </p>
    </div>
  );
}

// Chaves da URL que são filtro da lista: dão o contador e o "Limpar filtros" do FilterButton.
const FILTERS = ["targetType", "actorId"] as const;

// Chaves de `campo:valor` da busca, as mesmas de AUDIT_SEARCH_KEYS no servidor.
const SEARCH_KEYS: SearchKey[] = [{ key: "registro", label: "Nome do registro" }];

export default function AuditoriaPage() {
  const { searchParams, set } = useListParams();
  const params = auditParamsFrom(searchParams);
  const list = useQuery(auditEventsQuery(params));
  const users = useQuery(actorOptionsQuery);
  const search = useListSearch(params.search);

  const filtered = Boolean(params.search) || FILTERS.some((key) => searchParams.has(key));
  const eventId = searchParams.get("eventId");
  const open = list.data?.data.find((event) => event.id === eventId) ?? null;

  return (
    <>
      <PageHeader
        title="Auditoria"
        description="Tudo o que aconteceu no sistema: quem fez, quando e o que mudou."
      />
      <DataTable
        search={{
          ...search,
          placeholder: "Buscar por registro ou quem fez",
          keys: SEARCH_KEYS,
          periodLabel: "Período da ação",
        }}
        filters={
          <FilterButton keys={FILTERS}>
            <FilterField label="Tipo de registro" htmlFor="filtro-tipo">
              <SearchableSelect
                id="filtro-tipo"
                value={params.targetType ?? "all"}
                onChange={(value) => set({ targetType: value === "all" ? null : value })}
                options={[
                  { value: "all", label: "Todos os tipos" },
                  ...Object.entries(AUDIT_TARGETS).map(([value, { label }]) => ({ value, label })),
                ]}
                searchPlaceholder="Buscar tipo..."
              />
            </FilterField>
            <FilterField label="Quem fez" htmlFor="filtro-autor">
              <SearchableSelect
                id="filtro-autor"
                value={params.actorId ?? "all"}
                onChange={(value) => set({ actorId: value === "all" ? null : value })}
                options={[
                  { value: "all", label: "Todos os usuários" },
                  ...(users.data?.data ?? []).map((user) => ({
                    value: user.id,
                    label: `${user.fullName} (${user.email})`,
                  })),
                ]}
                searchPlaceholder="Buscar usuário..."
              />
            </FilterField>
          </FilterButton>
        }
        columns={columns}
        mobileCard={(event) => <AuditMobileCard event={event} />}
        countLabel={["registro", "registros"]}
        rows={list.data?.data}
        rowKey={(event) => event.id}
        rowLabel={(event) => `Ver ${auditAction(event).label}: ${nameOf(event)}`}
        isLoading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        onRowClick={(event) => set({ eventId: event.id }, { resetPage: false })}
        pagination={
          list.data && {
            page: params.page,
            pageSize: PAGE_SIZE,
            total: list.data.meta.total,
            onPageChange: (page) => set({ page: String(page) }),
          }
        }
        empty={{
          icon: History,
          title: "Nenhum registro encontrado",
          description: filtered ? "Ajuste a busca ou os filtros." : undefined,
        }}
      />
      <AuditDrawer event={open} onClose={() => set({ eventId: null }, { resetPage: false })} />
    </>
  );
}
