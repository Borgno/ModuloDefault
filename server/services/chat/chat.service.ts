import { ApiProblem } from "../../lib/problem";
import { matchesTerm, parseSearch } from "../../lib/search";
import { isMuted, muteUntil, type MuteOption } from "../notifications/mute";
import {
  messageNotification,
  reactionNotification,
  SQUELCH_MS,
} from "../../../shared/notificationText";
import { pushToClosedBrowsers, squelched } from "../notifications/push.service";
import { sendToUser } from "../notifications/stream.service";
import { userNames } from "../users/users.service";
import { usersStore } from "../users/users.store";
import type { ConversationRecord, MemberStateRecord, MessageRecord } from "./chat.model";
import { chatStore } from "./chat.store";
import { paginate } from "../pagination";

// Conversas entre os usuários do app: de duas pessoas ou em grupo. Não lidas, marcar como não lida,
// silenciar e arquivar são de cada pessoa (MemberStateRecord) e valem só para ela.

export type ChatMember = { id: string; fullName: string };

export type PublicMessage = {
  id: string;
  conversationId: string;
  seq: number;
  authorId: string;
  authorName: string;
  text: string;
  replyTo: { id: string; authorId: string; authorName: string; text: string } | null;
  mentionIds: string[];
  mentionsAll: boolean;
  reactions: { userId: string; userName: string; emoji: string }[];
  createdAt: string;
};

// A conversa como uma pessoa vê: nome, não lidas e o que ela fez nela.
export type ConversationSummary = {
  id: string;
  kind: "direct" | "group";
  // Grupo: o nome dele. Duas pessoas: o nome da outra.
  name: string;
  members: ChatMember[];
  unreadCount: number;
  markedUnread: boolean;
  // Entre as não lidas há menção a ela (ou a todos) ou resposta a uma mensagem dela.
  mentioned: boolean;
  muted: boolean;
  // Null com `muted`: para sempre.
  mutedUntil: string | null;
  archived: boolean;
  lastMessage: {
    id: string;
    authorId: string;
    authorName: string;
    text: string;
    createdAt: string;
  } | null;
  // Reação de outra pessoa a uma mensagem dela, mais nova que a última mensagem: vira a prévia.
  lastReaction: { authorName: string; emoji: string; text: string; createdAt: string } | null;
  lastActivityAt: string;
};

const MAX_MESSAGES_PAGE = 100;

type Names = Map<string, string>;
const nameIn = (names: Names, id: string) => names.get(id) ?? "Usuário removido";

const muteOf = (state: MemberStateRecord) =>
  state.mutedForever ? { until: null } : state.mutedUntil ? { until: state.mutedUntil } : null;

// Mensagem dirigida a esta pessoa: marcou ela (ou todos) ou respondeu uma mensagem dela.
function mentionsUser(message: MessageRecord, userId: string) {
  return message.mentionIds.includes(userId) || message.mentionsAll;
}

// Autor de cada mensagem citada pelas mensagens dadas.
async function repliedAuthors(conversationId: string, messages: MessageRecord[]) {
  const ids = messages.flatMap((m) => (m.replyToId ? [m.replyToId] : []));
  if (!ids.length) return new Map<string, string>();
  const replied = await chatStore.getMessages(conversationId, ids);
  return new Map(replied.map((m) => [m.id, m.authorId]));
}

async function repliesToUser(message: MessageRecord, userId: string) {
  if (!message.replyToId) return false;
  const authors = await repliedAuthors(message.conversationId, [message]);
  return authors.get(message.replyToId) === userId;
}

