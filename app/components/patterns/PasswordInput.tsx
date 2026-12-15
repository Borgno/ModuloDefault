import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { Input } from "~/components/ui/input";
import { cn } from "~/lib/utils";

// Campo de senha com botão para mostrar e ocultar o que foi digitado. `defaultVisible` abre mostrando.
export function PasswordInput({
  className,
  defaultVisible = false,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "type"> & { defaultVisible?: boolean }) {
  const [visible, setVisible] = useState(defaultVisible);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className={cn("pr-12", className)} />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visible}
        className="absolute top-1/2 right-3 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-dim transition-colors duration-200 ease-ui hover:text-foreground focus-visible:text-primary"
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
