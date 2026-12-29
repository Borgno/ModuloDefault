import type { DraggableProvidedDragHandleProps } from "@hello-pangea/dnd";
import {
  ArrowDown,
  ArrowUp,
  Circle,
  GripVertical,
  List,
  Paperclip,
  Plus,
  Square,
  SquareCheck,
  SquareChevronDown,
  Trash2,
  Type,
  X,
  type LucideIcon,
} from "lucide-react";
import { SearchableSelect } from "~/components/patterns/SearchableSelect";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Separator } from "~/components/ui/separator";
import { Switch } from "~/components/ui/switch";
import { FORMATOS } from "~/lib/formulario/formatos";
import { TIPOS_ARQUIVO } from "~/lib/formulario/tiposArquivo";
import { cn } from "~/lib/utils";
import type { Campo, FormatoTexto, SubCampo, TipoCampo } from "~/types/formulario";
import {
  adicionar,
  adicionarOpcao,
  atualizar,
  atualizarOpcao,
  mover,
  remover,
  removerOpcao,
  temOpcoes,
  TIPOS,
  type Caminho,
} from "./campos";

const ICONES: Record<TipoCampo, LucideIcon> = {
  text: Type,
  checkbox: SquareCheck,
  select: SquareChevronDown,
  "lista-textos": List,
  arquivo: Paperclip,
};

type Comum = {
  campo: SubCampo;
  caminho: Caminho;
  numero: string;
  campos: Campo[];
  onChange: (campos: Campo[]) => void;
  // Erro do servidor por caminho ("campos.1.opcoes.0.subCampos.0.label").
  erro: (field: string) => string | undefined;
};

type CampoCardProps = Comum & {
  selecionado: boolean;
  onSelecionar: () => void;
  // Primeiro erro da pergunta ou de qualquer coisa dentro dela, para o card fechado avisar.
  erroResumo?: string;
  // Alça do arrastar, vinda do Draggable do editor. Só a pergunta principal é arrastável.
  alca?: DraggableProvidedDragHandleProps | null;
  arrastando?: boolean;
};

function campoPath(caminho: Caminho) {
  return caminho.sub === undefined
    ? `campos.${caminho.campo}`
    : `campos.${caminho.campo}.opcoes.${caminho.opcao}.subCampos.${caminho.sub}`;
}

function Interruptor({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold select-none">
      <Switch checked={checked} onCheckedChange={onChange} />
      {children}
    </label>
  );
}

function Marcador({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold select-none">
      <input
        type="checkbox"
        className="size-4 accent-primary"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  );
}

function Erro({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-xs font-bold text-destructive">
      {children}
    </p>
  );
}

// Input sem caixa, só com a linha de baixo, como no construtor do IntraNet.
const SUBLINHADO =
  "h-10 w-full min-w-0 border-b border-transparent bg-transparent px-1 font-inter text-sm transition-colors duration-200 ease-ui outline-none placeholder:text-dim hover:border-border focus:border-primary aria-invalid:border-destructive";

function contarCondicionais(campo: SubCampo) {
  return (campo as Campo).opcoes?.reduce(
    (total, opcao) => total + (opcao.subCampos?.length ?? 0),
    0,
  );
}

