import { randomUUID } from "node:crypto";
import { store } from "../../lib/memoryStore";
import { paginate } from "../pagination";
import type { AuditStore } from "./audit.model";

// Audit em memória. Arquivo do projeto: quem tem banco reescreve este store e mantém o contrato do
// audit.model.

export const auditStore: AuditStore = {
  async insert(input) {
    const event = { ...input, id: randomUUID(), createdAt: new Date() };
    store.auditEvents.push(event);
    return { ...event };
  },

  async list(query) {
    const events = store.auditEvents
      .filter((event) => !query.targetType || event.targetType === query.targetType)
      .filter((event) => !query.targetId || event.targetId === query.targetId)
      .toReversed();
    const page = paginate(events, query.page, query.pageSize);
    return { data: page.data.map((event) => ({ ...event })), total: page.meta.total };
  },
};
