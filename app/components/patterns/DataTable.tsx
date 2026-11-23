import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { createContext, Fragment, useContext } from "react";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { formatNumber } from "~/lib/format";
import { cn } from "~/lib/utils";
import { EmptyState, ErrorState } from "./EmptyState";
import { ListToolbar, type ListSearch } from "./ListToolbar";
import { SearchableSelect } from "./SearchableSelect";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  // Campo de ordenação na API. Sem ele, a coluna não ordena.
  sortField?: string;
  // Nome das duas direções na ordenação do celular, ex.: ["Nome A–Z", "Nome Z–A"]. Sem ele, o
  // cabeçalho com "(crescente)" e "(decrescente)".
  sortLabels?: [ascending: string, descending: string];
  className?: string;
  // No celular a tabela vira lista de cards: a primeira coluna é o título do card e as outras viram
  // pares rótulo e valor. Coluna secundária pode sair do card.
  hideOnMobile?: boolean;
};

// Contagem acima da lista no celular: [singular, plural], ex.: ["usuário", "usuários"].
type CountLabel = [singular: string, plural: string];

type DataTableProps<T> = {
  search: ListSearch;
  // Filtros da lista: um FilterButton, ao lado da busca, dentro do card.
  filters?: React.ReactNode;
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  // Ordenação no formato da API: "campo" ou "-campo".
  sort?: string;
  onSortChange?: (sort: string) => void;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
  };
  onRowClick?: (row: T) => void;
  rowLabel?: (row: T) => string;
  // Clique direito na linha (menu de ações dela).
  onRowContextMenu?: (row: T) => void;
  // Card do celular feito pela página, no lugar do título com pares rótulo e valor.
  mobileCard?: (row: T) => React.ReactNode;
  countLabel?: CountLabel;
  empty: React.ComponentProps<typeof EmptyState>;
};

function SortButton({
  label,
  field,
  sort,
  onSortChange,
}: {
  label: string;
  field: string;
  sort?: string;
  onSortChange: (sort: string) => void;
}) {
  const active = sort === field || sort === `-${field}`;
  const descending = sort === `-${field}`;
  const Icon = !active ? ArrowUpDown : descending ? ArrowDown : ArrowUp;
  return (
    <button
      type="button"
      onClick={() => onSortChange(active && !descending ? `-${field}` : field)}
      className={cn(
        "inline-flex items-center gap-1 transition-colors hover:text-foreground",
        active && "text-foreground",
      )}
    >
      {label}
      <Icon size={12} />
    </button>
  );
}

// Linha acima da lista no celular, onde não há cabeçalho de coluna para clicar: a contagem e a
// ordenação em texto pequeno ("2 usuários · Nome A–Z"). Cada coluna ordenável vira duas opções.
function MobileListInfo<T>({
  columns,
  total,
  countLabel,
  sort,
  onSortChange,
}: {
  columns: Column<T>[];
  total?: number;
  countLabel: CountLabel;
  sort?: string;
  onSortChange?: (sort: string) => void;
}) {
  const options = onSortChange
    ? columns.flatMap((column) => {
        if (!column.sortField) return [];
        const [ascending, descending] = column.sortLabels ?? [
          `${column.header} (crescente)`,
          `${column.header} (decrescente)`,
        ];
        return [
          { value: column.sortField, label: ascending },
          { value: `-${column.sortField}`, label: descending },
        ];
      })
    : [];
  if (total === undefined && options.length === 0) return null;
  return (
    <div className="flex items-center gap-1.5 border-b px-6 py-2 text-xs text-muted-foreground md:hidden">
      {total !== undefined && (
        <span>
          <span className="font-mono">{formatNumber(total)}</span>{" "}
          {total === 1 ? countLabel[0] : countLabel[1]}
        </span>
      )}
      {total !== undefined && options.length > 0 && <span aria-hidden>·</span>}
      {options.length > 0 && onSortChange && (
        <SearchableSelect
          aria-label="Ordenar por"
          value={sort ?? ""}
          onChange={onSortChange}
          options={options}
          searchPlaceholder="Buscar ordenação..."
          className="h-auto w-auto gap-1 border-0 bg-transparent px-0 text-xs text-muted-foreground hover:text-foreground"
        />
      )}
    </div>
  );
}

// Onde a célula está: nos cards (celular) ou na tabela (desktop). As duas são montadas e só uma
// aparece; um menu controlado pela página abre só na que está na tela.
const VariantContext = createContext<"cards" | "table">("table");
export const useDataTableVariant = () => useContext(VariantContext);

// Padding das células: mais folga na primeira e na última coluna, alinhado com a barra de busca.
const cellPadding = "px-4 first:pl-6 last:pr-6";

