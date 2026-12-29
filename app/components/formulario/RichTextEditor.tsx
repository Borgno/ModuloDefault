import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, Link, RemoveFormatting, Underline } from "lucide-react";
import { useEffect, useReducer, useState } from "react";
import { normalizarHtml, textoParaHtml } from "~/lib/formulario/richText";
import "./richText.css";
import { cn } from "~/lib/utils";

type RichTextEditorProps = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
};

// Texto com negrito, itálico, sublinhado e link. A barra aparece em cima do campo enquanto ele está
// em foco, como no construtor do IntraNet. Sem cor de texto: o design system só tem um acento.
export function RichTextEditor({
  value,
  onChange,
  placeholder,
  className,
  "aria-label": ariaLabel,
}: RichTextEditorProps) {
  const [, redesenhar] = useReducer((x: number) => x + 1, 0);
  const [focado, setFocado] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
        code: false,
        link: { openOnClick: false },
      }),
      Placeholder.configure({ placeholder: placeholder ?? "" }),
    ],
    content: textoParaHtml(value),
    onUpdate: ({ editor }) => onChange(normalizarHtml(editor.getHTML())),
    editorProps: {
      attributes: {
        class: cn("tiptap outline-none", className),
        role: "textbox",
        "aria-multiline": "true",
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
      },
    },
  });

  // Marca na barra o que está ativo onde o cursor está.
  useEffect(() => {
    if (!editor) return;
    editor.on("transaction", redesenhar);
    return () => {
      editor.off("transaction", redesenhar);
    };
  }, [editor]);

  // Só o editor em foco monta a barra: dois editores na tela não mostram duas barras.
  useEffect(() => {
    if (!editor) return;
    const onFocus = () => setFocado(true);
    const onBlur = () => setFocado(false);
    editor.on("focus", onFocus);
    editor.on("blur", onBlur);
    return () => {
      editor.off("focus", onFocus);
      editor.off("blur", onBlur);
    };
  }, [editor]);

  if (!editor) return null;

  function editarLink() {
    if (!editor) return;
    const anterior = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Endereço do link", anterior ?? "https://");
    if (url === null) return;
    const cadeia = editor.chain().focus().extendMarkRange("link");
    if (url === "") cadeia.unsetLink().run();
    else cadeia.setLink({ href: url }).run();
  }

  const botoes = [
    {
      label: "Negrito",
      icon: Bold,
      ativo: editor.isActive("bold"),
      onClick: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "Itálico",
      icon: Italic,
      ativo: editor.isActive("italic"),
      onClick: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "Sublinhado",
      icon: Underline,
      ativo: editor.isActive("underline"),
      onClick: () => editor.chain().focus().toggleUnderline().run(),
    },
    { label: "Link", icon: Link, ativo: editor.isActive("link"), onClick: editarLink },
    {
      label: "Limpar formatação",
      icon: RemoveFormatting,
      ativo: false,
      onClick: () => editor.chain().focus().unsetAllMarks().run(),
    },
  ];

  return (
    <>
      {focado && (
        <BubbleMenu
          editor={editor}
          appendTo={() => document.body}
          options={{ strategy: "fixed", placement: "top-start" }}
          updateDelay={0}
          shouldShow={({ editor }) => editor.isFocused}
          className="z-50 flex items-center gap-0.5 rounded-lg border bg-popover p-1 shadow-card-elevated"
        >
          {botoes.map(({ label, icon: Icone, ativo, onClick }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              aria-pressed={ativo}
              title={label}
              // Sem isso o clique tira o foco do editor e a seleção se perde.
              onMouseDown={(event) => event.preventDefault()}
              onClick={onClick}
              className={cn(
                "flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors duration-200 ease-ui hover:bg-accent hover:text-foreground",
                ativo && "bg-accent text-primary",
              )}
            >
              <Icone className="size-4" />
            </button>
          ))}
        </BubbleMenu>
      )}
      <EditorContent editor={editor} />
    </>
  );
}
