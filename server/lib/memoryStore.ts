// Dados em memória do Default, que não tem banco: restart zera tudo e volta ao seed. Só os
// `*.store.ts` de server/services/ importam este arquivo (regra do ESLint). O projeto com banco
// reescreve os stores e apaga este arquivo.

import type { AuditEventRecord } from "../services/audit/audit.model";
import type { UserRecord } from "../services/users/users.model";
import type {
  MuteRecord,
  NotificationRecord,
  PushSubscriptionRecord,
} from "../services/notifications/notifications.model";
import type {
  ConversationRecord,
  MemberStateRecord,
  MessageRecord,
} from "../services/chat/chat.model";
import type { FormularioRecord } from "../services/formularios/formularios.model";

// O hash da senha fica só aqui: o service confere e troca pelo store.
export type StoredUser = UserRecord & { passwordHash: string };

export const store = {
  users: new Map<string, StoredUser>(),
  auditEvents: [] as AuditEventRecord[],
  notifications: [] as NotificationRecord[],
  // Por endpoint: o mesmo navegador inscrevendo de novo substitui a inscrição anterior.
  pushSubscriptions: new Map<string, PushSubscriptionRecord>(),
  // Par VAPID gerado em dev e teste quando o .env não tem um. Restart gera outro, e os navegadores se
  // inscrevem de novo ao abrir o app.
  vapidKeys: null as { publicKey: string; privateKey: string } | null,
  // Avisos silenciados, por usuário.
  noticeMutes: new Map<string, MuteRecord>(),
  conversations: new Map<string, ConversationRecord>(),
  // Mensagens de cada conversa, em ordem de seq.
  messages: new Map<string, MessageRecord[]>(),
  // Por `${conversationId}:${userId}`.
  memberStates: new Map<string, MemberStateRecord>(),
  formularios: new Map<string, FormularioRecord>(),
};

export function resetStore() {
  store.users.clear();
  store.auditEvents.length = 0;
  store.notifications.length = 0;
  store.pushSubscriptions.clear();
  store.vapidKeys = null;
  store.noticeMutes.clear();
  store.conversations.clear();
  store.messages.clear();
  store.memberStates.clear();
  store.formularios.clear();
}
