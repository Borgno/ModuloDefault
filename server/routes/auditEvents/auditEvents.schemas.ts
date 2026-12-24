import { z } from "@hono/zod-openapi";
import { listSchema, PageQuerySchema, searchSchema } from "../../schemas/common";
import { AUDIT_TARGET_TYPES } from "../../services/audit/audit.model";
import { AUDIT_SEARCH_KEYS } from "../../services/audit/audit.service";

export const ListAuditEventsQuerySchema = PageQuerySchema.extend({
  targetType: z.enum(AUDIT_TARGET_TYPES).optional(),
  targetId: z.string().min(1).optional(),
  actorId: z.string().min(1).optional().openapi({ description: "Id do usuário que fez a ação" }),
  search: searchSchema(AUDIT_SEARCH_KEYS),
});

export const AuditEventSchema = z
  .object({
    id: z.uuid(),
    action: z.string().openapi({ example: "user.roleChanged" }),
    actor: z.object({ id: z.uuid(), fullName: z.string() }).nullable(),
    targetType: z.string(),
    targetId: z.string(),
    targetLabel: z.string().nullable().openapi({ description: "Nome do registro na hora da ação" }),
    data: z.record(z.string(), z.unknown()),
    createdAt: z.iso.datetime(),
  })
  .openapi("AuditEvent");

export const AuditEventListSchema = listSchema(AuditEventSchema).openapi("AuditEventList");
