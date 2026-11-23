import { ApiProblem } from "../../lib/problem";
import { parseSearch } from "../../lib/search";
import type { NotificationRecord } from "./notifications.model";
import { notificationsStore } from "./notifications.store";
import { isMuted, muteUntil, type MuteOption } from "./mute";
import { noticeNotification, SQUELCH_MS } from "../../../shared/notificationText";
import { pushToClosedBrowsers, squelched } from "./push.service";
import { sendToUser } from "./stream.service";

// Notificações de cada usuário: a lista da tela de Notificações, o "(N)" da aba e a notificação do
// sistema. Outros módulos avisam alguém com `notifyUser`.

export type PublicNotification = {
  id: string;
  title: string;
  body: string;
  url: string | null;
  senderName: string | null;
  important: boolean;
  read: boolean;
  archived: boolean;
  createdAt: string;
};

function toPublicNotification(notification: NotificationRecord): PublicNotification {
  return {
    id: notification.id,
    title: notification.title,
    body: notification.body,
    url: notification.url,
    senderName: notification.senderName,
    important: notification.important,
    read: notification.readAt !== null,
    archived: notification.archivedAt !== null,
    createdAt: notification.createdAt.toISOString(),
  };
}

// Não lidas fora das arquivadas: o número da sidebar e do "(N)" da aba.
export function countUnread(userId: string) {
  return notificationsStore.countUnread(userId);
}

// Avisos silenciados: `muted` agora, e até quando (null com `muted`: para sempre).
export type NoticeMute = { muted: boolean; mutedUntil: string | null };

export async function getNoticeMute(userId: string): Promise<NoticeMute> {
  const mute = await notificationsStore.getMute(userId);
  if (!isMuted(mute)) return { muted: false, mutedUntil: null };
  return { muted: true, mutedUntil: mute?.until?.toISOString() ?? null };
}

// Silencia os avisos do sistema (null: volta a avisar). As outras abas e navegadores ficam sabendo.
export async function setNoticeMute(userId: string, option: MuteOption | null) {
  await notificationsStore.setMute(userId, option ? muteUntil(option) : null);
  const mute = await getNoticeMute(userId);
  sendToUser(userId, { type: "noticeMute", data: mute });
  return mute;
}

export type NotifyInput = {
  title: string;
  body: string;
  // Caminho do app aberto no clique ("/profile"). Sem ele, o clique só abre o app.
  url?: string;
  // Quem causou o aviso. Com a prévia desligada, a notificação diz "Notificação de Fulano".
  senderName?: string;
  // Avisa mesmo com os avisos silenciados (como a menção numa conversa silenciada).
  important?: boolean;
};

// Grava a notificação e avisa: as abas abertas pelo stream (a página decide se mostra), os outros
// navegadores pelo Web Push. Falha no push não desfaz a notificação: ela continua na lista.
export async function notifyUser(userId: string, input: NotifyInput) {
  const notification = await notificationsStore.insert({
    userId,
    title: input.title,
    body: input.body,
    url: input.url ?? null,
    senderName: input.senderName ?? null,
    important: input.important ?? false,
  });
  const unread = await countUnread(userId);
  const published = toPublicNotification(notification);
  sendToUser(userId, { type: "notification", data: { notification: published, unread } });
  // Silenciados não avisam, a não ser o importante. Vários seguidos: um aviso a cada 15 s.
  const alert =
    (notification.important || !isMuted(await notificationsStore.getMute(userId))) &&
    !squelched(`${userId}:notices`, SQUELCH_MS);
  if (alert) {
    void pushToClosedBrowsers(userId, "notices", (prefs) => ({
      ...noticeNotification(notification, prefs.previews, unread),
      tag: notification.id,
      kind: "notice",
      url: notification.url,
    })).catch((error: unknown) =>
      console.error("[push] falha ao avisar os navegadores fechados", error),
    );
  }
  return published;
}

export type ListNotificationsQuery = {
  search?: string;
  read?: boolean;
  // Sem o filtro, só as não arquivadas.
  archived?: boolean;
  page: number;
  pageSize: number;
};

// Chaves de `campo:valor` da busca de notificações.
export const NOTIFICATION_SEARCH_KEYS = ["titulo", "texto"] as const;

// Mais recentes primeiro. `meta.unread` acompanha a lista para o contador não precisar de outra ida.
export async function listNotifications(userId: string, query: ListNotificationsQuery) {
  const { data, total } = await notificationsStore.list(userId, {
    ...parseSearch(query.search, NOTIFICATION_SEARCH_KEYS),
    read: query.read,
    archived: query.archived ?? false,
    page: query.page,
    pageSize: query.pageSize,
  });
  return {
    data: data.map(toPublicNotification),
    meta: { page: query.page, pageSize: query.pageSize, total, unread: await countUnread(userId) },
  };
}

// Marca uma como lida ou não lida, ou arquiva e desarquiva. As outras abas e navegadores do usuário
// ficam sabendo (a notificação do sistema dela fecha ao ser lida ou arquivada).
export async function updateNotification(
  userId: string,
  id: string,
  patch: { read?: boolean; archived?: boolean },
) {
  const current = await notificationsStore.findForUser(userId, id);
  if (!current) {
    throw new ApiProblem(404, "NOTIFICATION_NOT_FOUND", "Notificação não encontrada.");
  }
  const now = new Date();
  const changes: Partial<Pick<NotificationRecord, "readAt" | "archivedAt">> = {};
  if (patch.read !== undefined && patch.read !== (current.readAt !== null)) {
    changes.readAt = patch.read ? now : null;
  }
  if (patch.archived !== undefined && patch.archived !== (current.archivedAt !== null)) {
    changes.archivedAt = patch.archived ? now : null;
  }
  const notification = await notificationsStore.update(id, changes);
  const unread = await countUnread(userId);
  const gone = notification.readAt !== null || notification.archivedAt !== null;
  if (gone) sendToUser(userId, { type: "read", data: { ids: [id], unread } });
  else sendToUser(userId, { type: "unread", data: { unread } });
  return toPublicNotification(notification);
}

// Todas lidas de uma vez.
export async function markAllNotificationsRead(userId: string) {
  await notificationsStore.markAllRead(userId, new Date());
  sendToUser(userId, { type: "read", data: { ids: null, unread: 0 } });
}