async function toPublicMessages(
  conversationId: string,
  messages: MessageRecord[],
): Promise<PublicMessage[]> {
  const replyIds = messages.flatMap((m) => (m.replyToId ? [m.replyToId] : []));
  const replied = replyIds.length ? await chatStore.getMessages(conversationId, replyIds) : [];
  const repliedById = new Map(replied.map((m) => [m.id, m]));
  const names = await userNames([
    ...messages.flatMap((m) => [m.authorId, ...Object.keys(m.reactions)]),
    ...replied.map((m) => m.authorId),
  ]);
  return messages.map((message) => {
    const reply = message.replyToId ? repliedById.get(message.replyToId) : undefined;
    return {
      id: message.id,
      conversationId: message.conversationId,
      seq: message.seq,
      authorId: message.authorId,
      authorName: nameIn(names, message.authorId),
      text: message.text,
      replyTo: reply
        ? {
            id: reply.id,
            authorId: reply.authorId,
            authorName: nameIn(names, reply.authorId),
            text: reply.text,
          }
        : null,
      mentionIds: message.mentionIds,
      mentionsAll: message.mentionsAll,
      reactions: Object.entries(message.reactions).map(([userId, emoji]) => ({
        userId,
        userName: nameIn(names, userId),
        emoji,
      })),
      createdAt: message.createdAt.toISOString(),
    };
  });
}

export async function toPublicMessage(message: MessageRecord): Promise<PublicMessage> {
  const [published] = await toPublicMessages(message.conversationId, [message]);
  return published;
}

export async function toSummary(
  conversation: ConversationRecord,
  userId: string,
): Promise<ConversationSummary> {
  const state = await chatStore.getMemberState(conversation.id, userId);
  const [unread, last] = await Promise.all([
    chatStore.messagesAfter(conversation.id, state.lastReadSeq, userId),
    chatStore.lastMessage(conversation.id),
  ]);
  const reaction = state.lastReaction;
  const [reactedMessage] = reaction
    ? await chatStore.getMessages(conversation.id, [reaction.messageId])
    : [];
  const replied = await repliedAuthors(conversation.id, unread);
  const names = await userNames([
    ...conversation.memberIds,
    ...(last ? [last.authorId] : []),
    ...(reaction ? [reaction.authorId] : []),
  ]);
  const mute = muteOf(state);
  const muted = isMuted(mute);
  const reactionIsLatest =
    reaction && reactedMessage && (!last || reaction.createdAt >= last.createdAt);
  const others = conversation.memberIds.filter((id) => id !== userId);
  return {
    id: conversation.id,
    kind: conversation.kind,
    name:
      conversation.kind === "group"
        ? (conversation.name ?? "Grupo")
        : nameIn(names, others[0] ?? userId),
    members: conversation.memberIds.map((id) => ({ id, fullName: nameIn(names, id) })),
    unreadCount: unread.length,
    markedUnread: state.markedUnread,
    mentioned: unread.some(
      (m) => mentionsUser(m, userId) || (!!m.replyToId && replied.get(m.replyToId) === userId),
    ),
    muted,
    mutedUntil: muted ? (mute?.until?.toISOString() ?? null) : null,
    archived: state.archived,
    lastMessage: last
      ? {
          id: last.id,
          authorId: last.authorId,
          authorName: nameIn(names, last.authorId),
          text: last.text,
          createdAt: last.createdAt.toISOString(),
        }
      : null,
    lastReaction:
      reactionIsLatest && reaction && reactedMessage
        ? {
            authorName: nameIn(names, reaction.authorId),
            emoji: reaction.emoji,
            text: reactedMessage.text,
            createdAt: reaction.createdAt.toISOString(),
          }
        : null,
    lastActivityAt: (reactionIsLatest && reaction
      ? reaction.createdAt
      : conversation.lastMessageAt
    ).toISOString(),
  };
}

async function getMemberConversation(userId: string, id: string) {
  const conversation = await chatStore.getConversation(id);
  if (!conversation || !conversation.memberIds.includes(userId)) {
    throw new ApiProblem(404, "CONVERSATION_NOT_FOUND", "Conversa não encontrada.");
  }
  return conversation;
}

// Cada pessoa recebe a conversa como ela vê.
async function broadcastConversation(
  conversation: ConversationRecord,
  userIds = conversation.memberIds,
) {
  for (const id of userIds) {
    const summary = await toSummary(conversation, id);
    sendToUser(id, { type: "conversation", data: { conversation: summary } });
  }
}

// --- Lista e conversa -------------------------------------------------------------------------

