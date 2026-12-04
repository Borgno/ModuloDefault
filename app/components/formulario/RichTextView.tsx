import { useMemo, type ReactNode } from "react";
import { ehHtml } from "~/lib/formulario/richText";
import "./richText.css";
import { cn } from "~/lib/utils";

// Mostra o HTML gravado pelo RichTextEditor sem montar o editor. O HTML vem de quem monta o
// formulário e é lido pelo público: a conversão é por lista de permissão, nunca
// dangerouslySetInnerHTML. Tag fora da lista some e deixa só o texto dentro dela.

// Só protocolos de navegação: barra javascript: e afins.
const HREF_SEGURO = /^(https?:|mailto:)/i;

function filhos(pai: Node): ReactNode[] {
  return Array.from(pai.childNodes).map((no, i) => renderizar(no, i));
}

function renderizar(no: Node, key: number): ReactNode {
  if (no.nodeType === Node.TEXT_NODE) return no.textContent;
  if (no.nodeType !== Node.ELEMENT_NODE) return null;
  const elemento = no as HTMLElement;
  const conteudo = filhos(elemento);

  switch (elemento.tagName) {
    case "BR":
      return <br key={key} />;
    case "P":
      return <p key={key}>{conteudo}</p>;
    case "STRONG":
    case "B":
      return <strong key={key}>{conteudo}</strong>;
    case "EM":
    case "I":
      return <em key={key}>{conteudo}</em>;
    case "S":
      return <s key={key}>{conteudo}</s>;
    case "U":
      return <u key={key}>{conteudo}</u>;
    case "A": {
      const href = elemento.getAttribute("href") ?? "";
      if (!HREF_SEGURO.test(href)) return <span key={key}>{conteudo}</span>;
      return (
        <a key={key} href={href} target="_blank" rel="noreferrer noopener">
          {conteudo}
        </a>
      );
    }
    default:
      return <span key={key}>{conteudo}</span>;
  }
}

export function RichTextView({ value, className }: { value: string; className?: string }) {
  const conteudo = useMemo(() => {
    if (!ehHtml(value)) return null;
    return filhos(new DOMParser().parseFromString(value, "text/html").body);
  }, [value]);

  // Descrição antiga, em texto puro: as quebras de linha continuam valendo.
  if (!conteudo) return <p className={cn("whitespace-pre-line", className)}>{value}</p>;
  return <div className={cn("tiptap", className)}>{conteudo}</div>;
}
