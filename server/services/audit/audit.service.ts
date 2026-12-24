import { parseSearch } from "../../lib/search";
import { searchUserIds, userNames } from "../users/users.service";
import type { AuditAction, AuditEventRecord, AuditTargetType } from "./audit.model";
import { auditStore } from "./audit.store";

export type { AuditAction };

type AuditInput = {
  actorId: string | null;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  // Nome do registro, para a trilha dizer do que se trata sem consultar o domínio.
  targetLabel: string;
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
  targetLabel: string | null;
  data: Record<string, unknown>;
  createdAt: string;
};

// Chaves de `campo:valor` da busca da auditoria. `de:` e `ate:` (data da ação) valem em toda lista.
export const AUDIT_SEARCH_KEYS = ["registro"] as const;

// Mais recentes primeiro.
export async function listAuditEvents(query: {
  targetType?: string;
  targetId?: string;
  actorId?: string;
  search?: string;
  page: number;
  pageSize: number;
}) {
  const { search, ...rest } = query;
  const parsed = parseSearch(search, AUDIT_SEARCH_KEYS);
  const { data, total } = await auditStore.list({
    ...rest,
    ...parsed,
    textActorIds: parsed.text ? await searchUserIds(parsed.text) : [],
  });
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
        targetLabel: event.targetLabel,
        data: event.data,
        createdAt: event.createdAt.toISOString(),
      };
    }),
    meta: { page: query.page, pageSize: query.pageSize, total },
  };
}
