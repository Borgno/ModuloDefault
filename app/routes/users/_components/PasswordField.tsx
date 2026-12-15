import { Check, Copy, Wand2 } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";

type PasswordFieldProps = Omit<React.ComponentProps<typeof Input>, "type"> & {
  // Preenche o campo no padrão da empresa. Sem nome para gerar, o botão fica desabilitado.
  onGenerate: () => void;
  canGenerate: boolean;
  getValue: () => string;
};

// Senha definida pelo admin: fica sempre à vista, em texto, para ser conferida e entregue à pessoa. Sem
// type="password", o navegador também não oferece salvar a senha de outra pessoa na conta do admin.
export function PasswordField({ onGenerate, canGenerate, getValue, ...props }: PasswordFieldProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const value = getValue();
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
  }

  return (
    <div className="flex gap-2">
      <div className="min-w-0 flex-1">
        <Input
          {...props}
          type="text"
          spellCheck={false}
          className="font-mono"
          onChange={(event) => {
            setCopied(false);
            return props.onChange?.(event);
          }}
        />
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setCopied(false);
          onGenerate();
        }}
        disabled={!canGenerate}
      >
        <Wand2 />
        {/* No celular o botão fica só com o ícone, para a senha caber inteira no campo. */}
        <span className="sr-only sm:not-sr-only">Gerar</span>
      </Button>
      <Button type="button" variant="outline" size="icon" onClick={copy} aria-label="Copiar senha">
        {copied ? <Check /> : <Copy />}
      </Button>
    </div>
  );
}

export function MustChangePasswordField({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <Label htmlFor={id} className="text-xs font-bold">
        {label}
      </Label>
    </div>
  );
}
