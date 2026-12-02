import { keepPreviousData, useQueries } from "@tanstack/react-query";
import { Loader2, Search, User as UserIcon } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "~/components/ui/command";
import { visibleNavigation, type NavItem } from "~/config/navigation";
import { visibleSearchSources } from "~/config/search";
import { useDebouncedValue } from "~/hooks/useDebouncedValue";
import { MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH } from "~/lib/search";
import { cn } from "~/lib/utils";
import type { User } from "~/types/user";

// Telas fora do menu lateral que a busca também acha.
const EXTRA_SCREENS: NavItem[] = [{ to: "/profile", label: "Meu perfil", icon: UserIcon }];

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

// Rótulo do atalho no botão: ⌘K no Mac, Ctrl K nos outros.
export const shortcutLabel = () => (isMac() ? "⌘K" : "Ctrl K");

const normalize = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const GlobalSearchContext = createContext<() => void>(() => {});

// Abre o modal de busca. Usado pelos botões da sidebar e da barra inferior.
export const useOpenGlobalSearch = () => useContext(GlobalSearchContext);

function SearchDialog({
  user,
  open,
  onOpenChange,
}: {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const [term, setTerm] = useState("");
  const trimmed = term.trim();
  const debounced = useDebouncedValue(trimmed, 250);
  const sources = visibleSearchSources(user.role);
  const searchable = debounced.length >= MIN_SEARCH_LENGTH;

  const results = useQueries({
    queries: sources.map((source) => ({
      ...source.query(debounced),
      // Fechado ou com termo curto, nenhuma fonte busca.
      enabled: open && searchable,
      placeholderData: keepPreviousData,
    })),
  });

  const screens = [
    ...visibleNavigation(user.role).flatMap((section) => section.items),
    ...EXTRA_SCREENS,
  ].filter((item) => !trimmed || normalize(item.label).includes(normalize(trimmed)));

  // Resultados de um termo antigo não aparecem: com o termo curto de novo, ou enquanto o atual não
  // chega, a fonte fica vazia em vez de mostrar o que casou com outro texto.
  const groups = sources.map((source, index) => {
    const query = results[index];
    const current = searchable && trimmed === debounced;
    return {
      source,
      items: current ? (query.data ?? []) : [],
      loading: searchable && (query.isFetching || trimmed !== debounced),
      error: current && query.isError,
    };
  });
  const loading = trimmed.length >= MIN_SEARCH_LENGTH && groups.some((group) => group.loading);

  function go(to: string) {
    onOpenChange(false);
    navigate(to);
  }

  const placeholder = ["telas", ...sources.map((source) => source.heading.toLowerCase())]
    .join(", ")
    .replace(/, ([^,]*)$/, " e $1");

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Busca"
      description="Busque telas e registros do sistema."
      className="sm:max-w-xl"
    >
      {/* Quem filtra as telas é a função acima e os registros vêm filtrados do servidor. */}
      <Command shouldFilter={false}>
        <CommandInput
          placeholder={`Buscar ${placeholder}`}
          aria-label="Buscar"
          value={term}
          onValueChange={setTerm}
          maxLength={MAX_SEARCH_LENGTH}
        />
        <CommandList className="max-h-[min(24rem,60dvh)]">
          <CommandEmpty>{loading ? "Buscando..." : "Nada encontrado."}</CommandEmpty>

          {screens.length > 0 && (
            <CommandGroup heading="Telas">
              {screens.map((item) => (
                <CommandItem key={item.to} value={`tela:${item.to}`} onSelect={() => go(item.to)}>
                  <item.icon />
                  {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {groups.map(({ source, items, loading, error }) =>
            items.length > 0 ? (
              <CommandGroup key={source.id} heading={source.heading}>
                {items.map((item) => (
                  <CommandItem
                    key={item.id}
                    value={`${source.id}:${item.id}`}
                    onSelect={() => go(item.to)}
                  >
                    <div className="min-w-0">
                      <p className="truncate">{item.title}</p>
                      {item.detail && (
                        <p className="truncate font-inter text-xs text-muted-foreground">
                          {item.detail}
                        </p>
                      )}
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : error ? (
              <p key={source.id} className="px-3 py-2 text-xs text-destructive">
                Não foi possível buscar {source.heading.toLowerCase()}.
              </p>
            ) : loading && screens.length > 0 ? (
              <p
                key={source.id}
                className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground"
              >
                <Loader2 className="size-3 animate-spin" />
                Buscando {source.heading.toLowerCase()}...
              </p>
            ) : null,
          )}

          {/* Dica com a busca vazia ou curta: o que mais dá para achar digitando. */}
          {trimmed.length < MIN_SEARCH_LENGTH &&
            sources.map((source) => (
              <p key={source.id} className="px-3 py-2 text-xs text-muted-foreground">
                {trimmed ? `Digite ao menos ${MIN_SEARCH_LENGTH} caracteres para buscar. ` : ""}
                {source.hint}
              </p>
            ))}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}

// Busca global: Ctrl+K (⌘K no Mac) abre o modal em qualquer tela autenticada. Lista as telas do menu
// que o cargo vê e os registros das fontes de app/config/search.ts.
export function GlobalSearchProvider({
  user,
  children,
}: {
  user: User;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Cada abertura monta o modal de novo, com o termo vazio: reabrir não mostra resultado velho.
  const [session, setSession] = useState(0);

  const openSearch = useCallback(() => {
    setSession((current) => current + 1);
    setOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) return;
      if (event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (open) setOpen(false);
      else openSearch();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, openSearch]);

  return (
    <GlobalSearchContext value={openSearch}>
      {children}
      <SearchDialog key={session} user={user} open={open} onOpenChange={setOpen} />
    </GlobalSearchContext>
  );
}

// Botão da busca para quem não conhece o atalho. Na sidebar aberta, parece um campo com o atalho à
// direita; recolhida e na barra inferior, só a lupa.
export function GlobalSearchButton({
  compact,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const open = useOpenGlobalSearch();
  return (
    <button
      type="button"
      onClick={open}
      aria-label="Buscar"
      aria-keyshortcuts="Control+K Meta+K"
      className={cn(
        compact
          ? "flex items-center justify-center"
          : "flex w-full items-center gap-2 rounded-lg border border-input bg-muted px-3 py-2 text-left font-inter text-xs text-muted-foreground transition-colors duration-200 ease-ui hover:border-primary/40 hover:text-foreground",
        className,
      )}
    >
      <Search size={compact ? 20 : 14} className="shrink-0" />
      {!compact && (
        <>
          <span className="flex-1">Buscar</span>
          <kbd className="rounded border bg-card px-1.5 font-mono text-[10px]">
            {shortcutLabel()}
          </kbd>
        </>
      )}
    </button>
  );
}