export function DataTable<T>({
  search,
  filters,
  columns,
  rows,
  rowKey,
  isLoading,
  error,
  onRetry,
  sort,
  onSortChange,
  pagination,
  onRowClick,
  rowLabel,
  onRowContextMenu,
  mobileCard,
  countLabel = ["registro", "registros"],
  empty,
}: DataTableProps<T>) {
  const showSkeleton = isLoading && !rows;
  const [titleColumn, ...detailColumns] = columns;
  const mobileColumns = detailColumns.filter((column) => !column.hideOnMobile);

  const contextMenuProps = (row: T) =>
    onRowContextMenu
      ? {
          onContextMenu: (event: React.MouseEvent) => {
            event.preventDefault();
            onRowContextMenu(row);
          },
        }
      : {};

  // Linha e card abrem o item do mesmo jeito: clique, Enter ou espaço.
  const rowProps = (row: T) => ({
    ...contextMenuProps(row),
    ...(onRowClick
      ? {
          onClick: () => onRowClick(row),
          onKeyDown: (event: React.KeyboardEvent) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onRowClick(row);
            }
          },
          tabIndex: 0,
          "aria-label": rowLabel?.(row),
        }
      : {}),
  });
  const totalPages = pagination
    ? Math.max(1, Math.ceil(pagination.total / pagination.pageSize))
    : 1;

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
      <ListToolbar search={search} filters={filters} />

      {error && !rows ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : !showSkeleton && rows?.length === 0 ? (
        <EmptyState {...empty} />
      ) : (
        <>
          <MobileListInfo
            columns={columns}
            total={pagination?.total ?? (showSkeleton ? undefined : rows?.length)}
            countLabel={countLabel}
            sort={sort}
            onSortChange={onSortChange}
          />
          <VariantContext value="cards">
            <ul aria-label="Registros" className="divide-y md:hidden">
              {showSkeleton
                ? Array.from({ length: 3 }, (_, index) => (
                    <li key={index} className="space-y-2 px-6 py-4">
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-3 w-3/4" />
                    </li>
                  ))
                : rows?.map((row) => (
                    <li key={rowKey(row)}>
                      <div
                        {...rowProps(row)}
                        role={onRowClick ? "button" : undefined}
                        className={cn(
                          mobileCard ? "px-6 py-3" : "space-y-3 px-6 py-4",
                          onRowClick &&
                            "cursor-pointer transition-colors hover:bg-muted/50 focus-visible:bg-accent focus-visible:outline-none",
                        )}
                      >
                        {mobileCard ? (
                          mobileCard(row)
                        ) : (
                          <div className="min-w-0">{titleColumn.cell(row)}</div>
                        )}
                        {!mobileCard && mobileColumns.length > 0 && (
                          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
                            {mobileColumns.map((column) => (
                              <Fragment key={column.key}>
                                <dt className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                                  {column.header}
                                </dt>
                                <dd className="min-w-0">{column.cell(row)}</dd>
                              </Fragment>
                            ))}
                          </dl>
                        )}
                      </div>
                    </li>
                  ))}
            </ul>
          </VariantContext>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {columns.map((column) => {
                    const direction =
                      column.sortField && sort === column.sortField
                        ? "ascending"
                        : column.sortField && sort === `-${column.sortField}`
                          ? "descending"
                          : undefined;
                    return (
                      <TableHead
                        key={column.key}
                        aria-sort={direction}
                        className={cn(
                          "h-11 text-[10px] font-bold tracking-widest text-muted-foreground uppercase",
                          cellPadding,
                          column.className,
                        )}
                      >
                        {column.sortField && onSortChange ? (
                          <SortButton
                            label={column.header}
                            field={column.sortField}
                            sort={sort}
                            onSortChange={onSortChange}
                          />
                        ) : (
                          column.header
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {showSkeleton
                  ? Array.from({ length: 5 }, (_, index) => (
                      <TableRow key={index}>
                        {columns.map((column) => (
                          <TableCell key={column.key} className={cellPadding}>
                            <Skeleton className="h-4 w-3/4" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  : rows?.map((row) => (
                      <TableRow
                        key={rowKey(row)}
                        {...rowProps(row)}
                        className={cn(
                          onRowClick &&
                            "cursor-pointer focus-visible:bg-accent focus-visible:outline-none",
                        )}
                      >
                        {columns.map((column) => (
                          <TableCell
                            key={column.key}
                            className={cn("py-3", cellPadding, column.className)}
                          >
                            {column.cell(row)}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {pagination && pagination.total > 0 && (
        <div className="flex items-center justify-end border-t px-6 py-3 text-xs text-muted-foreground md:justify-between">
          {/* No celular a contagem já está acima da lista. */}
          <span className="hidden md:inline">
            <span className="font-mono">{formatNumber(pagination.total)}</span>{" "}
            {pagination.total === 1 ? countLabel[0] : countLabel[1]}
          </span>
          <div className="flex items-center gap-2">
            <span>
              Página <span className="font-mono">{pagination.page}</span> de{" "}
              <span className="font-mono">{totalPages}</span>
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Página anterior"
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Próxima página"
              disabled={pagination.page >= totalPages}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
