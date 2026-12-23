import { randomUUID } from "node:crypto";
import { store } from "../../lib/memoryStore";
import { inPeriod, matchesTerm } from "../../lib/search";
import { paginate } from "../pagination";
import type { AuditEventRecord, AuditListQuery, AuditStore } from "./audit.model";

// Audit em memória. Arquivo do projeto: quem tem banco reescreve este store e mantém o contrato do
// audit.model.

function matchesText(event: AuditEventRecord, { text, textActorIds }: AuditListQuery) {
  if (!text) return true;
  if (event.actorId && textActorIds.includes(event.actorId)) return true;
  return matchesTerm(event.targetLabel, text);
}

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
      .filter((event) => !query.actorId || event.actorId === query.actorId)
      .filter((event) => matchesText(event, query))
      .filter((event) =>
        query.filters.every((f) => f.key !== "registro" || matchesTerm(event.targetLabel, f.value)),
      )
      .filter((event) => inPeriod(event.createdAt, query.period))
      .toReversed();
    const page = paginate(events, query.page, query.pageSize);
    return { data: page.data.map((event) => ({ ...event })), total: page.meta.total };
  },
};
