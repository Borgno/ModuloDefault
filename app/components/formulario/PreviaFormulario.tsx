import { Button } from "~/components/ui/button";
import type { Campo } from "~/types/formulario";
import { PerguntaPublica } from "./PerguntaPublica";
import type { Arquivos, Valores } from "./respostas";
import { RichTextView } from "./RichTextView";

type PreviaProps = {
  titulo: string;
  descricao: string;
  campos: Campo[];
  valores: Valores;
  arquivos: Arquivos;
  onValores: (atualizar: (atual: Valores) => Valores) => void;
  onArquivos: (atualizar: (atual: Arquivos) => Arquivos) => void;
};

// O formulário como quem responde vê, com o que está no editor e ainda não foi salvo.
// Dá para responder e ver as condicionais abrindo; nada é enviado.
export function PreviaFormulario({
  titulo,
  descricao,
  campos,
  valores,
  arquivos,
  onValores,
  onArquivos,
}: PreviaProps) {
  return (
    <div className="w-full">
      <div className="rounded-2xl border bg-card p-5 shadow-card sm:p-6">
        <header className="mb-8">
          <p className="text-2xl font-bold tracking-tight">{titulo || "Formulário sem título"}</p>
          {descricao && (
            <RichTextView
              value={descricao}
              className="mt-2 font-inter text-sm text-muted-foreground"
            />
          )}
        </header>

        {campos.map((campo, i) => (
          <PerguntaPublica
            key={campo.id}
            campo={campo}
            numero={i + 1}
            valores={valores}
            arquivos={arquivos}
            erros={{}}
            onValor={(id, valor) => onValores((atual) => ({ ...atual, [id]: valor }))}
            onArquivos={(id, lista) => onArquivos((atual) => ({ ...atual, [id]: lista }))}
          />
        ))}

        <div className="mt-10 flex items-center justify-between gap-4 border-t pt-8">
          <p className="font-inter text-xs text-muted-foreground">
            Pré-visualização: nada é enviado.
          </p>
          <Button type="button" variant="solid" disabled>
            Enviar resposta
          </Button>
        </div>
      </div>
    </div>
  );
}
