// @modulo:chat
import { useQuery } from "@tanstack/react-query";
import { unreadConversationsQuery } from "~/lib/chat/chat.queries";
// @modulo:fim
import type { NavItem } from "~/config/navigation";

type Counter = { count: number; muted: boolean };

const NO_COUNT: Counter = { count: 0, muted: false };

// Número ao lado de um item da navegação, pelo nome do contador do item. O cache é o mesmo do "(N)" da
// aba, atualizado pelo stream. `muted` fica para um contador que respeite silêncio; as conversas não
// usam. Um módulo com contador acrescenta o dele aqui.
export function useNavCounter(counter: NavItem["counter"]): Counter {
  const counts: Record<string, Counter> = {};
  // @modulo:chat
  const conversations = useQuery(unreadConversationsQuery);
  counts.unreadConversations = { count: conversations.data ?? 0, muted: false };
  // @modulo:fim
  return (counter && counts[counter]) || NO_COUNT;
}

export const formatCounter = (count: number) => (count > 999 ? "999+" : String(count));
