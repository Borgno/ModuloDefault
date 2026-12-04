import { userNames } from "../users/users.service";
import type { AuditAction, AuditEventRecord } from "./audit.model";
import { auditStore } from "./audit.store";

export type { AuditAction };

type AuditInput = {
  actorId: string | null;
  action: AuditAction;
  targetType:
    // @modulo:formularios
    | "formulario"
    // @modulo:fim
    | "user";
  targetId: string;
  data?: Record<string, unknown>;
};

export function recordAudit(input: AuditInput): Promise<AuditEventRecord> {
  return auditStore.insert({ data: {}, ...input });
}

export type PublicAuditEvent = {
  id: string;
  action: string;
  actor: { id: string; fullName: string } | null;
  targetType: string;
  targetId: string;
  data: Record<string, unknown>;
  createdAt: string;
};

// Mais recentes primeiro.
export async function listAuditEvents(query: {
  targetType?: string;
  targetId?: string;
  page: number;
  pageSize: number;
}) {
  const { data, total } = await auditStore.list(query);
  const names = await userNames(data.flatMap((event) => (event.actorId ? [event.actorId] : [])));
  return {
    data: data.map((event): PublicAuditEvent => {
      const actorName = event.actorId ? names.get(event.actorId) : undefined;
      return {
        id: event.id,
        action: event.action,
        actor: event.actorId && actorName ? { id: event.actorId, fullName: actorName } : null,
        targetType: event.targetType,
        targetId: event.targetId,
        data: event.data,
        createdAt: event.createdAt.toISOString(),
      };
    }),
    meta: { page: query.page, pageSize: query.pageSize, total },
  };
}
