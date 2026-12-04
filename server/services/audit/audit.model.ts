// Contrato entre o audit.service (regra) e o audit.store (acesso a dados, de cada projeto).

export type AuditAction =
  // @modulo:formularios
  | "formulario.created"
  | "formulario.updated"
  | "formulario.deleted"
  // @modulo:fim
  | "user.created"
  | "user.updated"
  | "user.roleChanged"
  | "user.deactivated"
  | "user.activated"
  | "user.passwordReset"
  | "user.passwordChanged";

export type AuditEventRecord = {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  data: Record<string, unknown>;
  createdAt: Date;
};

export type NewAuditEvent = Omit<AuditEventRecord, "id" | "createdAt">;

export type AuditStore = {
  insert(event: NewAuditEvent): Promise<AuditEventRecord>;
  // Mais recentes primeiro.
  list(query: {
    targetType?: string;
    targetId?: string;
    page: number;
    pageSize: number;
  }): Promise<{ data: AuditEventRecord[]; total: number }>;
};
