import { Search, X } from "lucide-react";
import { useId, useMemo, useRef } from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH, shortValueKeys } from "~/lib/search";
import { FilterButton } from "./FilterButton";
import { hasSearchFields, ListSearchContext, type ListSearch } from "./SearchFields";

export type { ListSearch };

// Barra de uma lista: a caixa de busca com o FilterButton dentro, no canto direito. O DataTable já a
// inclui; uma lista que não é tabela (kanban, cards) usa esta barra direto, no topo do próprio card. Os
// campos da busca e o período ficam no painel do FilterButton, junto dos filtros: um botão só. Lista com
// campos e sem filtros ganha o botão do mesmo jeito.
export function ListToolbar({
  search,
  filters,
}: {
  search: ListSearch;
  filters?: React.ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const context = useMemo(() => ({ search, focus: () => inputRef.current?.focus() }), [search]);

  return (
    <ListSearchContext.Provider value={context}>
      <div className="border-b px-6 py-4">
        <SearchBox
          search={search}
          inputRef={inputRef}
          filters={filters ?? (hasSearchFields(search) && <FilterButton keys={[]} />)}
        />
      </div>
    </ListSearchContext.Provider>
  );
}

function SearchBox({
  search,
  inputRef,
  filters,
}: {
  search: ListSearch;
  inputRef: React.RefObject<HTMLInputElement | null>;
  filters: React.ReactNode;
}) {
  const { value, onChange, placeholder, tooShort = false, keys = [] } = search;
  const hintId = useId();
  const shortKeys = useMemo(() => shortValueKeys(value, keys), [value, keys]);

  // O que o servidor descartaria em silêncio, dito antes.
  const hint = tooShort
    ? `Digite ao menos ${MIN_SEARCH_LENGTH} caracteres para buscar.`
    : shortKeys.length > 0
      ? `O valor de ${shortKeys.map((k) => `${k}:`).join(", ")} é curto demais: esse filtro foi ignorado.`
      : null;

  return (
    <div>
      <div className="relative">
        <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-dim" />
        <Input
          ref={inputRef}
          type="search"
          aria-label={placeholder}
          aria-describedby={hint ? hintId : undefined}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          // Impede a digitação em vez de o servidor recusar depois.
          maxLength={MAX_SEARCH_LENGTH}
          className="pr-16 pl-9 [&::-webkit-search-cancel-button]:hidden"
        />

        <div className="absolute top-1/2 right-1 flex -translate-y-1/2 items-center">
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Limpar busca"
              onClick={() => {
                onChange("");
                inputRef.current?.focus();
              }}
            >
              <X />
            </Button>
          )}
          {filters}
        </div>
      </div>

      {hint && (
        <p id={hintId} role="status" className="mt-1.5 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
