import { ROLE_LABELS } from "~/lib/labels";

type AuditTone = "default" | "secondary" | "destructive" | "outline";

type AuditActionConfig = {
  label: string;
  // Cor do selo: exclusão e desativação em vermelho; o padrão é neutro.
  tone?: AuditTone;
  // Campo a que se refere o `{ from, to }` solto da ação (user.roleChanged fala do cargo).
  field?: string;
};

export type AuditTargetConfig = {
  // Nome do domínio na lista e no filtro.
  label: string;
  // Pela ação completa, como o servidor grava: "user.created".
  actions: Record<string, AuditActionConfig>;
  // Nome legível dos campos gravados em `data`. Campo fora daqui aparece com o nome técnico.
  fields?: Record<string, string>;
  // Texto de um valor que é código, por campo.
  values?: Record<string, Record<string, string>>;
};

// Domínios que aparecem na Auditoria. Domínio novo entra com uma entrada aqui e as ações dele em
// AUDIT_ACTIONS (server/services/audit/audit.model.ts); módulo que o projeto não usa sai dos dois.
export const AUDIT_TARGETS: Record<string, AuditTargetConfig> = {
  user: {
    label: "Usuário",
    actions: {
      "user.created": { label: "Usuário criado", tone: "default" },
      "user.updated": { label: "Nome alterado", field: "fullName" },
      "user.emailChanged": { label: "E-mail alterado", field: "email" },
      "user.roleChanged": { label: "Cargo alterado", field: "role" },
      "user.deactivated": { label: "Usuário desativado", tone: "destructive" },
      "user.activated": { label: "Usuário reativado", tone: "default" },
      "user.passwordReset": { label: "Senha resetada" },
      "user.passwordChanged": { label: "Senha trocada pelo usuário" },
    },
    fields: { fullName: "Nome", email: "E-mail", role: "Cargo", mustChangePassword: "Senha" },
    values: {
      role: ROLE_LABELS,
      mustChangePassword: { true: "Troca exigida no próximo acesso", false: "Senha definitiva" },
    },
  },
  formulario: {
    label: "Formulário",
    actions: {
      "formulario.created": { label: "Formulário criado", tone: "default" },
      "formulario.updated": { label: "Formulário alterado" },
      "formulario.deleted": { label: "Formulário excluído", tone: "destructive" },
    },
    fields: {
      titulo: "Título",
      descricao: "Descrição",
      campos: "Perguntas",
      perguntas: "Perguntas",
    },
  },
};
