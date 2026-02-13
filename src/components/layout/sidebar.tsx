'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { FolderOpen, Settings, CreditCard, Menu, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';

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
      <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center shadow-sm">
        <Sparkles className="h-4 w-4 text-white" />
      </div>
      <span className="text-base font-bold tracking-tight text-gray-900">HireCompare</span>
    </Link>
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
      <div className="px-4 py-4 border-t border-gray-100">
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
      </SheetContent>
    </Sheet>
  );
}
