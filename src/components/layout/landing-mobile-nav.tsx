'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoIcon } from '@/components/logo';

export function LandingMobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <div className="sm:hidden">
      <button
        onClick={() => setOpen(!open)}
        aria-label={open ? '关闭菜单' : '打开菜单'}
        aria-expanded={open}
        className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {open && (
        <div className="absolute top-16 left-0 right-0 bg-white border-b border-gray-100 shadow-lg px-6 py-4 space-y-3">
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="block text-center py-2.5 text-sm font-medium text-gray-700 hover:text-gray-900 rounded-xl hover:bg-gray-50 transition-colors"
          >
            登录
          </Link>
          <Link href="/register" onClick={() => setOpen(false)} className="block">
            <Button className="w-full bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white shadow-sm">
              免费开始
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