// "all": as não arquivadas; "unread": não arquivadas com não lida ou marcadas; "archived".
export const CONVERSATION_FILTERS = ["all", "unread", "archived"] as const;
export type ConversationFilter = (typeof CONVERSATION_FILTERS)[number];

export type ListConversationsQuery = {
  search?: string;
  filter: ConversationFilter;
  page: number;
  pageSize: number;
};

// Conversas que contam no "(N)" da aba, como no WhatsApp Web: com mensagem não lida, fora as
// arquivadas e as silenciadas (silenciada com menção entra). Só "marcada como não lida" não conta.
export function isCountedUnread(summary: ConversationSummary) {
  return summary.unreadCount > 0 && !summary.archived && (!summary.muted || summary.mentioned);
}

export async function listConversations(userId: string, query: ListConversationsQuery) {
  const { text } = parseSearch(query.search, []);
  const conversations = await chatStore.listConversationsOf(userId);
  const all = await Promise.all(conversations.map((c) => toSummary(c, userId)));
  const filtered = all
    .filter((c) => !text || matchesTerm(`${c.name} ${c.lastMessage?.text ?? ""}`, text))
    .filter((c) => {
      if (query.filter === "archived") return c.archived;
      if (c.archived) return false;
      return query.filter === "all" || c.unreadCount > 0 || c.markedUnread;
    })
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
  const page = paginate(filtered, query.page, query.pageSize);
  return {
    data: page.data,
    meta: {
      ...page.meta,
      unreadConversations: all.filter(isCountedUnread).length,
      archivedUnread: all.filter((c) => c.archived && c.unreadCount > 0).length,
    },
  };
}

export async function getConversation(userId: string, id: string) {
  return toSummary(await getMemberConversation(userId, id), userId);
}

async function assertActiveUser(id: string) {
  const user = await usersStore.findById(id);
  if (!user || !user.active) {
    throw new ApiProblem(422, "MEMBER_NOT_FOUND", "Pessoa não encontrada ou desativada.", {
      errors: [{ field: "memberIds", message: "Pessoa não encontrada ou desativada." }],
    });
  }
}

export type CreateConversationInput =
  { kind: "direct"; memberId: string } | { kind: "group"; name: string; memberIds: string[] };

// Conversa de duas pessoas é uma só: pedir de novo devolve a que existe (`created` false).
export async function createConversation(userId: string, input: CreateConversationInput) {
  if (input.kind === "direct") {
    if (input.memberId === userId) {
      throw new ApiProblem(422, "SELF_CONVERSATION", "Escolha outra pessoa.", {
        errors: [{ field: "memberId", message: "Escolha outra pessoa." }],
      });
    }
    await assertActiveUser(input.memberId);
    const existing = await chatStore.findDirect(userId, input.memberId);
    if (existing) return { conversation: await toSummary(existing, userId), created: false };
  }

  const memberIds =
    input.kind === "direct"
      ? [userId, input.memberId]
      : [userId, ...new Set(input.memberIds.filter((id) => id !== userId))];
  if (input.kind === "group") for (const id of memberIds.slice(1)) await assertActiveUser(id);
  if (memberIds.length < 2) {
    throw new ApiProblem(422, "GROUP_WITHOUT_MEMBERS", "Escolha ao menos uma pessoa.", {
      errors: [{ field: "memberIds", message: "Escolha ao menos uma pessoa." }],
    });
  }

  const conversation = await chatStore.insertConversation({
    kind: input.kind,
    name: input.kind === "group" ? input.name.trim() : null,
    memberIds,
    createdById: userId,
  });
  await broadcastConversation(conversation);
  return { conversation: await toSummary(conversation, userId), created: true };
}

