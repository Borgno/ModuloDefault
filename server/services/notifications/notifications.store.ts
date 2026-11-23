import { randomUUID } from "node:crypto";
import { store } from "../../lib/memoryStore";
import { paginate } from "../pagination";
import { ApiProblem } from "../../lib/problem";
import { inPeriod, matchesTerm, type SearchFilter } from "../../lib/search";
import type {
  NotificationRecord,
  NotificationsStore,
  PushStore,
  PushSubscriptionRecord,
} from "./notifications.model";

// Notificações e inscrições de Web Push em memória. Arquivo do projeto: quem tem banco reescreve este
// store e mantém o contrato do notifications.model.

function matchesFilter(notification: NotificationRecord, { key, value }: SearchFilter) {
  return matchesTerm(key === "titulo" ? notification.title : notification.body, value);
}

export const notificationsStore: NotificationsStore = {
  async insert(input) {
    const notification: NotificationRecord = {
      ...input,
      id: randomUUID(),
      readAt: null,
      archivedAt: null,
      createdAt: new Date(),
    };
    store.notifications.push(notification);
    return { ...notification };
  },

  async countUnread(userId) {
    return store.notifications.filter(
      (n) => n.userId === userId && n.readAt === null && n.archivedAt === null,
    ).length;
  },

  async list(userId, query) {
    const filtered = store.notifications
      .filter((n) => n.userId === userId)
      .filter((n) => !query.text || matchesTerm(`${n.title} ${n.body}`, query.text))
      .filter((n) => query.filters.every((filter) => matchesFilter(n, filter)))
      .filter((n) => inPeriod(n.createdAt, query.period))
      .filter((n) => query.read === undefined || (n.readAt !== null) === query.read)
      .filter((n) => (n.archivedAt !== null) === query.archived)
      .toReversed();
    const page = paginate(filtered, query.page, query.pageSize);
    return { data: page.data.map((n) => ({ ...n })), total: page.meta.total };
  },

  async findForUser(userId, id) {
    const notification = store.notifications.find((n) => n.id === id && n.userId === userId);
    return notification ? { ...notification } : null;
  },

  async update(id, patch) {
    const notification = store.notifications.find((n) => n.id === id);
    if (!notification) {
      throw new ApiProblem(404, "NOTIFICATION_NOT_FOUND", "Notificação não encontrada.");
    }
    Object.assign(notification, patch);
    return { ...notification };
  },

  async markAllRead(userId, at) {
    for (const n of store.notifications)
      if (n.userId === userId && n.readAt === null) n.readAt = at;
  },

  async getMute(userId) {
    const mute = store.noticeMutes.get(userId);
    return mute ? { ...mute } : null;
  },

  async setMute(userId, mute) {
    if (mute) store.noticeMutes.set(userId, { ...mute });
    else store.noticeMutes.delete(userId);
  },
};

function deleteSubscriptions(match: (subscription: PushSubscriptionRecord) => boolean) {
  let count = 0;
  for (const [endpoint, subscription] of store.pushSubscriptions) {
    if (!match(subscription)) continue;
    store.pushSubscriptions.delete(endpoint);
    count += 1;
  }
  return count;
}

export const pushStore: PushStore = {
  async findByEndpoint(endpoint) {
    const subscription = store.pushSubscriptions.get(endpoint);
    return subscription ? { ...subscription } : null;
  },

  async save(input) {
    const previous = store.pushSubscriptions.get(input.endpoint);
    const subscription: PushSubscriptionRecord = {
      ...input,
      id: previous?.id ?? randomUUID(),
      createdAt: previous?.createdAt ?? new Date(),
    };
    store.pushSubscriptions.set(input.endpoint, subscription);
    return { ...subscription };
  },

  async listByUser(userId) {
    return [...store.pushSubscriptions.values()]
      .filter((s) => s.userId === userId)
      .map((s) => ({ ...s }));
  },

  async deleteById(userId, id) {
    return deleteSubscriptions((s) => s.id === id && s.userId === userId);
  },

  async deleteByEndpoint(endpoint) {
    store.pushSubscriptions.delete(endpoint);
  },

  async deleteBySession(sessionId) {
    deleteSubscriptions((s) => s.sessionId === sessionId);
  },

  async setSessionVersion(sessionId, sessionVersion) {
    for (const subscription of store.pushSubscriptions.values()) {
      if (subscription.sessionId === sessionId) subscription.sessionVersion = sessionVersion;
    }
  },

  async getGeneratedVapidKeys() {
    return store.vapidKeys;
  },

  async setGeneratedVapidKeys(keys) {
    store.vapidKeys = keys;
  },
};
