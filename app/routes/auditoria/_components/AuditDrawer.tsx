import { DrawerSection, EntityDrawer } from "~/components/patterns/EntityDrawer";
import { auditAction, auditDetails, auditTargetLabel } from "~/lib/audit";
import { formatDateTime } from "~/lib/format";
import type { AuditEvent } from "~/types/api";

function Term({ children }: { children: React.ReactNode }) {
  return (
    <dt className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
      {children}
    </dt>
  );
}

export function AuditDrawer({ event, onClose }: { event: AuditEvent | null; onClose: () => void }) {
  const { changes, details } = event ? auditDetails(event) : { changes: [], details: [] };

  return (
    <EntityDrawer
      open={event !== null}
      onOpenChange={(open) => !open && onClose()}
      title={event?.targetLabel ?? "Registro"}
      description={
        event && `${formatDateTime(event.createdAt)} · ${event.actor?.fullName ?? "Sistema"}`
      }
    >
      {event && (
        <>
          <DrawerSection title="Ação">
            <p className="text-sm font-bold">{auditAction(event).label}</p>
            <p className="font-inter text-xs text-muted-foreground">
              {auditTargetLabel(event.targetType)}
            </p>
          </DrawerSection>
          {changes.length > 0 && (
            <DrawerSection title="O que mudou">
              <dl className="space-y-3">
                {changes.map((change) => (
                  <div key={change.field}>
                    <Term>{change.label}</Term>
                    {change.to === null ? (
                      <dd className="mt-0.5 text-sm text-muted-foreground">
                        Alterado. O conteúdo não fica no histórico.
                      </dd>
                    ) : (
                      <dd className="mt-0.5 font-mono text-sm break-words">
                        <del className="text-muted-foreground">{change.from}</del> {change.to}
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            </DrawerSection>
          )}
          {details.length > 0 && (
            <DrawerSection title="Dados do registro">
              <dl className="grid grid-cols-2 gap-3">
                {details.map((detail) => (
                  <div key={detail.field} className="min-w-0">
                    <Term>{detail.label}</Term>
                    <dd className="mt-0.5 text-sm break-words">{detail.value}</dd>
                  </div>
                ))}
              </dl>
            </DrawerSection>
          )}
        </>
      )}
    </EntityDrawer>
  );
}
