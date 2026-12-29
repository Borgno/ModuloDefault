import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { FormAlert, FormField } from "~/components/patterns/FormField";
import { FormDialog } from "~/components/patterns/FormDialog";
import { ApiError } from "~/lib/api";
import { applyApiErrors } from "~/lib/forms";
import type { User } from "~/types/user";
import { useResetPassword } from "../_hooks/users.queries";
import { canGeneratePassword, generatePassword } from "./generatePassword";
import { MustChangePasswordField, PasswordField } from "./PasswordField";
import { resetPasswordSchema } from "./userForm";

type Values = z.infer<typeof resetPasswordSchema>;

// O admin digita ou gera a senha nova. O reset derruba as sessões abertas da pessoa.
export function ResetPasswordDialog({
  user,
  open,
  onOpenChange,
}: {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const mutation = useResetPassword(user.id);
  const form = useForm<Values>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", mustChangePassword: false },
  });
  const { errors } = form.formState;

  function handleOpenChange(next: boolean) {
    if (!next) {
      form.reset();
      mutation.reset();
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit((values) =>
    mutation.mutate(values, {
      onSuccess: (updated) => {
        toast.success("Senha resetada", {
          description: updated.mustChangePassword
            ? `${updated.fullName} troca a senha no próximo acesso.`
            : `Entregue a senha a ${updated.fullName} por um canal seguro.`,
        });
        handleOpenChange(false);
      },
      onError: (error) => applyApiErrors(error, form.setError, ["password"]),
    }),
  );

  const generalError =
    mutation.error instanceof ApiError && !mutation.error.problem.errors
      ? mutation.error.message
      : null;

  return (
    <FormDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Resetar senha"
      description={`${user.fullName} sai de todas as sessões abertas e passa a entrar com a senha nova.`}
      submitLabel="Resetar senha"
      isPending={mutation.isPending}
      onSubmit={onSubmit}
    >
      <FormField
        id="reset-password"
        label="Senha nova"
        error={errors.password?.message}
        hint="Ao menos 8 caracteres. Gerar usa o padrão Nome.sobrenome@1234."
      >
        {(props) => (
          <PasswordField
            {...props}
            autoComplete="off"
            {...form.register("password")}
            canGenerate={canGeneratePassword(user.fullName)}
            onGenerate={() => {
              const password = generatePassword(user.fullName);
              if (password) form.setValue("password", password, { shouldValidate: true });
            }}
            getValue={() => form.getValues("password")}
          />
        )}
      </FormField>

      <Controller
        control={form.control}
        name="mustChangePassword"
        render={({ field }) => (
          <MustChangePasswordField
            id="reset-mustChangePassword"
            label="Exigir troca no próximo acesso"
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />

      {generalError && <FormAlert>{generalError}</FormAlert>}
    </FormDialog>
  );
}
