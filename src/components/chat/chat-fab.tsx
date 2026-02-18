'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { MessageCircle } from 'lucide-react';
import { useChatContext } from './chat-context';

const SIZE = 48;
const CLICK_THRESHOLD = 5;

export function ChatFab() {
  const { isOpen, toggleChat } = useChatContext();
  const [pos, setPos] = useState({ x: 24, y: 0 });
  const [initialized, setInitialized] = useState(false);
  const dragging = useRef(false);
  const offset = useRef({ x: 0, y: 0 });
  const totalMoved = useRef(0);

  // Initialize position after mount (need window dimensions)
  useEffect(() => {
    if (!initialized) {
      setPos({ x: 24, y: window.innerHeight - SIZE - 24 });
      setInitialized(true);
    }
  }, [initialized]);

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

  // Hide when chat panel is open
  if (isOpen) return null;

  return (
    <button
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      aria-label="打开 AI 对话助手"
      className="fixed z-50 flex items-center justify-center rounded-full shadow-lg hover:shadow-xl transition-shadow select-none"
      style={{
        left: pos.x,
        top: pos.y,
        width: SIZE,
        height: SIZE,
        background: 'linear-gradient(135deg, #3b82f6, #2563eb)',
        touchAction: 'none',
      }}
    >
      <MessageCircle className="h-5 w-5 text-white" />
    </button>
  );
}
