import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Loader2, Lock } from "lucide-react";
import { redirect, useNavigate } from "react-router";
import { AuthAlert, AuthCard, AuthField, authInputClass } from "~/components/layout/AuthCard";
import { Button } from "~/components/ui/button";
import { PasswordInput } from "~/components/patterns/PasswordInput";
import { APP_NAME } from "~/config/app";
import { api, ApiError } from "~/lib/api";
import { meQuery, requireSessionUser } from "~/lib/auth";
import { cn } from "~/lib/utils";
import type { Route } from "./+types/change-password";

export const meta: Route.MetaFunction = () => [{ title: `Trocar senha | ${APP_NAME}` }];

// Tela da troca obrigatória (conta criada ou resetada com troca exigida). A troca voluntária fica no
// perfil. As senhas abrem visíveis, por isso a nova não pede confirmação.
export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const user = await requireSessionUser(request);
  if (!user.mustChangePassword) throw redirect("/");
  return null;
}

export default function ChangePassword() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      api.put("/me/password", input),
    onSuccess: async () => {
      // Busca o /me de novo antes de navegar. invalidateQueries não serve aqui: nenhuma tela observa
      // o /me nesta rota, então ele só marcaria como velho, e o guard leria do cache o usuário ainda
      // com a troca pendente, mandando de volta para cá.
      await queryClient.fetchQuery({ ...meQuery, staleTime: 0 });
      navigate("/", { replace: true });
    },
  });

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    mutation.mutate({
      currentPassword: String(form.get("currentPassword")),
      newPassword: String(form.get("newPassword")),
    });
  }

  const error = mutation.error instanceof ApiError ? mutation.error : null;

  return (
    <AuthCard subtitle="Escolha uma nova senha para continuar.">
      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <AuthField
          id="currentPassword"
          label="Senha atual"
          icon={Lock}
          error={error?.fieldError("currentPassword")}
        >
          <PasswordInput
            id="currentPassword"
            name="currentPassword"
            autoComplete="current-password"
            defaultVisible
            aria-invalid={!!error?.fieldError("currentPassword")}
            className={cn(authInputClass, "pr-14")}
          />
        </AuthField>

        <AuthField
          id="newPassword"
          label="Nova senha"
          icon={KeyRound}
          error={error?.fieldError("newPassword")}
        >
          <PasswordInput
            id="newPassword"
            name="newPassword"
            autoComplete="new-password"
            defaultVisible
            aria-invalid={!!error?.fieldError("newPassword")}
            className={cn(authInputClass, "pr-14")}
          />
        </AuthField>

        {error && !error.problem.errors && <AuthAlert>{error.message}</AuthAlert>}

        <Button
          type="submit"
          variant="solid"
          disabled={mutation.isPending}
          className="h-14 w-full rounded-3xl text-sm tracking-widest uppercase"
        >
          {mutation.isPending ? (
            <Loader2 className="animate-spin" size={20} strokeWidth={3} />
          ) : (
            "Salvar nova senha"
          )}
        </Button>
      </form>
    </AuthCard>
  );
}