// Pergunta principal: fechada mostra só o resumo; aberta mostra tudo. Uma aberta por vez.
export function CampoCard(props: CampoCardProps) {
  const { campo, caminho, numero, campos, onChange, erro, selecionado, onSelecionar } = props;
  const path = campoPath(caminho);
  const set = (mudanca: Partial<SubCampo>) => onChange(atualizar(campos, caminho, mudanca));
  const Icone = ICONES[campo.tipo];
  // A alça também anda pelo teclado: espaço pega, setas movem, espaço solta, Esc cancela.
  const alca = props.alca && { ...props.alca, "aria-label": `Arrastar pergunta ${numero}` };

  if (!selecionado) {
    const condicionais = contarCondicionais(campo);
    return (
      <section
        aria-label={`Pergunta ${numero}`}
        className={cn(
          "rounded-2xl border border-l-4 border-l-transparent bg-card transition-colors duration-200 ease-ui hover:border-l-dim",
          props.arrastando ? "shadow-card-elevated" : "shadow-card",
        )}
      >
        <div className="flex items-center">
          {alca && (
            <span
              {...alca}
              className="cursor-grab rounded-md py-3 pl-3 text-dim outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
            >
              <GripVertical className="size-4" />
            </span>
          )}
          <button
            type="button"
            aria-label={`Editar pergunta ${numero}`}
            onClick={onSelecionar}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-3 py-3 pr-4 text-left",
              alca ? "pl-2" : "pl-4",
            )}
          >
            <span className="font-mono text-xs text-muted-foreground">{numero}</span>
            <Icone className="size-4 shrink-0 text-dim" />
            <span
              className={cn(
                "flex-1 truncate text-sm font-bold",
                !campo.label && "font-normal text-muted-foreground italic",
              )}
            >
              {campo.label || "Pergunta sem texto"}
            </span>
            {!!condicionais && (
              <span className="shrink-0 text-xs text-muted-foreground">
                <span className="font-mono">{condicionais}</span>{" "}
                {condicionais === 1 ? "condicional" : "condicionais"}
              </span>
            )}
            {!campo.obrigatorio && (
              <span className="shrink-0 text-xs text-muted-foreground">opcional</span>
            )}
          </button>
        </div>
        {props.erroResumo && (
          <div className="px-4 pb-3">
            <Erro>{props.erroResumo}</Erro>
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label={`Pergunta ${numero}`}
      className="rounded-2xl border border-l-4 border-l-primary bg-card shadow-card-elevated"
    >
      {alca && (
        <div
          {...alca}
          className="flex cursor-grab justify-center rounded-t-2xl pt-2 text-dim outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
        >
          <GripVertical className="size-4 rotate-90" />
        </div>
      )}
      <div className={cn("space-y-4 p-5", alca && "pt-2")}>
        <div className="flex flex-wrap items-start gap-3">
          <span className="pt-2.5 font-mono text-xs text-muted-foreground">{numero}</span>
          <div className="min-w-48 flex-1 space-y-1">
            <input
              id={`pergunta-${campo.id}`}
              aria-label={`Texto da pergunta ${numero}`}
              placeholder="Pergunta"
              className={cn(SUBLINHADO, "font-sans text-base font-bold")}
              value={campo.label}
              aria-invalid={!!erro(`${path}.label`)}
              onChange={(event) => set({ label: event.target.value })}
            />
            <Erro>{erro(`${path}.label`) ?? erro(`${path}.id`)}</Erro>
          </div>
          <SearchableSelect
            aria-label={`Tipo da pergunta ${numero}`}
            className="w-48"
            value={campo.tipo}
            onChange={(tipo) => set({ tipo: tipo as TipoCampo })}
            options={TIPOS}
            searchPlaceholder="Buscar tipo..."
          />
        </div>

        <CorpoDoCampo {...props} />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1 border-t px-5 py-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Subir pergunta ${numero}`}
          onClick={() => onChange(mover(campos, caminho, -1))}
        >
          <ArrowUp />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Descer pergunta ${numero}`}
          onClick={() => onChange(mover(campos, caminho, 1))}
        >
          <ArrowDown />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Excluir pergunta ${numero}`}
          onClick={() => onChange(remover(campos, caminho))}
        >
          <Trash2 />
        </Button>
        <Separator orientation="vertical" className="mx-2 h-6" />
        <Interruptor checked={campo.obrigatorio} onChange={(obrigatorio) => set({ obrigatorio })}>
          Obrigatória
        </Interruptor>
      </div>
    </section>
  );
}

// Pergunta condicional, dentro de uma opção. Fica sempre aberta e com o desenho de antes: o desenho
// das condicionais aninhadas ainda vai ser combinado.
function CondicionalCard(props: Comum) {
  const { campo, caminho, numero, campos, onChange, erro } = props;
  const path = campoPath(caminho);
  const set = (mudanca: Partial<SubCampo>) => onChange(atualizar(campos, caminho, mudanca));

  return (
    <section
      aria-label={`Pergunta ${numero}`}
      className="space-y-4 rounded-2xl border border-dashed bg-card p-4"
    >
      <div className="flex flex-wrap items-start gap-3">
        <span className="pt-2 font-mono text-xs text-muted-foreground">{numero}</span>
        <div className="min-w-48 flex-1 space-y-1">
          <Input
            aria-label={`Texto da pergunta ${numero}`}
            placeholder="Pergunta condicional"
            value={campo.label}
            aria-invalid={!!erro(`${path}.label`)}
            onChange={(event) => set({ label: event.target.value })}
          />
          <Erro>{erro(`${path}.label`) ?? erro(`${path}.id`)}</Erro>
        </div>
        <SearchableSelect
          aria-label={`Tipo da pergunta ${numero}`}
          className="w-48"
          value={campo.tipo}
          onChange={(tipo) => set({ tipo: tipo as TipoCampo })}
          options={TIPOS}
          searchPlaceholder="Buscar tipo..."
        />
        <div className="flex items-center gap-1 pt-1.5">
          <Marcador checked={campo.obrigatorio} onChange={(obrigatorio) => set({ obrigatorio })}>
            Obrigatória
          </Marcador>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Subir pergunta ${numero}`}
            onClick={() => onChange(mover(campos, caminho, -1))}
          >
            <ArrowUp />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Descer pergunta ${numero}`}
            onClick={() => onChange(mover(campos, caminho, 1))}
          >
            <ArrowDown />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Excluir pergunta ${numero}`}
            onClick={() => onChange(remover(campos, caminho))}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      <CorpoDoCampo {...props} />
    </section>
  );
}

