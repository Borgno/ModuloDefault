import { AUDIT_TARGETS } from "~/config/audit";
import type { AuditEvent } from "~/types/api";
import { formatDateTime } from "./format";

// Leitura do audit para as telas: rótulos e o que mudou. Não conhece domínio; o que é de cada um vem de
// app/config/audit.ts.

export function auditAction(event: AuditEvent) {
  const config = AUDIT_TARGETS[event.targetType]?.actions[event.action];
  return { label: config?.label ?? event.action, tone: config?.tone ?? ("outline" as const) };
}

export const auditTargetLabel = (targetType: string) =>
  AUDIT_TARGETS[targetType]?.label ?? targetType;

function show(value: unknown, names?: Record<string, string>): string {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return names?.[String(value)] ?? (value ? "Sim" : "Não");
  if (typeof value === "object") return JSON.stringify(value);
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) return formatDateTime(text);
  return names?.[text] ?? text;
}

const isChange = (value: unknown): value is { from: unknown; to: unknown } =>
  typeof value === "object" && value !== null && "from" in value && "to" in value;

// `to` null: o campo mudou, mas o conteúdo não foi guardado.
export type AuditChange = { field: string; label: string; from: string; to: string | null };
export type AuditDetail = { field: string; label: string; value: string };

// Separa o `data` do evento no que mudou (de/para) e nos dados do registro. Os formatos estão no
// audit.model do servidor.
export function auditDetails(event: AuditEvent) {
  const config = AUDIT_TARGETS[event.targetType];
  const label = (field: string) => config?.fields?.[field] ?? field;
  const change = (field: string, { from, to }: { from: unknown; to: unknown }): AuditChange => ({
    field,
    label: label(field),
    from: show(from, config?.values?.[field]),
    to: show(to, config?.values?.[field]),
  });

  if (isChange(event.data)) {
    const field = config?.actions[event.action]?.field ?? "valor";
    return { changes: [change(field, event.data)], details: [] as AuditDetail[] };
  }

  const changes: AuditChange[] = [];
  const details: AuditDetail[] = [];
  for (const [field, value] of Object.entries(event.data)) {
    if (isChange(value)) changes.push(change(field, value));
    // Booleano com texto em `values` é dado do registro, não a marca de "mudou".
    else if (value === true && !config?.values?.[field])
      changes.push({ field, label: label(field), from: "", to: null });
    else details.push({ field, label: label(field), value: show(value, config?.values?.[field]) });
  }
  return { changes, details };
}
