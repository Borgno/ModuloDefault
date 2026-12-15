import { z } from "@hono/zod-openapi";
import {
  listSchema,
  PageQuerySchema,
  QueryBooleanSchema,
  searchSchema,
  sortSchema,
} from "../../schemas/common";

export const RoleSchema = z.enum(["admin", "user"]).openapi("Role");

export const UserSchema = z
  .object({
    id: z.uuid(),
    email: z.email(),
    fullName: z.string(),
    role: RoleSchema,
    active: z.boolean(),
    mustChangePassword: z.boolean(),
    lastLoginAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .openapi("User");

// Normaliza (trim e minúsculas) antes de validar o formato: o Zod checa o formato do z.email() antes
// das transformações da mesma cadeia, então "  Ana@X.com " seria recusado sem o pipe.
export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Informe um e-mail válido."));

// O bcrypt ignora o que passa de 72 bytes: o limite é em bytes para acento não estourar.
export const PasswordSchema = z
  .string()
  .min(8, "Use ao menos 8 caracteres.")
  .max(72, "Use no máximo 72 caracteres.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use no máximo 72 caracteres.");

export const UserIdParamSchema = z.object({
  id: z.uuid().openapi({ param: { name: "id", in: "path" } }),
});

export const ListUsersQuerySchema = PageQuerySchema.extend({
  search: searchSchema(["nome", "email", "cargo", "status"]),
  role: RoleSchema.optional(),
  active: QueryBooleanSchema.optional().openapi({ type: "string", enum: ["true", "false"] }),
  sort: sortSchema(["fullName", "email", "createdAt", "lastLoginAt"], "fullName"),
});

export const UserListSchema = listSchema(UserSchema).openapi("UserList");

// Sem o campo, a senha definida pelo admin é definitiva.
const MustChangePasswordSchema = z
  .boolean()
  .default(false)
  .openapi({ description: "Obriga a troca da senha no próximo login." });

const FullNameSchema = z
  .string()
  .trim()
  .min(1, "Informe o nome.")
  .max(120, "Use no máximo 120 caracteres.");

export const CreateUserSchema = z
  .object({
    email: EmailSchema,
    fullName: FullNameSchema,
    role: RoleSchema,
    password: PasswordSchema.openapi({ description: "Senha inicial." }),
    mustChangePassword: MustChangePasswordSchema,
  })
  .openapi("CreateUser");

export const UpdateUserSchema = z
  .object({
    email: EmailSchema.optional(),
    fullName: FullNameSchema.optional(),
    role: RoleSchema.optional(),
    active: z.boolean().optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, { message: "Informe ao menos um campo." })
  .openapi("UpdateUser");

export const PasswordResetSchema = z
  .object({
    password: PasswordSchema.openapi({ description: "Senha nova." }),
    mustChangePassword: MustChangePasswordSchema,
  })
  .openapi("PasswordReset");
