import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import { ArrowLeft, Eye, Loader2, Pencil, Plus, Save } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useBlocker } from "react-router";
import { toast } from "sonner";
import { PreviaFormulario } from "~/components/formulario/PreviaFormulario";
import type { Arquivos, Valores } from "~/components/formulario/respostas";
import { RichTextEditor } from "~/components/formulario/RichTextEditor";
import { useConfirm } from "~/components/patterns/ConfirmDialog";
import { FormAlert } from "~/components/patterns/FormField";
import { Button } from "~/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { ApiError } from "~/lib/api";
import { cn } from "~/lib/utils";
import type { Campo, Formulario } from "~/types/formulario";
import { useSaveFormulario } from "../_hooks/formularios.queries";
import { CampoCard } from "./CampoCard";
import { adicionar, novoCampo, reordenar } from "./campos";

type Modo = "editar" | "previa";

// O Salvar fica no cabeçalho, ao lado dos modos, fora do <form>, e aponta para ele pelo id.
const FORM_ID = "editor-formulario";

// Segmentado como os do IntraNet: as duas opções à vista, sem abrir nada.
function AlternarModo({ modo, onChange }: { modo: Modo; onChange: (modo: Modo) => void }) {
  const opcoes = [
    { valor: "editar" as const, label: "Editar", icon: Pencil },
    { valor: "previa" as const, label: "Pré-visualizar", icon: Eye },
  ];
  return (
    <div className="flex w-fit items-center gap-0.5 rounded-lg border bg-muted p-0.5">
      {opcoes.map(({ valor, label, icon: Icone }) => (
        <button
          key={valor}
          type="button"
          aria-pressed={modo === valor}
          onClick={() => onChange(valor)}
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold text-muted-foreground transition-colors duration-200 ease-ui hover:text-foreground [&_svg]:size-3.5",
            modo === valor && "bg-card text-foreground shadow-card",
          )}
        >
          <Icone />
          {label}
        </button>
      ))}
    </div>
  );
}

// Card do canvas, como os do construtor do IntraNet. O de título e descrição tem a faixa no topo.
function CardDoCanvas({
  titulo,
  destaque,
  children,
}: {
  titulo?: string;
  destaque?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className={cn(
        "space-y-4 rounded-2xl border bg-card px-5 py-5 shadow-card",
        destaque && "border-t-8 border-t-primary",
      )}
    >
      {titulo && (
        <h3 className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
          {titulo}
        </h3>
      )}
      {children}
    </section>
  );
}

// Barra de inserir pergunta, como a do IntraNet. Na tela larga fica na coluna ao lado das
// perguntas e acompanha a rolagem; no celular flutua no rodapé, onde o polegar alcança. Os tipos
// de bloco do IntraNet (título de seção, imagem) não existem aqui, então só há o botão de pergunta.
function BarraDeInserir({ onAdicionar }: { onAdicionar: () => void }) {
  return (
    <div
      className={cn(
        "z-20 flex items-center gap-1 rounded-full border bg-card p-1.5",
        // No celular fica acima da barra de navegação do app.
        "fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 shadow-card-elevated",
        "md:sticky md:top-5 md:bottom-auto md:left-auto md:translate-x-0 md:flex-col md:self-start md:shadow-card",
      )}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label="Adicionar pergunta"
            onClick={onAdicionar}
          >
            <Plus />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="left">Adicionar pergunta</TooltipContent>
      </Tooltip>
    </div>
  );
}

const ERROS_DO_TOPO = ["titulo", "descricao"];

type EditorProps = {
  formulario?: Formulario;
  onSalvo: () => void;
};

