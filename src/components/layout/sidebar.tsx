'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { FolderOpen, Settings, CreditCard, Menu, MessageCircle } from 'lucide-react';
import { LogoIcon } from '@/components/logo';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useChatContext } from '@/components/chat/chat-context';

const navItems = [
  { href: '/projects', label: '招聘项目', icon: FolderOpen },
  { href: '/settings', label: '账号设置', icon: Settings },
  { href: '/billing', label: '订阅管理', icon: CreditCard },
];

function NavLinks({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1 px-3">
      {navItems.map((item) => {
        const isActive = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClose}
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
              isActive
                ? 'bg-gradient-to-r from-blue-50 to-cyan-50 text-blue-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            )}
          >
            <item.icon className={cn('h-4 w-4', isActive ? 'text-blue-600' : '')} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Logo() {
  return (
    <Link href="/projects" className="flex items-center gap-2.5">
      <LogoIcon className="h-8 w-8" />
      <span className="text-base font-bold tracking-tight text-gray-900">HireCompare</span>
    </Link>
  );
}

function ChatButton({ onClose }: { onClose?: () => void }) {
  const { toggleChat } = useChatContext();

  return (
    <button
      onClick={() => {
        toggleChat();
        onClose?.();
      }}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-500 hover:text-blue-700 hover:bg-gradient-to-r hover:from-blue-50 hover:to-cyan-50 transition-all duration-200"
    >
      <MessageCircle className="h-4 w-4" />
      AI 助手
    </button>
  );
}

export function Sidebar() {
  return (
    <aside className="hidden md:flex md:w-60 md:flex-col md:border-r md:border-gray-100 md:bg-[#fafbfc]">
      <div className="flex h-14 items-center px-5">
        <Logo />
      </div>
      <div className="flex-1 py-3">
        <NavLinks />
      </div>
      <div className="px-3 py-3 border-t border-gray-100 space-y-2">
        <ChatButton />
        <p className="text-[11px] text-gray-300 text-center">Powered by Claude AI</p>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-60 p-0">
        <div className="flex h-14 items-center px-5">
          <Logo />
        </div>
        <div className="py-3">
          <NavLinks onClose={() => setOpen(false)} />
        </div>
        <div className="px-3 py-3 border-t border-gray-100">
          <ChatButton onClose={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
