import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { ErrorState } from "~/components/patterns/EmptyState";
import { Skeleton } from "~/components/ui/skeleton";
import { APP_NAME } from "~/config/app";
import { queryClient } from "~/lib/queryClient";
import type { Route } from "./+types/editor";
import { EditorFormulario } from "./_components/EditorFormulario";
import { formularioQuery } from "./_hooks/formularios.queries";

export const meta: Route.MetaFunction = ({ params }) => [
  { title: `${params.id ? "Editar formulário" : "Novo formulário"} | ${APP_NAME}` },
];

// /formularios/novo cria; /formularios/:id edita. A busca começa junto com a navegação.
export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  if (params.id) void queryClient.prefetchQuery(formularioQuery(params.id));
  return null;
}

export default function EditorPage({ params }: Route.ComponentProps) {
  const navigate = useNavigate();
  const id = params.id;
  const query = useQuery({ ...formularioQuery(id ?? ""), enabled: id !== undefined });
  const voltar = () => void navigate("/formularios");

  if (id === undefined) return <EditorFormulario key="novo" onSalvo={voltar} />;
  if (query.isLoading) return <Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />;
  // Não abre o editor vazio: salvar ali apagaria as perguntas do formulário.
  if (query.error || !query.data) {
    return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  }
  // key: trocar de formulário remonta o editor com os dados certos.
  return <EditorFormulario key={id} formulario={query.data} onSalvo={voltar} />;
}
