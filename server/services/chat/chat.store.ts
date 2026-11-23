import { randomUUID } from "node:crypto";
import { store } from "../../lib/memoryStore";
import { ApiProblem } from "../../lib/problem";
import type { ChatStore, ConversationRecord, MemberStateRecord, MessageRecord } from "./chat.model";

// Conversas e mensagens em memória. Arquivo do projeto: quem tem banco reescreve este store e mantém
// o contrato do chat.model.

const stateKey = (conversationId: string, userId: string) => `${conversationId}:${userId}`;

const messagesOf = (conversationId: string) => store.messages.get(conversationId) ?? [];

const copyConversation = (c: ConversationRecord): ConversationRecord => ({
  ...c,
  memberIds: [...c.memberIds],
});

const copyMessage = (m: MessageRecord): MessageRecord => ({
  ...m,
  mentionIds: [...m.mentionIds],
  reactions: { ...m.reactions },
});

const copyState = (s: MemberStateRecord): MemberStateRecord => ({
  ...s,
  lastReaction: s.lastReaction ? { ...s.lastReaction } : null,
});

export const chatStore: ChatStore = {
  async getConversation(id) {
    const conversation = store.conversations.get(id);
    return conversation ? copyConversation(conversation) : null;
  },

  async listConversationsOf(userId) {
    return [...store.conversations.values()]
      .filter((c) => c.memberIds.includes(userId))
      .map(copyConversation);
  },

  async findDirect(userId, otherId) {
    const found = [...store.conversations.values()].find(
      (c) => c.kind === "direct" && c.memberIds.includes(userId) && c.memberIds.includes(otherId),
    );
    return found ? copyConversation(found) : null;
  },

  async insertConversation(input) {
    const now = new Date();
    const conversation: ConversationRecord = {
      ...input,
      memberIds: [...input.memberIds],
      id: randomUUID(),
      createdAt: now,
      lastMessageAt: now,
    };
    store.conversations.set(conversation.id, conversation);
    store.messages.set(conversation.id, []);
    return copyConversation(conversation);
  },

  async insertMessage(input) {
    const conversation = store.conversations.get(input.conversationId);
    if (!conversation) {
      throw new ApiProblem(404, "CONVERSATION_NOT_FOUND", "Conversa não encontrada.");
    }
    const messages = messagesOf(input.conversationId);
    const message: MessageRecord = {
      ...input,
      mentionIds: [...input.mentionIds],
      id: randomUUID(),
      seq: (messages.at(-1)?.seq ?? 0) + 1,
      reactions: {},
      createdAt: new Date(),
    };
    messages.push(message);
    store.messages.set(input.conversationId, messages);
    conversation.lastMessageAt = message.createdAt;
    return copyMessage(message);
  },

  async listMessages(conversationId, query) {
    const all = messagesOf(conversationId).filter(
      (m) => query.before === undefined || m.seq < query.before,
    );
    const page = all.slice(-query.limit);
    return { data: page.map(copyMessage), hasMore: all.length > page.length };
  },

  async getMessages(conversationId, ids) {
    const wanted = new Set(ids);
    return messagesOf(conversationId)
      .filter((m) => wanted.has(m.id))
      .map(copyMessage);
  },

  async lastMessage(conversationId) {
    const last = messagesOf(conversationId).at(-1);
    return last ? copyMessage(last) : null;
  },

  async messagesAfter(conversationId, afterSeq, exceptAuthorId) {
    return messagesOf(conversationId)
      .filter((m) => m.seq > afterSeq && m.authorId !== exceptAuthorId)
      .map(copyMessage);
  },

  async setReaction(messageId, userId, emoji) {
    for (const messages of store.messages.values()) {
      const message = messages.find((m) => m.id === messageId);
      if (!message) continue;
      if (emoji) message.reactions[userId] = emoji;
      else delete message.reactions[userId];
      return copyMessage(message);
    }
    throw new ApiProblem(404, "MESSAGE_NOT_FOUND", "Mensagem não encontrada.");
  },

  async getMemberState(conversationId, userId) {
    const state = store.memberStates.get(stateKey(conversationId, userId));
    if (state) return copyState(state);
    return {
      conversationId,
      userId,
      lastReadSeq: 0,
      markedUnread: false,
      mutedUntil: null,
      mutedForever: false,
      archived: false,
      lastReaction: null,
    };
  },

  async saveMemberState(state) {
    store.memberStates.set(stateKey(state.conversationId, state.userId), copyState(state));
  },
};
