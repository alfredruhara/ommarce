import { createContext, useContext, type Context } from 'react';
import type { UIMessage } from 'ai';

export type ChatSection = 'overview' | 'inventory' | 'sales' | 'customers' | 'payments' | 'distribution' | 'reports';
export type OmmarceThread = { id: string; section: ChatSection; title: string; messages: UIMessage[] };
export type ChatStore = {
 threads: OmmarceThread[];
 createThread: (section: ChatSection) => string;
 addMessage: (id: string, message: UIMessage) => void;
 deleteThread: (id: string) => void;
};

// Keep one context identity across hot reloads so provider and consumers always match.
const globalKey = '__ommarceChatContext__';
const holder = globalThis as unknown as Record<string, Context<ChatStore | null> | undefined>;
export const ChatContext: Context<ChatStore | null> = holder[globalKey] ?? (holder[globalKey] = createContext<ChatStore | null>(null));

const fallbackStore: ChatStore = {
 threads: [],
 createThread: () => '',
 addMessage: () => {},
 deleteThread: () => {},
};

export function useOmmarceChat(): ChatStore {
 const value = useContext(ChatContext);
 if (!value) {
  if (import.meta.env.DEV) console.warn('Chat provider missing; using empty chat store');
  return fallbackStore;
 }
 return value;
}
