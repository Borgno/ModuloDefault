// Contrato entre o chat.service (regra) e o chat.store (acesso a dados, de cada projeto).

export type ConversationRecord = {
  id: string;
  // "direct": duas pessoas; "group": nome e várias pessoas.
  kind: "direct" | "group";
  name: string | null;
  memberIds: string[];
  createdById: string;
  createdAt: Date;
  lastMessageAt: Date;
};

export type NewConversation = Omit<ConversationRecord, "id" | "createdAt" | "lastMessageAt">;

export type MessageRecord = {
  id: string;
  conversationId: string;
  // Ordem dentro da conversa, de 1 em diante. A leitura guarda até qual foi lida.
  seq: number;
  authorId: string;
  text: string;
  // Mensagem citada (resposta).
  replyToId: string | null;
  // Pessoas marcadas com "@" e "@todos".
  mentionIds: string[];
  mentionsAll: boolean;
  // Uma reação por pessoa: userId -> emoji.
  reactions: Record<string, string>;
  createdAt: Date;
};

export type NewMessage = Omit<MessageRecord, "id" | "seq" | "reactions" | "createdAt">;

// O que cada pessoa fez na conversa: só vale para ela.
export type MemberStateRecord = {
  conversationId: string;
  userId: string;
  // Até qual mensagem (seq) foi lida.
  lastReadSeq: number;
  // "Marcar como não lida": só a bolinha, sem número.
  markedUnread: boolean;
  // Silenciada até esta data; `mutedForever` para "Sempre".
  mutedUntil: Date | null;
  mutedForever: boolean;
  archived: boolean;
  // Última reação de outra pessoa a uma mensagem dela, para a prévia da lista. Some quando ela lê.
  lastReaction: { authorId: string; emoji: string; messageId: string; createdAt: Date } | null;
};

export type ChatStore = {
  getConversation(id: string): Promise<ConversationRecord | null>;
  listConversationsOf(userId: string): Promise<ConversationRecord[]>;
  // A conversa de duas pessoas entre elas, se existe.
  findDirect(userId: string, otherId: string): Promise<ConversationRecord | null>;
  insertConversation(input: NewConversation): Promise<ConversationRecord>;
  // Dá a próxima seq da conversa e acerta o lastMessageAt dela.
  insertMessage(input: NewMessage): Promise<MessageRecord>;
  // Da mais antiga para a mais nova. `before`: só as anteriores a esta seq. Até `limit`, as mais novas.
  listMessages(
    conversationId: string,
    query: { before?: number; limit: number },
  ): Promise<{ data: MessageRecord[]; hasMore: boolean }>;
  getMessages(conversationId: string, ids: string[]): Promise<MessageRecord[]>;
  lastMessage(conversationId: string): Promise<MessageRecord | null>;
  // As de seq maior que `afterSeq`, fora as de `exceptAuthorId`, em ordem de seq.
  messagesAfter(
    conversationId: string,
    afterSeq: number,
    exceptAuthorId: string,
  ): Promise<MessageRecord[]>;
  // `emoji` null tira a reação da pessoa. Devolve a mensagem atualizada.
  setReaction(messageId: string, userId: string, emoji: string | null): Promise<MessageRecord>;
  // Sem registro ainda: o estado inicial (nada lido, nada silenciado).
  getMemberState(conversationId: string, userId: string): Promise<MemberStateRecord>;
  saveMemberState(state: MemberStateRecord): Promise<void>;
};