// O que muda conforme o tipo: opções (com as condicionais), formato do texto, regras do arquivo.
function CorpoDoCampo({ campo, caminho, numero, campos, onChange, erro }: Comum) {
  const path = campoPath(caminho);
  const condicional = caminho.sub !== undefined;
  const set = (mudanca: Partial<SubCampo>) => onChange(atualizar(campos, caminho, mudanca));
  const MarcaDaOpcao = campo.tipo === "checkbox" && campo.permiteMultiplas ? Square : Circle;

  if (temOpcoes(campo.tipo)) {
    return (
      <div className="space-y-2 pl-6">
        {campo.opcoes?.map((opcao, i) => (
          <div key={i} className="space-y-2">
            <div className="flex items-center gap-2">
              {campo.tipo === "select" ? (
                <span className="w-4 shrink-0 text-center font-mono text-xs text-muted-foreground">
                  {i + 1}
                </span>
              ) : (
                <MarcaDaOpcao className="size-4 shrink-0 text-dim" />
              )}
              <input
                aria-label={`Opção ${i + 1} da pergunta ${numero}`}
                placeholder={`Opção ${i + 1}`}
                className={cn(SUBLINHADO, "h-9")}
                value={opcao.valor}
                aria-invalid={!!erro(`${path}.opcoes.${i}.valor`)}
                onChange={(event) =>
                  onChange(atualizarOpcao(campos, caminho, i, event.target.value))
                }
              />
              {campo.opcoes!.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Excluir opção ${i + 1} da pergunta ${numero}`}
                  onClick={() => onChange(removerOpcao(campos, caminho, i))}
                >
                  <X />
                </Button>
              )}
            </div>
            <Erro>{erro(`${path}.opcoes.${i}.valor`)}</Erro>

            {!condicional && (
              <div className="ml-2 space-y-3 border-l pl-4">
                {(opcao as { subCampos?: SubCampo[] }).subCampos?.map((sub, k) => (
                  <CondicionalCard
                    key={sub.id}
                    campo={sub}
                    caminho={{ campo: caminho.campo, opcao: i, sub: k }}
                    numero={`${numero}.${i + 1}.${k + 1}`}
                    campos={campos}
                    onChange={onChange}
                    erro={erro}
                  />
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  onClick={() => onChange(adicionar(campos, { campo: caminho.campo, opcao: i }))}
                >
                  <Plus />
                  Pergunta se escolher “{opcao.valor || "esta opção"}”
                </Button>
              </div>
            )}
          </div>
        ))}
        <Erro>{erro(`${path}.opcoes`)}</Erro>
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => onChange(adicionarOpcao(campos, caminho))}
          >
            <Plus />
            Adicionar opção
          </Button>
          {campo.tipo === "checkbox" && (
            <Interruptor
              checked={campo.permiteMultiplas ?? false}
              onChange={(permiteMultiplas) => set({ permiteMultiplas })}
            >
              Seleção múltipla
            </Interruptor>
          )}
        </div>
      </div>
    );
  }

  if (campo.tipo === "text") {
    return (
      <div className="flex flex-wrap items-center gap-3 pl-6">
        <span className="text-xs font-bold">Formato</span>
        <SearchableSelect
          aria-label={`Formato da pergunta ${numero}`}
          className="w-44"
          value={campo.formato ?? "livre"}
          onChange={(formato) =>
            set({ formato: formato === "livre" ? undefined : (formato as FormatoTexto) })
          }
          options={FORMATOS}
          searchPlaceholder="Buscar formato..."
        />
        {campo.formato && (
          <p className="font-inter text-xs text-muted-foreground">
            Conferido no envio: a resposta fora do formato é recusada.
          </p>
        )}
      </div>
    );
  }

  if (campo.tipo === "lista-textos") {
    return (
      <p className="pl-6 font-inter text-xs text-muted-foreground">
        Quem responde pode adicionar vários itens de texto.
      </p>
    );
  }

  return (
    <div className="space-y-3 pl-6">
      <div className="flex flex-wrap items-center gap-4">
        <p className="font-inter text-xs text-muted-foreground">
          Até <span className="font-mono">10 MB</span> por arquivo.
        </p>
        <Interruptor
          checked={campo.permiteMultiplosArquivos ?? false}
          onChange={(permiteMultiplosArquivos) => set({ permiteMultiplosArquivos })}
        >
          Permitir vários arquivos
        </Interruptor>
      </div>
      <fieldset className="flex flex-wrap items-center gap-4">
        <legend className="mb-2 text-xs font-bold">
          Tipos aceitos{" "}
          <span className="font-inter font-normal text-muted-foreground">
            (nenhum marcado aceita qualquer arquivo)
          </span>
        </legend>
        {TIPOS_ARQUIVO.map((tipo) => (
          <Marcador
            key={tipo.value}
            checked={campo.tiposArquivo?.includes(tipo.value) ?? false}
            onChange={(marcado) => {
              const atuais = campo.tiposArquivo ?? [];
              const novos = marcado
                ? [...atuais, tipo.value]
                : atuais.filter((t) => t !== tipo.value);
              set({ tiposArquivo: novos.length ? novos : undefined });
            }}
          >
            {tipo.label}
          </Marcador>
        ))}
      </fieldset>
      <Erro>{erro(`${path}.tiposArquivo`)}</Erro>
    </div>
  );
}
