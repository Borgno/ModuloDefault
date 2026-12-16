import { useQuery } from "@tanstack/react-query";
import { UserPlus, Users as UsersIcon } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "~/components/layout/PageHeader";
import { DataTable, type Column } from "~/components/patterns/DataTable";
import { FilterButton, FilterField } from "~/components/patterns/FilterButton";
import { SearchableSelect } from "~/components/patterns/SearchableSelect";
import { Button } from "~/components/ui/button";
import { APP_NAME } from "~/config/app";
import { useListParams } from "~/hooks/useListParams";
import { useListSearch } from "~/hooks/useListSearch";
import { meQuery, requireRole } from "~/lib/auth";
import { formatDateTime, formatTimeAgo } from "~/lib/format";
import { queryClient } from "~/lib/queryClient";
import type { SearchKey } from "~/lib/search";
import type { User } from "~/types/user";
import type { Route } from "./+types/route";
import { CreateUserDialog } from "./_components/CreateUserDialog";
import { RoleBadge, StatusBadge } from "./_components/UserBadges";
import { UserDrawer } from "./_components/UserDrawer";
import { PAGE_SIZE, usersParamsFrom, usersQuery } from "./_hooks/users.queries";

export const meta: Route.MetaFunction = () => [{ title: `Usuários | ${APP_NAME}` }];

export const clientMiddleware: Route.ClientMiddlewareFunction[] = [
  async ({ request }) => {
    await requireRole(request, "admin");
  },
];

// Começa a buscar a lista junto com a navegação, em vez de esperar a tela montar.
export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const params = usersParamsFrom(new URL(request.url).searchParams);
  void queryClient.prefetchQuery(usersQuery(params));
  return null;
}

const columns: Column<User>[] = [
  {
    key: "name",
    header: "Nome",
    sortField: "fullName",
    sortLabels: ["Nome A–Z", "Nome Z–A"],
    cell: (user) => (
      <div>
        <p className="font-bold">{user.fullName}</p>
        <p className="font-inter text-xs text-muted-foreground">{user.email}</p>
      </div>
    ),
  },
  { key: "role", header: "Cargo", cell: (user) => <RoleBadge role={user.role} /> },
  { key: "status", header: "Status", cell: (user) => <StatusBadge user={user} /> },
  {
    key: "lastLoginAt",
    header: "Último acesso",
    sortField: "lastLoginAt",
    sortLabels: ["Acesso mais antigo", "Acesso mais recente"],
    cell: (user) => <span className="font-mono text-xs">{formatDateTime(user.lastLoginAt)}</span>,
  },
  {
    key: "createdAt",
    header: "Criado em",
    sortField: "createdAt",
    sortLabels: ["Criado há mais tempo", "Criado mais recente"],
    hideOnMobile: true,
    cell: (user) => <span className="font-mono text-xs">{formatDateTime(user.createdAt)}</span>,
  },
];

// Card do celular em duas linhas: nome com o cargo à direita, e embaixo e-mail e último acesso. O
// status só aparece quando foge do normal (inativo ou troca de senha pendente).
function UserMobileCard({ user }: { user: User }) {
  const unusual = !user.active || user.mustChangePassword;
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-center justify-between gap-3">
        <p className="truncate font-bold">{user.fullName}</p>
        <RoleBadge role={user.role} />
      </div>
      <p className="flex items-center gap-1.5 font-inter text-xs text-muted-foreground">
        <span className="min-w-0 truncate">{user.email}</span>
        <span aria-hidden>·</span>
        <span className="shrink-0">{formatTimeAgo(user.lastLoginAt, "nunca acessou")}</span>
      </p>
      {unusual && <StatusBadge user={user} />}
    </div>
  );
}

// Chaves da URL que são filtro da lista: dão o contador e o "Limpar filtros" do FilterButton.
const FILTERS = ["role", "active"] as const;

// Chaves de `campo:valor` da busca, as mesmas de USER_SEARCH_KEYS no servidor.
const SEARCH_KEYS: SearchKey[] = [
  { key: "nome", label: "Nome" },
  { key: "email", label: "E-mail" },
  { key: "cargo", label: "Cargo: admin ou usuário" },
  { key: "status", label: "Status: ativo ou inativo" },
];

export default function UsersPage() {
  const { searchParams, set } = useListParams();
  const params = usersParamsFrom(searchParams);
  const list = useQuery(usersQuery(params));
  const { data: me } = useQuery(meQuery);
  const [creating, setCreating] = useState(false);

  const search = useListSearch(params.search);

  const selectedId = searchParams.get("userId");
  const filtered = Boolean(params.search) || FILTERS.some((key) => searchParams.has(key));

  return (
    <>
      <PageHeader
        title="Usuários"
        description="Quem acessa o sistema, com qual cargo, e o histórico de cada um."
        actions={
          <Button variant="solid" onClick={() => setCreating(true)}>
            <UserPlus />
            Novo usuário
          </Button>
        }
      />

      <DataTable
        search={{
          ...search,
          placeholder: "Buscar usuário",
          keys: SEARCH_KEYS,
          periodLabel: "Período de criação",
        }}
        filters={
          <FilterButton keys={FILTERS}>
            <FilterField label="Cargo" htmlFor="filtro-cargo">
              <SearchableSelect
                id="filtro-cargo"
                value={params.role ?? "all"}
                onChange={(value) => set({ role: value === "all" ? null : value })}
                options={[
                  { value: "all", label: "Todos os cargos" },
                  { value: "admin", label: "Administrador" },
                  { value: "user", label: "Usuário" },
                ]}
                searchPlaceholder="Buscar cargo..."
              />
            </FilterField>
            <FilterField label="Status" htmlFor="filtro-status">
              <SearchableSelect
                id="filtro-status"
                value={params.active ?? "all"}
                onChange={(value) => set({ active: value === "all" ? null : value })}
                options={[
                  { value: "all", label: "Todos os status" },
                  { value: "true", label: "Ativos" },
                  { value: "false", label: "Inativos" },
                ]}
                searchPlaceholder="Buscar status..."
              />
            </FilterField>
          </FilterButton>
        }
        columns={columns}
        mobileCard={(user) => <UserMobileCard user={user} />}
        countLabel={["usuário", "usuários"]}
        rows={list.data?.data}
        rowKey={(user) => user.id}
        rowLabel={(user) => `Abrir ${user.fullName}`}
        isLoading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        sort={params.sort}
        onSortChange={(sort) => set({ sort })}
        // Outro registro abre na primeira aba.
        onRowClick={(user) => set({ userId: user.id, tab: null }, { resetPage: false })}
        pagination={
          list.data && {
            page: params.page,
            pageSize: PAGE_SIZE,
            total: list.data.meta.total,
            onPageChange: (page) => set({ page: String(page) }),
          }
        }
        empty={{
          icon: UsersIcon,
          title: "Nenhum usuário encontrado",
          description: filtered
            ? "Ajuste a busca ou os filtros."
            : "Crie o primeiro usuário para começar.",
        }}
      />

      <CreateUserDialog open={creating} onOpenChange={setCreating} />
      {me && (
        <UserDrawer
          userId={selectedId}
          currentUserId={me.id}
          tab={searchParams.get("tab")}
          onTabChange={(tab) => set({ tab }, { resetPage: false })}
          onClose={() => set({ userId: null, tab: null }, { resetPage: false })}
        />
      )}
    </>
  );
}
