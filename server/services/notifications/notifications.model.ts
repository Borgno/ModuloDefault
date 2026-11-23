import type { SearchFilter, SearchPeriod } from "../../lib/search";

// Contrato entre os services de notificação (regra) e o notifications.store (acesso a dados, de cada
// projeto).

export type NotificationRecord = {
  id: string;
  userId: string;
  title: string;
  body: string;
  // Caminho do app aberto no clique ("/profile"). Nulo: só marca como lida.
  url: string | null;
  // Quem causou o aviso (o admin que mudou o cargo). Com a prévia desligada, a notificação diz só isso.
  senderName: string | null;
  // Avisa mesmo com os avisos silenciados.
  important: boolean;
  readAt: Date | null;
  // Arquivada sai da lista principal e do contador, e só volta ao desarquivar.
  archivedAt: Date | null;
  createdAt: Date;
};

export type NewNotification = Omit<
  NotificationRecord,
  "id" | "readAt" | "archivedAt" | "createdAt"
>;

// Silêncio dos avisos de um usuário. `until` null: para sempre.
export type MuteRecord = { until: Date | null };

// Inscrição de Web Push de um navegador, presa à sessão de login (o `sid` do token). Logout apaga;
// sessão vencida, reset de senha ou conta desativada (sessionVersion diferente ou active false) apagam
// no próximo envio.
export type PushSubscriptionRecord = {
  id: string;
  userId: string;
  sessionId: string;
  sessionVersion: number;
  sessionExpiresAt: Date;
  endpoint: string;
  p256dh: string;
  auth: string;
  // Configurações de notificação do navegador desta inscrição (elas ficam no navegador, não no
  // usuário): o push segue as mesmas regras da página.
  preferences: unknown;
  createdAt: Date;
};

export type NewPushSubscription = Omit<PushSubscriptionRecord, "id" | "createdAt">;

// A busca já interpretada pelo service (parseSearch).
export type NotificationListQuery = {
  text: string | null;
  filters: SearchFilter[];
  period: SearchPeriod;
  read?: boolean;
  archived: boolean;
  page: number;
  pageSize: number;
};

export type NotificationsStore = {
  insert(input: NewNotification): Promise<NotificationRecord>;
  // Não lidas fora das arquivadas.
  countUnread(userId: string): Promise<number>;
  // Mais recentes primeiro.
  list(
    userId: string,
    query: NotificationListQuery,
  ): Promise<{ data: NotificationRecord[]; total: number }>;
  findForUser(userId: string, id: string): Promise<NotificationRecord | null>;
  update(
    id: string,
    patch: Partial<Pick<NotificationRecord, "readAt" | "archivedAt">>,
  ): Promise<NotificationRecord>;
  markAllRead(userId: string, at: Date): Promise<void>;
  getMute(userId: string): Promise<MuteRecord | null>;
  // null: volta a avisar.
  setMute(userId: string, mute: MuteRecord | null): Promise<void>;
};

export type PushStore = {
  findByEndpoint(endpoint: string): Promise<PushSubscriptionRecord | null>;
  // Uma por endpoint: o mesmo navegador inscrevendo de novo substitui a anterior e fica com o id dela.
  save(input: NewPushSubscription): Promise<PushSubscriptionRecord>;
  listByUser(userId: string): Promise<PushSubscriptionRecord[]>;
  // Quantas apagou.
  deleteById(userId: string, id: string): Promise<number>;
  deleteByEndpoint(endpoint: string): Promise<void>;
  deleteBySession(sessionId: string): Promise<void>;
  setSessionVersion(sessionId: string, sessionVersion: number): Promise<void>;
  // Par VAPID gerado em dev e teste quando o .env não tem um.
  getGeneratedVapidKeys(): Promise<{ publicKey: string; privateKey: string } | null>;
  setGeneratedVapidKeys(keys: { publicKey: string; privateKey: string }): Promise<void>;
};
