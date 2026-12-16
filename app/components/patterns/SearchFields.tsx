import { CalendarDays, SlidersHorizontal } from "lucide-react";
import { createContext, useContext, useId, useMemo, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~/components/ui/accordion";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { periodFromTerm, withPeriod, type SearchKey } from "~/lib/search";

// Toda lista é pesquisável: a busca é obrigatória e vai para a API (?search=), não filtra no navegador.
// A caixa aceita texto livre e `campo:valor` (server/lib/search.ts). `keys` são as chaves da lista e
// `periodLabel` liga o período (`de:` e `ate:`); sem eles, a caixa é só texto livre.
export type ListSearch = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  // Tem texto e não alcança o mínimo. Vem do useListSearch.
  tooShort?: boolean;
  keys?: readonly SearchKey[];
  periodLabel?: string;
};

// A busca da barra, para o FilterButton mostrar os campos e o período no mesmo painel dos filtros.
// `focus` devolve o cursor para a caixa depois de inserir `chave:`.
export const ListSearchContext = createContext<{ search: ListSearch; focus: () => void } | null>(
  null,
);

export function useListSearchContext() {
  return useContext(ListSearchContext);
}

export function hasSearchFields(search: ListSearch) {
  return (search.keys?.length ?? 0) > 0 || Boolean(search.periodLabel);
}

// Período preenchido conta como filtro ativo no botão.
export function hasPeriod(search: ListSearch) {
  const period = periodFromTerm(search.value);
  return Boolean(period.from || period.to);
}

export function clearPeriod(search: ListSearch) {
  search.onChange(withPeriod(search.value, { from: "", to: "" }));
}

// Campos da busca e período, recolhidos no painel do FilterButton para ele não crescer demais. A seção
// que já tem valor abre aberta, para o filtro em uso não ficar escondido.
export function SearchFields({ search, focus }: { search: ListSearch; focus: () => void }) {
  const { value, onChange, keys = [], periodLabel } = search;
  const fromId = useId();
  const toId = useId();
  const period = useMemo(() => periodFromTerm(value), [value]);
  const [openSections] = useState(() => {
    const open: string[] = [];
    if (keys.some(({ key }) => new RegExp(`(^|\\s)${key}:`, "i").test(value))) open.push("fields");
    if (period.from || period.to) open.push("period");
    return open;
  });

  // Põe `chave:` no fim do que já está digitado e devolve o cursor para a caixa.
  function insertKey(key: string) {
    const base = value.trimEnd();
    onChange(base ? `${base} ${key}:` : `${key}:`);
    focus();
  }

  return (
    <Accordion type="multiple" defaultValue={openSections}>
      {keys.length > 0 && (
        <AccordionItem value="fields">
          <AccordionTrigger>
            <span className="flex items-center gap-1.5">
              <SlidersHorizontal size={14} />
              Campos da busca
            </span>
          </AccordionTrigger>
          <AccordionContent className="flex flex-wrap gap-1.5">
            {keys.map(({ key, label }) => (
              <Button
                key={key}
                type="button"
                variant="outline"
                size="xs"
                className="font-mono"
                title={label}
                onClick={() => insertKey(key)}
              >
                {key}:
              </Button>
            ))}
          </AccordionContent>
        </AccordionItem>
      )}

      {periodLabel && (
        <AccordionItem value="period">
          <AccordionTrigger>
            <span className="flex items-center gap-1.5">
              <CalendarDays size={14} />
              {periodLabel}
            </span>
          </AccordionTrigger>
          <AccordionContent className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor={fromId} className="text-xs text-muted-foreground">
                De
              </Label>
              <Input
                id={fromId}
                type="date"
                value={period.from}
                max={period.to || undefined}
                className="px-2 text-xs"
                onChange={(event) =>
                  onChange(withPeriod(value, { ...period, from: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={toId} className="text-xs text-muted-foreground">
                Até
              </Label>
              <Input
                id={toId}
                type="date"
                value={period.to}
                min={period.from || undefined}
                className="px-2 text-xs"
                onChange={(event) =>
                  onChange(withPeriod(value, { ...period, to: event.target.value }))
                }
              />
            </div>
          </AccordionContent>
        </AccordionItem>
      )}
    </Accordion>
  );
}
