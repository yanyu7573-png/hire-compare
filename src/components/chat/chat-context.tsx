'use client';

import { createContext, useContext, useState, useCallback, useRef } from 'react';
import type { ChatMessage, PageContext } from '@/types';

interface ChatContextValue {
  messages: ChatMessage[];
  isOpen: boolean;
  isLoading: boolean;
  pageContext: PageContext;
  toggleChat: () => void;
  sendMessage: (content: string) => Promise<void>;
  setPageContext: (ctx: Partial<PageContext>) => void;
  onAction?: (type: string, payload: any) => void;
  setOnAction: (handler: ((type: string, payload: any) => void) | undefined) => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

export function useChatContext() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChatContext must be used within ChatProvider');
  return ctx;
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const pageContextRef = useRef<PageContext>({ path: '/' });
  const [pageContext, setPageContextState] = useState<PageContext>({ path: '/' });
  const onActionRef = useRef<((type: string, payload: any) => void) | undefined>(undefined);

  const toggleChat = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const setPageContext = useCallback((ctx: Partial<PageContext>) => {
    setPageContextState((prev) => {
      const next = { ...prev, ...ctx };
      pageContextRef.current = next;
      return next;
    });
  }, []);

  const setOnAction = useCallback((handler: ((type: string, payload: any) => void) | undefined) => {
    onActionRef.current = handler;
  }, []);

  const sendMessage = useCallback(async (content: string) => {
    const userMessage: ChatMessage = { role: 'user', content };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: updatedMessages,
          context: pageContextRef.current,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || '请求失败');
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('无法读取响应流');

      const decoder = new TextDecoder();
      let assistantContent = '';

      // Add empty assistant message placeholder
      setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6);
          if (data === '[DONE]') break;

          try {
            const parsed = JSON.parse(data);
            if (parsed.text) {
              assistantContent += parsed.text;
              setMessages((prev) => {
                const next = [...prev];
                next[next.length - 1] = { role: 'assistant', content: assistantContent };
                return next;
              });
            }
            if (parsed.error) {
              throw new Error(parsed.error);
            }
          } catch (e) {
            // Skip non-JSON lines
            if (e instanceof SyntaxError) continue;
            throw e;
          }
        }
      }
    } catch (error: any) {
      setMessages((prev) => [
        ...prev.filter((m) => !(m.role === 'assistant' && m.content === '')),
        { role: 'assistant', content: `抱歉，发生了错误：${error.message}` },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [messages]);

  return (
    <ChatContext.Provider
      value={{
        messages,
        isOpen,
        isLoading,
        pageContext,
        toggleChat,
        sendMessage,
        setPageContext,
        onAction: onActionRef.current,
        setOnAction,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}
