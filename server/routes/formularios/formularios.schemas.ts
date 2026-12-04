import { z } from "@hono/zod-openapi";
import { listSchema, PageQuerySchema, searchSchema, sortSchema } from "../../schemas/common";
import { FORMATOS_TEXTO, TIPOS_ARQUIVO } from "../../services/formularios/formatos";
import { FORMULARIO_SEARCH_KEYS } from "../../services/formularios/formularios.service";

export const TipoCampoSchema = z
  .enum(["text", "checkbox", "select", "lista-textos", "arquivo"])
  .openapi("TipoCampo");

const LabelSchema = z.string().trim().min(1, "Escreva a pergunta.").max(500);
const ValorOpcaoSchema = z.string().trim().min(1, "Escreva a opção.").max(500);
// Chave da resposta: muda o id e a resposta antiga perde a pergunta.
const CampoIdSchema = z.string().trim().min(1).max(100);

const campoBase = {
  id: CampoIdSchema,
  label: LabelSchema,
  tipo: TipoCampoSchema,
  obrigatorio: z.boolean(),
  // Só para checkbox.
  permiteMultiplas: z.boolean().optional(),
  // Só para arquivo.
  permiteMultiplosArquivos: z.boolean().optional(),
  // Só para arquivo: os tipos aceitos. Sem a lista, vale qualquer arquivo.
  tiposArquivo: z.array(z.enum(TIPOS_ARQUIVO)).max(TIPOS_ARQUIVO.length).optional(),
  // Só para texto: o formato conferido no envio. Sem ele, texto livre.
  formato: z.enum(FORMATOS_TEXTO).optional(),
};

// Pergunta condicional, dentro de uma opção. Um nível só: a pergunta condicional não abre outra.
export const SubCampoSchema = z
  .object({
    ...campoBase,
    opcoes: z.array(z.object({ valor: ValorOpcaoSchema })).optional(),
  })
  .openapi("SubCampo");

export const CampoSchema = z
  .object({
    ...campoBase,
    // Só para checkbox e select. Cada opção pode abrir perguntas condicionais.
    opcoes: z
      .array(z.object({ valor: ValorOpcaoSchema, subCampos: z.array(SubCampoSchema).optional() }))
      .optional(),
  })
  .openapi("Campo");

export type Campo = z.infer<typeof CampoSchema>;

export const FormularioSchema = z
  .object({
    id: z.uuid(),
    titulo: z.string(),
    descricao: z.string().nullable().openapi({ description: "HTML do editor de texto" }),
    campos: z.array(CampoSchema),
    criadoEm: z.iso.datetime(),
    atualizadoEm: z.iso.datetime(),
  })
  .openapi("Formulario");

export const FormularioIdParamSchema = z.object({
  id: z.uuid().openapi({ param: { name: "id", in: "path" } }),
});

export const ListFormulariosQuerySchema = PageQuerySchema.extend({
  search: searchSchema(FORMULARIO_SEARCH_KEYS),
  sort: sortSchema(["titulo", "criadoEm", "atualizadoEm"], "-criadoEm"),
});

export const FormularioListSchema = listSchema(FormularioSchema).openapi("FormularioList");

export const SaveFormularioSchema = z
  .object({
    titulo: z.string().trim().min(1, "Informe o título.").max(200),
    descricao: z
      .string()
      .trim()
      // HTML do editor: as marcações contam no tamanho.
      .max(5000)
      .nullable()
      .optional()
      .transform((value) => value || null),
    campos: z.array(CampoSchema).max(200),
  })
  .openapi("SaveFormulario");
