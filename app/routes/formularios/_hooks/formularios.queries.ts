import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "~/lib/api";
import type { Page } from "~/types/api";
import type { Formulario, SaveFormularioInput } from "~/types/formulario";

export const PAGE_SIZE = 20;

// Parâmetros da lista, lidos da URL. Loader e tela usam a mesma função, então a chave do cache bate.
export type FormulariosParams = { search?: string; sort: string; page: number };

export function formulariosParamsFrom(searchParams: URLSearchParams): FormulariosParams {
  return {
    search: searchParams.get("search") || undefined,
    sort: searchParams.get("sort") || "-criadoEm",
    page: Math.max(1, Number(searchParams.get("page")) || 1),
  };
}

function toQueryString(params: FormulariosParams) {
  const query = new URLSearchParams({
    sort: params.sort,
    page: String(params.page),
    pageSize: String(PAGE_SIZE),
  });
  if (params.search) query.set("search", params.search);
  return query.toString();
}

export const formulariosQuery = (params: FormulariosParams) =>
  queryOptions({
    queryKey: ["formularios", "list", params],
    queryFn: ({ signal }) =>
      api.get<Page<Formulario>>(`/formularios?${toQueryString(params)}`, { signal }),
    placeholderData: keepPreviousData,
  });

export const formularioQuery = (id: string) =>
  queryOptions({
    queryKey: ["formularios", "detail", id],
    queryFn: ({ signal }) => api.get<Formulario>(`/formularios/${id}`, { signal }),
  });

// Cria quando não há id, substitui quando há.
export function useSaveFormulario(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveFormularioInput) =>
      id === undefined
        ? api.post<Formulario>("/formularios", input)
        : api.put<Formulario>(`/formularios/${id}`, input),
    onSuccess: (formulario) => {
      queryClient.setQueryData(formularioQuery(formulario.id).queryKey, formulario);
      void queryClient.invalidateQueries({ queryKey: ["formularios", "list"] });
    },
  });
}

export function useDeleteFormulario() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/formularios/${id}`),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: formularioQuery(id).queryKey });
      void queryClient.invalidateQueries({ queryKey: ["formularios", "list"] });
    },
  });
}