// Ler, marcar como não lida, silenciar e arquivar: só para quem fez. As outras abas e navegadores
// dela ficam sabendo (a notificação do sistema da conversa fecha ao ler).
export async function updateConversation(
  userId: string,
  id: string,
  patch: { read?: boolean; readUntil?: number; mute?: MuteOption | null; archived?: boolean },
) {
  const conversation = await getMemberConversation(userId, id);
  const state = await chatStore.getMemberState(id, userId);
  if (patch.read === true) {
    // Lê até a última mensagem que a pessoa viu, não até a que chegou depois. Só avança: uma aba
    // atrasada não devolve mensagens como não lidas.
    const lastSeq = (await chatStore.lastMessage(id))?.seq ?? 0;
    const until = Math.min(patch.readUntil ?? lastSeq, lastSeq);
    state.lastReadSeq = Math.max(state.lastReadSeq, until);
    state.markedUnread = false;
    state.lastReaction = null;
  }
  if (patch.read === false) state.markedUnread = true;
  if (patch.mute !== undefined) {
    const until = patch.mute ? muteUntil(patch.mute).until : null;
    state.mutedForever = patch.mute === "always";
    state.mutedUntil = patch.mute && until ? until : null;
  }
  if (patch.archived !== undefined) state.archived = patch.archived;
  await chatStore.saveMemberState(state);
  await broadcastConversation(conversation, [userId]);
  return toSummary(conversation, userId);
}

// --- Mensagens --------------------------------------------------------------------------------

// Da mais antiga para a mais nova. `before`: só as anteriores a esta seq (página mais antiga).
export async function listMessages(
  userId: string,
  conversationId: string,
  query: { before?: number; limit: number },
) {
  await getMemberConversation(userId, conversationId);
  const { data, hasMore } = await chatStore.listMessages(conversationId, {
    before: query.before,
    limit: Math.min(query.limit, MAX_MESSAGES_PAGE),
  });
  return { data: await toPublicMessages(conversationId, data), meta: { hasMore } };
}

export type SendMessageInput = {
  text: string;
  replyToId?: string | null;
  mentionIds?: string[];
  mentionsAll?: boolean;
};

export async function sendMessage(userId: string, conversationId: string, input: SendMessageInput) {
  let conversation = await getMemberConversation(userId, conversationId);
  if (input.replyToId) {
    const [replied] = await chatStore.getMessages(conversationId, [input.replyToId]);
    if (!replied) {
      throw new ApiProblem(422, "REPLY_NOT_FOUND", "A mensagem citada não existe nesta conversa.", {
        errors: [{ field: "replyToId", message: "A mensagem citada não existe nesta conversa." }],
      });
    }
  }
  const message = await chatStore.insertMessage({
    conversationId,
    authorId: userId,
    text: input.text.trim(),
    replyToId: input.replyToId ?? null,
    // Só quem está na conversa, e "@todos" só em grupo.
    mentionIds: [...new Set(input.mentionIds ?? [])].filter(
      (id) => id !== userId && conversation.memberIds.includes(id),
    ),
    mentionsAll: conversation.kind === "group" && !!input.mentionsAll,
  });
  conversation = { ...conversation, lastMessageAt: message.createdAt };

  // Responder lê a conversa só para quem respondeu.
  const own = await chatStore.getMemberState(conversationId, userId);
  await chatStore.saveMemberState({
    ...own,
    lastReadSeq: message.seq,
    markedUnread: false,
    lastReaction: null,
  });

  const published = await toPublicMessage(message);
  for (const memberId of conversation.memberIds) {
    sendToUser(memberId, {
      type: "message",
      data: { message: published, conversation: await toSummary(conversation, memberId) },
    });
  }
  for (const memberId of conversation.memberIds) {
    if (memberId !== userId) await alertMessage(conversation, message, memberId);
  }
  return published;
}

