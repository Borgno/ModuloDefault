import { describe, expect, it } from "vitest";
import type { AuditEvent } from "~/types/api";
import { auditAction, auditDetails } from "./audit";

const event = (action: string, data: AuditEvent["data"]): AuditEvent => ({
  id: "1",
  action,
  actor: null,
  targetType: action.split(".")[0],
  targetId: "1",
  targetLabel: "Registro",
  data,
  createdAt: "2026-12-23T12:00:00.000Z",
});

describe("auditDetails", () => {
  it("de/para solto usa o campo da ação e o nome do valor", () => {
    expect(auditDetails(event("user.roleChanged", { from: "user", to: "admin" })).changes).toEqual([
      { field: "role", label: "Cargo", from: "Usuário", to: "Administrador" },
    ]);
  });

  it("separa de/para por campo, campo sem conteúdo guardado e dado do registro", () => {
    expect(
      auditDetails(
        event("formulario.updated", {
          titulo: { from: "Antes", to: "Depois" },
          descricao: true,
          perguntas: 3,
        }),
      ),
    ).toEqual({
      changes: [
        { field: "titulo", label: "Título", from: "Antes", to: "Depois" },
        { field: "descricao", label: "Descrição", from: "", to: null },
      ],
      details: [{ field: "perguntas", label: "Perguntas", value: "3" }],
    });
  });

  it("domínio sem registro aparece com os nomes técnicos", () => {
    const unknown = event("pedido.pago", { valor: { from: null, to: 10 } });
    expect(auditAction(unknown)).toEqual({ label: "pedido.pago", tone: "outline" });
    expect(auditDetails(unknown).changes).toEqual([
      { field: "valor", label: "valor", from: "-", to: "10" },
    ]);
  });
});
