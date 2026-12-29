import type { SearchFilter, SearchPeriod } from "../../lib/search";

// Contrato entre o audit.service (regra) e o audit.store (acesso a dados, de cada projeto).

// O que cada domínio registra. Domínio novo entra com uma linha aqui e com os rótulos dele em
// app/config/audit.ts; módulo que o projeto não usa sai dos dois.
export const AUDIT_ACTIONS = {
  user: [
    "created",
    "updated",
    "emailChanged",
    "roleChanged",
    "deactivated",
    "activated",
    "passwordReset",
    "passwordChanged",
  ],
  formulario: ["created", "updated", "deleted"],
} as const;

export type AuditTargetType = keyof typeof AUDIT_ACTIONS;

// "user.created", "formulario.deleted"...
export type AuditAction = {
  [T in AuditTargetType]: `${T}.${(typeof AUDIT_ACTIONS)[T][number]}`;
}[AuditTargetType];

export const AUDIT_TARGET_TYPES = Object.keys(AUDIT_ACTIONS) as [
  AuditTargetType,
  ...AuditTargetType[],
];

export type AuditEventRecord = {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  // Nome do registro na hora da ação: continua legível depois de renomeado ou apagado. Null só em
  // linha gravada antes de o campo existir.
  targetLabel: string | null;
  // O que mudou. A tela entende `{ campo: { from, to } }` (changedFields), `{ campo: true }` (mudou, sem
  // guardar o conteúdo), `{ from, to }` (o campo é o da ação) e valor solto (dado do registro).
  data: Record<string, unknown>;
  createdAt: Date;
};

export type NewAuditEvent = Omit<AuditEventRecord, "id" | "createdAt">;

// A busca já interpretada pelo service (parseSearch).
export type AuditListQuery = {
  // Texto livre: casa com o nome do registro ou com quem fez, que o service já resolveu em ids.
  text: string | null;
  textActorIds: string[];
  filters: SearchFilter[];
  period: SearchPeriod;
  targetType?: string;
  targetId?: string;
  actorId?: string;
  page: number;
  pageSize: number;
};

export type AuditStore = {
  insert(event: NewAuditEvent): Promise<AuditEventRecord>;
  // Mais recentes primeiro.
  list(query: AuditListQuery): Promise<{ data: AuditEventRecord[]; total: number }>;
};