// Push da mensagem para os navegadores fechados da pessoa. Silenciada ou arquivada só avisa
// mensagem dirigida a ela; grupo agitado fica 15 s sem avisar.
async function alertMessage(
  conversation: ConversationRecord,
  message: MessageRecord,
  memberId: string,
) {
  const summary = await toSummary(conversation, memberId);
  const isGroup = conversation.kind === "group";
  const mentionsMe = mentionsUser(message, memberId);
  const repliesToMe = await repliesToUser(message, memberId);
  if ((summary.muted || summary.archived) && !mentionsMe && !repliesToMe) return;
  if (isGroup && squelched(`${memberId}:${conversation.id}`, SQUELCH_MS)) return;
  const senderName = summary.members.find((m) => m.id === message.authorId)?.fullName;
  void pushToClosedBrowsers(memberId, isGroup ? "groups" : "messages", (prefs) => ({
    ...messageNotification({
      conversationName: summary.name,
      isGroup,
      senderName: senderName ?? "Usuário removido",
      text: message.text,
      previews: prefs.previews,
      unreadCount: summary.unreadCount,
      mentionsMe: isGroup && mentionsMe,
      repliesToMe: isGroup && repliesToMe,
    }),
    tag: conversation.id,
    kind: "conversation",
    url: `/chat?c=${conversation.id}`,
  })).catch((error: unknown) => console.error("[push] falha ao avisar a mensagem", error));
}

// Uma reação por pessoa: `emoji` null tira a dela.
export async function setReaction(
  userId: string,
  conversationId: string,
  messageId: string,
  emoji: string | null,
) {
  const conversation = await getMemberConversation(userId, conversationId);
  const [found] = await chatStore.getMessages(conversationId, [messageId]);
  if (!found) throw new ApiProblem(404, "MESSAGE_NOT_FOUND", "Mensagem não encontrada.");
  const message = await chatStore.setReaction(messageId, userId, emoji);

  // Reação de outra pessoa a uma mensagem do autor: vira a prévia da conversa para ele e o avisa.
  const toAuthor = emoji && message.authorId !== userId;
  const authorState = await chatStore.getMemberState(conversationId, message.authorId);
  if (toAuthor) {
    authorState.lastReaction = { authorId: userId, emoji, messageId, createdAt: new Date() };
    await chatStore.saveMemberState(authorState);
  } else if (
    authorState.lastReaction?.authorId === userId &&
    authorState.lastReaction.messageId === messageId
  ) {
    authorState.lastReaction = null;
    await chatStore.saveMemberState(authorState);
  }

  const published = await toPublicMessage(message);
  const reactorName = (await userNames([userId])).get(userId) ?? "Usuário removido";
  for (const memberId of conversation.memberIds) {
    const reaction =
      toAuthor && memberId === message.authorId
        ? { authorName: reactorName, emoji, text: message.text }
        : null;
    sendToUser(memberId, {
      type: "reaction",
      data: {
        message: published,
        conversation: await toSummary(conversation, memberId),
        reaction,
      },
    });
  }
  if (toAuthor) await alertReaction(conversation, message, reactorName, emoji);
  return published;
}

// Reação avisa como mensagem, mas não fura silêncio nem arquivo.
async function alertReaction(
  conversation: ConversationRecord,
  message: MessageRecord,
  reactorName: string,
  emoji: string,
) {
  const authorId = message.authorId;
  const summary = await toSummary(conversation, authorId);
  if (summary.muted || summary.archived) return;
  const isGroup = conversation.kind === "group";
  if (isGroup && squelched(`${authorId}:${conversation.id}`, SQUELCH_MS)) return;
  void pushToClosedBrowsers(authorId, isGroup ? "groups" : "messages", (prefs) => ({
    ...reactionNotification(
      {
        conversationName: summary.name,
        authorName: reactorName,
        isGroup,
        emoji,
        text: message.text,
      },
      prefs.previews,
    ),
    tag: conversation.id,
    kind: "conversation",
    url: `/chat?c=${conversation.id}`,
  })).catch((error: unknown) => console.error("[push] falha ao avisar a reação", error));
}

// --- Pessoas para conversar -------------------------------------------------------------------

export async function listContacts(
  userId: string,
  query: { search?: string; page: number; pageSize: number },
) {
  const { data, total } = await usersStore.list({
    ...parseSearch(query.search, []),
    active: true,
    excludeId: userId,
    sort: "fullName",
    page: query.page,
    pageSize: query.pageSize,
  });
  return {
    data: data.map((u) => ({ id: u.id, fullName: u.fullName, email: u.email })),
    meta: { page: query.page, pageSize: query.pageSize, total },
  };
}