// Página do editor, no formato do construtor do IntraNet: Voltar, modos e Salvar na barra do topo;
// no corpo, o card de título e descrição, as perguntas em cards e a barra de inserir ao lado. Sair
// com alteração não salva pede confirmação.
export function EditorFormulario({ formulario, onSalvo }: EditorProps) {
  const confirm = useConfirm();
  const save = useSaveFormulario(formulario?.id);
  const [titulo, setTitulo] = useState(formulario?.titulo ?? "");
  const [descricao, setDescricao] = useState(formulario?.descricao ?? "");
  const [campos, setCampos] = useState<Campo[]>(formulario?.campos ?? [novoCampo()]);
  // Uma pergunta aberta por vez, pelo id: subir ou descer não fecha a que está aberta.
  const [aberta, setAberta] = useState<string | null>(campos[0]?.id ?? null);

  const [modo, setModo] = useState<Modo>("editar");
  // O que foi preenchido na pré-visualização sobrevive ao ir e voltar, como no IntraNet.
  const [valores, setValores] = useState<Valores>({});
  const [arquivos, setArquivos] = useState<Arquivos>({});

  // A foto inicial é a do primeiro render; qualquer diferença conta como alteração.
  const atual = JSON.stringify([titulo, descricao, campos]);
  const [inicial] = useState(atual);
  const sujo = atual !== inicial;
  // Depois de salvar a página sai sem perguntar.
  const salvo = useRef(false);

  // Sair pelo app (Voltar, sidebar, outro link) com alteração não salva pede confirmação.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      sujo && !salvo.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    void confirm({
      title: "Descartar as alterações?",
      description: "O que foi mudado neste formulário e não foi salvo se perde.",
      confirmLabel: "Descartar",
      variant: "destructive",
    }).then((descartar) => (descartar ? blocker.proceed() : blocker.reset()));
  }, [blocker, confirm]);

  // Recarregar ou fechar a aba: o navegador mostra o aviso dele.
  useEffect(() => {
    if (!sujo) return;
    const avisar = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sujo]);

  const problem = save.error instanceof ApiError ? save.error : null;
  const erro = (field: string) => problem?.fieldError(field);
  const erroGeral =
    save.error && !problem?.problem.errors?.length
      ? save.error.message
      : problem?.problem.errors?.some((e) => !ERROS_DO_TOPO.includes(e.field)) &&
        "Há perguntas com problema. Confira as mensagens abaixo de cada uma.";

  // Primeiro erro da pergunta ou de qualquer coisa dentro dela, para o card fechado avisar.
  const erroDaPergunta = (i: number) =>
    problem?.problem.errors?.find(
      (e) => e.field === `campos.${i}` || e.field.startsWith(`campos.${i}.`),
    )?.message;

  function adicionarPergunta() {
    const novos = adicionar(campos);
    const id = novos[novos.length - 1].id;
    setCampos(novos);
    setAberta(id);
    // Depois do render, o card novo já está aberto e o texto da pergunta existe.
    requestAnimationFrame(() => document.getElementById(`pergunta-${id}`)?.focus());
  }

  // A pergunta aberta segue aberta: ela é guardada pelo id, não pela posição.
  function soltar({ source, destination }: DropResult) {
    if (!destination) return;
    setCampos((atuais) => reordenar(atuais, source.index, destination.index));
  }

  function salvar(event: React.FormEvent) {
    event.preventDefault();
    save.mutate(
      { titulo, descricao: descricao || null, campos },
      {
        onSuccess: () => {
          salvo.current = true;
          toast.success(formulario ? "Formulário salvo" : "Formulário criado");
          onSalvo();
        },
        // Abre a primeira pergunta com problema, para a mensagem aparecer junto do campo.
        onError: (error) => {
          setModo("editar");
          if (!(error instanceof ApiError)) return;
          const indice = error.problem.errors
            ?.map((e) => /^campos\.(\d+)/.exec(e.field)?.[1])
            .find((i) => i !== undefined);
          if (indice !== undefined) setAberta(campos[Number(indice)]?.id ?? null);
        },
      },
    );
  }

  return (
    <>
      {/* Gruda no topo da área que rola: Salvar e os modos ficam à mão em formulário comprido. */}
      <header className="sticky top-0 z-30 -mx-4 -mt-4 mb-5 flex flex-wrap items-center justify-between gap-2 border-b bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:-mt-6 md:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/formularios">
              <ArrowLeft />
              Voltar
            </Link>
          </Button>
          <h1 className="truncate text-base font-bold tracking-tight">
            {formulario ? "Editar formulário" : "Novo formulário"}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <AlternarModo modo={modo} onChange={setModo} />
          <Button type="submit" form={FORM_ID} variant="solid" size="sm" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
            {save.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </header>

      {/* pb-16 no celular: a barra de inserir flutua sobre o fim da lista. */}
      <div className="mx-auto max-w-3xl pb-16 md:pb-0">
        {/* Escondido, e não desmontado, na pré-visualização: o Salvar do cabeçalho continua valendo. */}
        <form
          id={FORM_ID}
          onSubmit={salvar}
          noValidate
          hidden={modo === "previa"}
          className="flex gap-3"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {erroGeral && <FormAlert>{erroGeral}</FormAlert>}

            <CardDoCanvas destaque>
              <div className="space-y-1">
                <input
                  aria-label="Título"
                  placeholder="Formulário sem título"
                  className="w-full border-b border-transparent bg-transparent pb-1 text-2xl font-bold tracking-tight transition-colors duration-200 ease-ui outline-none placeholder:text-dim hover:border-border focus:border-primary aria-invalid:border-destructive"
                  value={titulo}
                  aria-invalid={!!erro("titulo")}
                  onChange={(event) => setTitulo(event.target.value)}
                />
                <Erro>{erro("titulo")}</Erro>
              </div>
              <div className="space-y-1">
                <RichTextEditor
                  aria-label="Descrição"
                  placeholder="Descrição do formulário. Aparece abaixo do título; selecione o texto para formatar."
                  className="min-h-10 font-inter text-sm text-muted-foreground"
                  value={descricao}
                  onChange={setDescricao}
                />
                <Erro>{erro("descricao")}</Erro>
              </div>
            </CardDoCanvas>

            {/* Só as perguntas principais são arrastáveis; as condicionais seguem com subir e
                descer. O espaço entre os cards é padding do item, que o arrastar mede (gap não). */}
            <DragDropContext onDragEnd={soltar}>
              <Droppable droppableId="perguntas">
                {(lista) => (
                  <div ref={lista.innerRef} {...lista.droppableProps} className="-mb-3">
                    {campos.map((campo, i) => (
                      <Draggable key={campo.id} draggableId={campo.id} index={i}>
                        {(item, estado) => (
                          <div ref={item.innerRef} {...item.draggableProps} className="pb-3">
                            <CampoCard
                              campo={campo}
                              caminho={{ campo: i }}
                              numero={String(i + 1)}
                              campos={campos}
                              onChange={setCampos}
                              erro={erro}
                              erroResumo={erroDaPergunta(i)}
                              selecionado={aberta === campo.id}
                              onSelecionar={() => setAberta(campo.id)}
                              alca={item.dragHandleProps}
                              arrastando={estado.isDragging}
                            />
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {lista.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
            {campos.length === 0 && (
              <p className="rounded-2xl border border-dashed px-4 py-6 text-center font-inter text-sm text-muted-foreground">
                Nenhuma pergunta. Use o botão + para adicionar.
              </p>
            )}
          </div>

          <BarraDeInserir onAdicionar={adicionarPergunta} />
        </form>

        {modo === "previa" && (
          <div>
            <PreviaFormulario
              titulo={titulo}
              descricao={descricao}
              campos={campos}
              valores={valores}
              arquivos={arquivos}
              onValores={setValores}
              onArquivos={setArquivos}
            />
          </div>
        )}
      </div>
    </>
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
