import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";

export type DrawerTab = {
  value: string;
  label: string;
  // Itens que pedem atenção dentro da aba (vencido, faltando). Aparece no rótulo para a aba fechada
  // não esconder o alerta. `countLabel` é o que o leitor de tela fala no lugar do número.
  count?: number;
  countLabel?: string;
  content: React.ReactNode;
};

type EntityDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
  // Resumo e ações do registro: ficam fixos no topo, fora da rolagem.
  summary?: React.ReactNode;
  // Com abas, o conteúdo de cada uma substitui o children.
  tabs?: DrawerTab[];
  // Aba ativa controlada por quem usa (a lista guarda em ?tab=). A primeira é o padrão: escolhê-la
  // chama onTabChange(null), para ela ficar fora da URL. Sem onTabChange, o Radix controla sozinho.
  activeTab?: string | null;
  onTabChange?: (value: string | null) => void;
  children?: React.ReactNode;
};

// Painel lateral para ver e editar um registro sem sair da lista. Esc fecha e o foco volta para
// quem abriu (Radix).
export function EntityDrawer({
  open,
  onOpenChange,
  title,
  description,
  footer,
  summary,
  tabs,
  activeTab,
  onTabChange,
  children,
}: EntityDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b p-6">
          <SheetTitle className="text-lg font-bold">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        {summary && <div className="space-y-4 border-b p-6">{summary}</div>}
        {tabs && tabs.length > 0 ? (
          <DrawerTabs tabs={tabs} activeTab={activeTab} onTabChange={onTabChange} />
        ) : (
          <div className="flex-1 space-y-8 overflow-y-auto p-6">{children}</div>
        )}
        {footer && <SheetFooter className="border-t p-4">{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}

const TAB_TRIGGER = "h-10 flex-auto text-xs font-bold data-active:bg-card";

// A lista de abas fica fixa e só o conteúdo rola. O Radix desmonta a aba inativa: o que ela busca só
// carrega quando abre.
function DrawerTabs({
  tabs,
  activeTab,
  onTabChange,
}: {
  tabs: DrawerTab[];
  activeTab?: string | null;
  onTabChange?: (value: string | null) => void;
}) {
  const first = tabs[0].value;
  const current = activeTab && tabs.some((tab) => tab.value === activeTab) ? activeTab : first;
  const controlled = onTabChange
    ? {
        value: current,
        onValueChange: (value: string) => onTabChange(value === first ? null : value),
      }
    : { defaultValue: first };

  return (
    <Tabs {...controlled} className="min-h-0 flex-1 gap-0">
      <div className="px-6 pt-4">
        <TabsList className="h-11 w-full bg-accent">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className={TAB_TRIGGER}>
              {tab.label}
              <TabCount count={tab.count ?? 0} label={tab.countLabel} />
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((tab) => (
        <TabsContent key={tab.value} value={tab.value} className="space-y-8 overflow-y-auto p-6">
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}

function TabCount({ count, label }: { count: number; label?: string }) {
  if (count === 0) return null;
  return (
    <>
      <span
        aria-hidden="true"
        className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-badge-destructive-bg px-1 text-[10px] font-bold text-badge-destructive-fg"
      >
        {count}
      </span>
      <span className="sr-only">{label ?? String(count)}</span>
    </>
  );
}

// Seção com título dentro do drawer.
export function DrawerSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}
