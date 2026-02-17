'use client';

import { ChatProvider } from './chat-context';
import { ChatPanel } from './chat-panel';
import { ChatFab } from './chat-fab';

export function ChatWrapper({ children }: { children: React.ReactNode }) {
  return (
    <ChatProvider>
      {children}
      <ChatFab />
      <ChatPanel />
    </ChatProvider>
  );
}
