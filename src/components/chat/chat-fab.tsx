'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { useChatContext } from './chat-context';

const SIZE = 48;
const CLICK_THRESHOLD = 5;

const PAGE_HINTS: Record<string, { text: string; message: string }> = {
  '/projects/new': { text: '让 AI 帮你写 JD', message: '帮我优化 JD' },
  '/compare': { text: 'AI 帮你分析对比', message: '帮我分析候选人优劣势' },
  '/candidates/': { text: 'AI 分析此候选人', message: '分析这位候选人的优劣势' },
};

function getHintForPath(path: string): { text: string; message: string } | null {
  // Check specific patterns first
  for (const [pattern, hint] of Object.entries(PAGE_HINTS)) {
    if (path.includes(pattern)) return hint;
  }
  // Default for project detail pages
  if (/\/projects\/[^/]+$/.test(path)) {
    return { text: 'AI 优化 JD 和维度', message: '帮我优化 JD' };
  }
  return null;
}

export function ChatFab() {
  const { isOpen, toggleChat, openWithHint, pageContext } = useChatContext();
  const [pos, setPos] = useState({ x: 24, y: 0 });
  const [initialized, setInitialized] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);
  const [fabReady, setFabReady] = useState(false);
  const dragging = useRef(false);
  const offset = useRef({ x: 0, y: 0 });
  const totalMoved = useRef(0);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hint = getHintForPath(pageContext.path);

  // Initialize position after mount
  useEffect(() => {
    if (!initialized) {
      setPos({ x: 24, y: window.innerHeight - SIZE - 24 });
      setInitialized(true);
    }
  }, [initialized]);

  // Fade-in on first mount
  useEffect(() => {
    const t = setTimeout(() => setFabReady(true), 150);
    return () => clearTimeout(t);
  }, []);

  // Show hint after a short delay on relevant pages, dismiss after a while
  useEffect(() => {
    setShowHint(false);
    setHintDismissed(false);
    if (hint && !isOpen) {
      hintTimerRef.current = setTimeout(() => setShowHint(true), 1500);
      return () => {
        if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      };
    }
  }, [pageContext.path, hint, isOpen]);

  const clampPos = useCallback((x: number, y: number) => ({
    x: Math.max(0, Math.min(window.innerWidth - SIZE, x)),
    y: Math.max(0, Math.min(window.innerHeight - SIZE, y)),
  }), []);

  // --- Mouse drag ---
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging.current = true;
    totalMoved.current = 0;
    offset.current = {
      x: e.clientX - pos.x,
      y: e.clientY - pos.y,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!dragging.current) return;
      totalMoved.current += Math.abs(ev.movementX) + Math.abs(ev.movementY);
      setPos(clampPos(ev.clientX - offset.current.x, ev.clientY - offset.current.y));
    }

    function onMouseUp() {
      dragging.current = false;
      if (totalMoved.current < CLICK_THRESHOLD) {
        toggleChat();
      }
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [pos.x, pos.y, toggleChat, clampPos]);

  // --- Touch drag ---
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    dragging.current = true;
    totalMoved.current = 0;
    offset.current = {
      x: touch.clientX - pos.x,
      y: touch.clientY - pos.y,
    };

    function onTouchMove(ev: TouchEvent) {
      if (!dragging.current) return;
      ev.preventDefault();
      const t = ev.touches[0];
      const prevX = pos.x;
      const prevY = pos.y;
      const newX = t.clientX - offset.current.x;
      const newY = t.clientY - offset.current.y;
      totalMoved.current += Math.abs(newX - prevX) + Math.abs(newY - prevY);
      setPos(clampPos(newX, newY));
    }

    function onTouchEnd() {
      dragging.current = false;
      if (totalMoved.current < CLICK_THRESHOLD) {
        toggleChat();
      }
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
    }

    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd);
  }, [pos.x, pos.y, toggleChat, clampPos]);

  const shouldShowHint = showHint && !hintDismissed && hint && !isOpen;

  return (
    <div
      className="fixed z-50 transition-all duration-200 ease-out"
      style={{
        left: pos.x,
        top: pos.y,
        opacity: isOpen ? 0 : (fabReady ? 1 : 0),
        transform: isOpen ? 'scale(0.75)' : (fabReady ? 'scale(1)' : 'scale(0.8)'),
        pointerEvents: isOpen ? 'none' : 'auto',
      }}
    >
      {/* Contextual hint bubble */}
      {shouldShowHint && (
        <div
          className="absolute bottom-full left-0 mb-2 animate-in fade-in slide-in-from-bottom-2 duration-300"
          style={{ width: 'max-content', maxWidth: 220 }}
        >
          <div className="relative bg-white rounded-xl shadow-lg border border-blue-100 px-3 py-2.5">
            <button
              onClick={(e) => { e.stopPropagation(); setHintDismissed(true); }}
              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-gray-200 hover:bg-gray-300 flex items-center justify-center transition-colors"
            >
              <X className="h-2.5 w-2.5 text-gray-500" />
            </button>
            <button
              onClick={() => {
                setHintDismissed(true);
                openWithHint(hint.message);
              }}
              className="flex items-center gap-2 text-left group"
            >
              <span className="text-xs text-gray-600 group-hover:text-blue-600 transition-colors">
                {hint.text}
              </span>
              <span className="text-[10px] text-blue-500 whitespace-nowrap shrink-0 bg-blue-50 px-1.5 py-0.5 rounded-full">
                点击试试
              </span>
            </button>
            {/* Arrow */}
            <div className="absolute -bottom-1 left-4 w-2 h-2 bg-white border-r border-b border-blue-100 rotate-45" />
          </div>
        </div>
      )}

      {/* FAB button */}
      <button
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
        aria-label="打开 AI 对话助手"
        className={`flex items-center justify-center rounded-full shadow-lg hover:shadow-xl transition-all select-none ${
          hint && !hintDismissed ? 'ring-2 ring-blue-300 ring-offset-2' : ''
        }`}
        style={{
          width: SIZE,
          height: SIZE,
          background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
          touchAction: 'none',
        }}
      >
        <MessageCircle className="h-5 w-5 text-white" />
      </button>
    </div>
  );
}
