import { ListFilter } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";
import { useListParams } from "~/hooks/useListParams";
import {
  clearPeriod,
  hasPeriod,
  hasSearchFields,
  SearchFields,
  useListSearchContext,
} from "./SearchFields";

type FilterButtonProps = {
  // Chaves da URL que são filtro desta lista. O valor padrão de um filtro fica fora da URL (o
  // onChange grava null ao voltar ao padrão), então filtro ativo é chave presente. Daqui saem o
  // contador e o "Limpar filtros".
  keys: readonly string[];
  children?: React.ReactNode;
};

// Ícone de filtro dentro da caixa de busca: um botão só para tudo o que recorta a lista. Os filtros da
// lista entram como children, cada um num FilterField. Dentro do ListToolbar, o mesmo painel traz os
// campos da busca (`chave:`) e o período.
export function FilterButton({ keys, children }: FilterButtonProps) {
  const { searchParams, set } = useListParams();
  const context = useListSearchContext();
  const search = context && hasSearchFields(context.search) ? context.search : null;
  const periodActive = search ? hasPeriod(search) : false;
  // Aparece no botão, para quem olha a lista saber que ela está recortada sem abrir o painel. O
  // período conta; `campo:valor` não, porque já está à vista na caixa de busca.
  const active = keys.filter((key) => searchParams.has(key)).length + (periodActive ? 1 : 0);

  function clearAll() {
    if (keys.length > 0) set(Object.fromEntries(keys.map((key) => [key, null])));
    if (search && periodActive) clearPeriod(search);
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={
            active === 0 ? "Filtros" : `Filtros, ${active} ${active === 1 ? "ativo" : "ativos"}`
          }
          className="relative"
        >
          <ListFilter />
          {active > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] leading-none text-primary-foreground"
            >
              {active}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={16}
        aria-label="Filtros de pesquisa"
        className="max-h-(--radix-popover-content-available-height) w-80 gap-4 overflow-y-auto p-4"
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">Filtros de pesquisa</p>
          <Button size="sm" variant="ghost" disabled={active === 0} onClick={clearAll}>
            Limpar filtros
          </Button>
        </div>
        {children}
        {search && context && <SearchFields search={search} focus={context.focus} />}
      </PopoverContent>
    </Popover>
  );
}

// Um filtro dentro do painel, com o rótulo visível em cima. O htmlFor aponta para o id do
// SearchableSelect, que dispensa o aria-label.
export function FilterField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
