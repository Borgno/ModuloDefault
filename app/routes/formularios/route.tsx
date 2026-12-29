import { useQuery } from "@tanstack/react-query";
import { FilePlus, FileText, Pencil, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { PageHeader } from "~/components/layout/PageHeader";
import { useConfirm } from "~/components/patterns/ConfirmDialog";
import { DataTable, type Column } from "~/components/patterns/DataTable";
import { Button } from "~/components/ui/button";
import { APP_NAME } from "~/config/app";
import { useListParams } from "~/hooks/useListParams";
import { useListSearch } from "~/hooks/useListSearch";
import { formatDateTime, formatNumber } from "~/lib/format";
import { queryClient } from "~/lib/queryClient";
import type { SearchKey } from "~/lib/search";
import type { Formulario } from "~/types/formulario";
import type { Route } from "./+types/route";
import { contarPerguntas } from "./_components/campos";
import {
  formulariosParamsFrom,
  formulariosQuery,
  PAGE_SIZE,
  useDeleteFormulario,
} from "./_hooks/formularios.queries";

export const meta: Route.MetaFunction = () => [{ title: `Formulários | ${APP_NAME}` }];

// Começa a buscar a lista junto com a navegação, em vez de esperar a tela montar.
export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const params = formulariosParamsFrom(new URL(request.url).searchParams);
  void queryClient.prefetchQuery(formulariosQuery(params));
  return null;
}

function Acoes({ formulario }: { formulario: Formulario }) {
  const confirm = useConfirm();
  const remove = useDeleteFormulario();

  async function apagar() {
    const ok = await confirm({
      title: `Apagar “${formulario.titulo}”?`,
      description: "Não dá para desfazer.",
      confirmLabel: "Apagar",
      variant: "destructive",
    });
    if (!ok) return;
    remove.mutate(formulario.id, {
      onSuccess: () => toast.success("Formulário apagado"),
      onError: (error) => toast.error(error.message),
    });
  }

  // O clique nos botões não abre a linha.
  return (
    <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
      <Button variant="ghost" size="icon-sm" aria-label={`Editar ${formulario.titulo}`} asChild>
        <Link to={`/formularios/${formulario.id}`}>
          <Pencil />
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Apagar ${formulario.titulo}`}
        disabled={remove.isPending}
        onClick={() => void apagar()}
      >
        <Trash2 />
      </Button>
    </div>
  );
}

const columns: Column<Formulario>[] = [
  {
    key: "titulo",
    header: "Formulário",
    sortField: "titulo",
    sortLabels: ["Título A–Z", "Título Z–A"],
    cell: (formulario) => <p className="font-bold">{formulario.titulo}</p>,
  },
  {
    key: "perguntas",
    header: "Perguntas",
    cell: (formulario) => (
      <span className="font-mono">{formatNumber(contarPerguntas(formulario.campos))}</span>
    ),
  },
  {
    key: "atualizadoEm",
    header: "Atualizado em",
    sortField: "atualizadoEm",
    sortLabels: ["Atualizado há mais tempo", "Atualizado mais recente"],
    hideOnMobile: true,
    cell: (formulario) => (
      <span className="font-mono text-xs">{formatDateTime(formulario.atualizadoEm)}</span>
    ),
  },
  {
    key: "criadoEm",
    header: "Criado em",
    sortField: "criadoEm",
    sortLabels: ["Criado há mais tempo", "Criado mais recente"],
    hideOnMobile: true,
    cell: (formulario) => (
      <span className="font-mono text-xs">{formatDateTime(formulario.criadoEm)}</span>
    ),
  },
  {
    key: "acoes",
    header: "",
    className: "w-28",
    cell: (formulario) => <Acoes formulario={formulario} />,
  },
];

// Card do celular: título com as ações à direita e, embaixo, quantas perguntas.
function FormularioMobileCard({ formulario }: { formulario: Formulario }) {
  const perguntas = contarPerguntas(formulario.campos);
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <p className="truncate font-bold">{formulario.titulo}</p>
        <p className="font-inter text-xs text-muted-foreground">
          <span className="font-mono">{formatNumber(perguntas)}</span>{" "}
          {perguntas === 1 ? "pergunta" : "perguntas"}
        </p>
      </div>
      <Acoes formulario={formulario} />
    </div>
  );
}

// Chaves de `campo:valor` da busca, as mesmas de FORMULARIO_SEARCH_KEYS no servidor.
const SEARCH_KEYS: SearchKey[] = [{ key: "titulo", label: "Título" }];

export default function FormulariosPage() {
  const navigate = useNavigate();
  const { searchParams, set } = useListParams();
  const params = formulariosParamsFrom(searchParams);
  const list = useQuery(formulariosQuery(params));
  const search = useListSearch(params.search);

  return (
    <>
      <PageHeader
        title="Formulários"
        description="Monte as perguntas, com opções que abrem perguntas condicionais."
        actions={
          <Button variant="solid" asChild>
            <Link to="/formularios/novo">
              <FilePlus />
              Novo formulário
            </Link>
          </Button>
        }
      />

      <DataTable
        search={{
          ...search,
          placeholder: "Buscar formulário",
          keys: SEARCH_KEYS,
          periodLabel: "Período de criação",
        }}
        columns={columns}
        mobileCard={(formulario) => <FormularioMobileCard formulario={formulario} />}
        countLabel={["formulário", "formulários"]}
        rows={list.data?.data}
        rowKey={(formulario) => formulario.id}
        rowLabel={(formulario) => `Abrir ${formulario.titulo}`}
        isLoading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        sort={params.sort}
        onSortChange={(sort) => set({ sort })}
        onRowClick={(formulario) => void navigate(`/formularios/${formulario.id}`)}
        pagination={
          list.data && {
            page: params.page,
            pageSize: PAGE_SIZE,
            total: list.data.meta.total,
            onPageChange: (page) => set({ page: String(page) }),
          }
        }
        empty={{
          icon: FileText,
          title: "Nenhum formulário encontrado",
          description: params.search
            ? "Ajuste a busca."
            : "Crie o primeiro formulário para começar.",
        }}
      />
    </>
  );
}
