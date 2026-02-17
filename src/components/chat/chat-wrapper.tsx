'use client';

import { ChatProvider } from './chat-context';
import { ChatPanel } from './chat-panel';

export function ChatWrapper({ children }: { children: React.ReactNode }) {
  return (
    <ChatProvider>
      {children}
      <ChatPanel />
    </ChatProvider>
  );
}
