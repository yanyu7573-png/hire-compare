'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { FolderOpen, Settings, CreditCard, Menu } from 'lucide-react';
import { LogoIcon } from '@/components/logo';
import { useState, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';

const MIN_WIDTH = 60;
const MAX_WIDTH = 320;
const DEFAULT_WIDTH = 240;
const COLLAPSE_THRESHOLD = 120;

const navItems = [
  { href: '/projects', label: '招聘项目', icon: FolderOpen },
  { href: '/settings', label: '账号设置', icon: Settings },
  { href: '/billing', label: '订阅管理', icon: CreditCard },
];

function NavLinks({ collapsed, onClose }: { collapsed?: boolean; onClose?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1 px-3">
      {navItems.map((item) => {
        const isActive = pathname.startsWith(item.href);
        return collapsed ? (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClose}
            title={item.label}
            className={cn(
              'flex items-center justify-center rounded-xl p-2.5 transition-all duration-200',
              isActive
                ? 'bg-gradient-to-r from-blue-50 to-blue-100 text-blue-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
            )}
          >
            <item.icon className={cn('h-5 w-5', isActive ? 'text-blue-600' : '')} />
          </Link>
        ) : (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClose}
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
              isActive
                ? 'bg-gradient-to-r from-blue-50 to-blue-100 text-blue-700 shadow-sm'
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

function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link href="/projects" className="flex items-center gap-2.5">
      <LogoIcon className="h-8 w-8 shrink-0" />
      {!collapsed && (
        <span className="text-base font-bold tracking-tight text-gray-900 whitespace-nowrap overflow-hidden">
          HireCompare
        </span>
      )}
    </Link>
  );
}

export function Sidebar() {
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const dragging = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(0);

  const collapsed = width < COLLAPSE_THRESHOLD;

  const handleDragStart = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging.current = true;
    startX.current = e.clientX;
    startWidth.current = width;

    function onMouseMove(ev: MouseEvent) {
      if (!dragging.current) return;
      const dx = ev.clientX - startX.current;
      const newWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, startWidth.current + dx));
      setWidth(newWidth);
    }

    function onMouseUp() {
      dragging.current = false;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [width]);

  const handleDoubleClick = useCallback(() => {
    setWidth((prev) => (prev < COLLAPSE_THRESHOLD ? DEFAULT_WIDTH : MIN_WIDTH));
  }, []);

  return (
    <aside
      className="hidden md:flex md:flex-col md:border-r md:border-gray-100 md:bg-[#fafbfc] relative select-none"
      style={{ width }}
    >
      <div className="flex h-14 items-center px-5 overflow-hidden">
        <Logo collapsed={collapsed} />
      </div>
      <div className="flex-1 py-3 overflow-hidden">
        <NavLinks collapsed={collapsed} />
      </div>
      <div className="px-3 py-3 border-t border-gray-100">
        {!collapsed && (
          <p className="text-[11px] text-gray-300 text-center">Powered by Claude AI</p>
        )}
      </div>

      {/* Drag handle on right edge */}
      <div
        onMouseDown={handleDragStart}
        onDoubleClick={handleDoubleClick}
        role="separator"
        aria-label="调整侧边栏宽度"
        className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-blue-400 transition-colors z-10"
      />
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
