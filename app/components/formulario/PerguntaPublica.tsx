import { Paperclip, Plus, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { SearchableSelect } from "~/components/patterns/SearchableSelect";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import {
  formatFileSize,
  MAX_ARQUIVOS_POR_CAMPO,
  TAMANHO_MAXIMO_ANEXO,
} from "~/lib/formulario/limites";
import { acceptDe, mensagemDeTipo, nomesDosTipos, tipoAceito } from "~/lib/formulario/tiposArquivo";
import { cn } from "~/lib/utils";
import type { Campo, SubCampo, TipoArquivo } from "~/types/formulario";
import type { Arquivos, Valores } from "./respostas";

type Props = {
  campo: Campo;
  numero?: number;
  valores: Valores;
  arquivos: Arquivos;
  erros: Record<string, string | undefined>;
  onValor: (id: string, valor: string | string[]) => void;
  onArquivos: (id: string, lista: File[]) => void;
};

function Escolha({
  tipo,
  name,
  checked,
  onChange,
  children,
}: {
  tipo: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm">
      <input
        type={tipo}
        name={name}
        className="size-4 accent-primary"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  );
}

function ListaDeTextos({
  id,
  label,
  itens,
  onChange,
}: {
  id: string;
  label: string;
  itens: string[];
  onChange: (itens: string[]) => void;
}) {
  const lista = itens.length ? itens : [""];
  return (
    <div className="space-y-2">
      {lista.map((item, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input
            id={i === 0 ? id : undefined}
            aria-label={i === 0 ? undefined : `${label}, item ${i + 1}`}
            placeholder="Digite aqui"
            value={item}
            onChange={(event) => onChange(lista.map((x, j) => (j === i ? event.target.value : x)))}
          />
          {lista.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Tirar o item ${i + 1}`}
              onClick={() => onChange(lista.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      ))}
      <Button type="button" variant="link" size="sm" onClick={() => onChange([...lista, ""])}>
        <Plus />
        Adicionar item
      </Button>
    </div>
  );
}

function Upload({
  id,
  multiplo,
  tipos,
  arquivos,
  onChange,
}: {
  id: string;
  multiplo: boolean;
  tipos: TipoArquivo[] | undefined;
  arquivos: File[];
  onChange: (lista: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  function escolher(escolhidos: File[]) {
    const grandes = escolhidos.filter((arquivo) => arquivo.size > TAMANHO_MAXIMO_ANEXO);
    // O accept do input só sugere: o seletor do sistema deixa trocar para "todos os arquivos".
    const foraDoTipo = escolhidos.filter((arquivo) => !tipoAceito(arquivo, tipos));
    let lista = multiplo ? [...arquivos] : [];
    for (const arquivo of escolhidos) {
      if (arquivo.size > TAMANHO_MAXIMO_ANEXO || !tipoAceito(arquivo, tipos)) continue;
      const repetido = lista.some(
        (x) =>
          x.name === arquivo.name &&
          x.size === arquivo.size &&
          x.lastModified === arquivo.lastModified,
      );
      if (!repetido) lista.push(arquivo);
    }
    const maximo = multiplo ? MAX_ARQUIVOS_POR_CAMPO : 1;
    const passou = lista.length > maximo;
    lista = lista.slice(0, maximo);
    setAviso(
      foraDoTipo.length && tipos?.length
        ? `${mensagemDeTipo(tipos)} Fora do tipo: ${foraDoTipo.map((f) => f.name).join(", ")}`
        : grandes.length
          ? `Acima de ${formatFileSize(TAMANHO_MAXIMO_ANEXO)}: ${grandes.map((g) => g.name).join(", ")}`
          : passou
            ? `Máximo de ${maximo} arquivos por pergunta.`
            : null,
    );
    onChange(lista);
    // Limpa o input: escolher o mesmo arquivo de novo depois de tirar dispara o change.
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-2">
      <input
        ref={input}
        id={id}
        type="file"
        multiple={multiplo}
        accept={acceptDe(tipos)}
        className="sr-only"
        onChange={(event) => escolher(Array.from(event.target.files ?? []))}
      />
      <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
        <Paperclip />
        {multiplo ? "Selecionar arquivos" : "Selecionar arquivo"}
      </Button>
      <p className="font-inter text-xs text-muted-foreground">
        {tipos?.length ? `Só ${nomesDosTipos(tipos)}, até` : "Qualquer formato, até"}{" "}
        <span className="font-mono">{formatFileSize(TAMANHO_MAXIMO_ANEXO)}</span> por arquivo.
      </p>
      {aviso && (
        <p role="alert" className="text-xs font-bold text-destructive">
          {aviso}
        </p>
      )}
      {arquivos.length > 0 && (
        <ul className="divide-y rounded-xl border">
          {arquivos.map((arquivo, i) => (
            <li
              key={`${arquivo.name}-${arquivo.size}-${arquivo.lastModified}`}
              className="flex items-center gap-3 px-3 py-2"
            >
              <span className="min-w-0 flex-1 truncate text-sm">{arquivo.name}</span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {formatFileSize(arquivo.size)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Tirar ${arquivo.name}`}
                onClick={() => onChange(arquivos.filter((_, j) => j !== i))}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PerguntaPublica(props: Props) {
  const { campo, numero, valores, arquivos, erros, onValor, onArquivos } = props;
  const condicional = numero === undefined;
  const valor = valores[campo.id];
  const lista = Array.isArray(valor) ? valor : valor ? [valor] : [];
  const erro = erros[campo.id];
  // Rótulo ligado ao controle: texto, lista e upload têm um campo só; opções usam fieldset.
  const grupo = campo.tipo === "checkbox";

  const rotulo = (
    <>
      {numero !== undefined && <span className="font-mono">{numero}. </span>}
      {campo.label}
      {campo.obrigatorio && (
        <span className="ml-1 text-destructive" aria-label="obrigatória">
          *
        </span>
      )}
    </>
  );
  const classeRotulo = cn("block font-bold", condicional ? "text-sm" : "text-base");

  const controle = (() => {
    switch (campo.tipo) {
      case "text":
        return (
          <Input
            id={campo.id}
            type={
              campo.formato === "email" ? "email" : campo.formato === "telefone" ? "tel" : "text"
            }
            inputMode={
              campo.formato === "telefone"
                ? "tel"
                : campo.formato === "numero"
                  ? "decimal"
                  : undefined
            }
            autoComplete={
              campo.formato === "email" ? "email" : campo.formato === "telefone" ? "tel" : undefined
            }
            placeholder={
              campo.formato === "telefone"
                ? "(00) 00000-0000"
                : campo.formato === "numero"
                  ? "0,00"
                  : "Sua resposta"
            }
            aria-invalid={!!erro}
            value={typeof valor === "string" ? valor : ""}
            onChange={(event) => onValor(campo.id, event.target.value)}
          />
        );
      case "select":
        return (
          <SearchableSelect
            id={campo.id}
            aria-invalid={!!erro}
            placeholder="Selecione uma opção"
            value={typeof valor === "string" ? valor : ""}
            onChange={(escolhida) => onValor(campo.id, escolhida)}
            options={(campo.opcoes ?? []).map((opcao) => ({
              value: opcao.valor,
              label: opcao.valor,
            }))}
            searchPlaceholder="Buscar opção..."
          />
        );
      case "checkbox":
        return (
          <div className="flex flex-col gap-3">
            {(campo.opcoes ?? []).map((opcao) =>
              campo.permiteMultiplas ? (
                <Escolha
                  key={opcao.valor}
                  tipo="checkbox"
                  name={campo.id}
                  checked={lista.includes(opcao.valor)}
                  onChange={(checked) =>
                    onValor(
                      campo.id,
                      checked ? [...lista, opcao.valor] : lista.filter((x) => x !== opcao.valor),
                    )
                  }
                >
                  {opcao.valor}
                </Escolha>
              ) : (
                <Escolha
                  key={opcao.valor}
                  tipo="radio"
                  name={campo.id}
                  checked={valor === opcao.valor}
                  onChange={() => onValor(campo.id, opcao.valor)}
                >
                  {opcao.valor}
                </Escolha>
              ),
            )}
          </div>
        );
      case "lista-textos":
        return (
          <ListaDeTextos
            id={campo.id}
            label={campo.label}
            itens={lista}
            onChange={(itens) => onValor(campo.id, itens)}
          />
        );
      case "arquivo":
        return (
          <Upload
            id={campo.id}
            multiplo={Boolean(campo.permiteMultiplosArquivos)}
            tipos={campo.tiposArquivo}
            arquivos={arquivos[campo.id] ?? []}
            onChange={(novos) => onArquivos(campo.id, novos)}
          />
        );
    }
  })();

  const corpo = (
    <>
      <div className="mt-2">{controle}</div>
      {erro && (
        <p role="alert" className="mt-1.5 text-xs font-bold text-destructive">
          {erro}
        </p>
      )}
      {(campo.tipo === "select" || campo.tipo === "checkbox") &&
        campo.opcoes?.map((opcao) =>
          lista.includes(opcao.valor) && opcao.subCampos?.length ? (
            <div key={opcao.valor} className="mt-3 border-l pl-4">
              {opcao.subCampos.map((sub: SubCampo) => (
                <PerguntaPublica key={sub.id} {...props} campo={sub} numero={undefined} />
              ))}
            </div>
          ) : null,
        )}
    </>
  );

  return grupo ? (
    <fieldset aria-invalid={!!erro} className={condicional ? "mt-5" : "mt-8 first:mt-0"}>
      <legend className={classeRotulo}>{rotulo}</legend>
      {corpo}
    </fieldset>
  ) : (
    <div className={condicional ? "mt-5" : "mt-8 first:mt-0"}>
      <label htmlFor={campo.id} className={classeRotulo}>
        {rotulo}
      </label>
      {corpo}
    </div>
  );
}
