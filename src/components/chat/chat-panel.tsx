'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Send, Sparkles, ArrowUpRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useChatContext } from './chat-context';
import { usePlanCheck } from '@/hooks/use-plan-check';
import ReactMarkdown from 'react-markdown';
import Link from 'next/link';

const MIN_WIDTH = 320;
const MIN_HEIGHT = 360;

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

function parseActions(content: string): { text: string; actions: { type: string; payload: any }[] } {
  const actions: { type: string; payload: any }[] = [];
  const text = content.replace(
    /\[ACTION:(\w+)\]\s*\n([\s\S]*?)\n\[\/ACTION\]/g,
    (_, type, json) => {
      try {
        actions.push({ type, payload: JSON.parse(json.trim()) });
      } catch {
        // Invalid JSON, skip
      }
      return '';
    }
  );
  return { text: text.trim(), actions };
}

function ActionButtons({ actions, onAction }: {
  actions: { type: string; payload: any }[];
  onAction?: (type: string, payload: any) => void;
}) {
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const allApplied = actions.length > 0 && actions.every((a) => applied.has(a.type));

  const labels: Record<string, string> = {
    update_jd: '应用 JD 修改',
    update_dimensions: '应用维度修改',
    update_weights: '应用权重修改',
  };

  function handleApply(action: { type: string; payload: any }) {
    onAction?.(action.type, action.payload);
    setApplied((prev) => new Set(prev).add(action.type));
  }

  function handleApplyAll() {
    // Apply all actions in order: dimensions first, then weights, then JD
    const order = ['update_dimensions', 'update_weights', 'update_jd'];
    const sorted = [...actions].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
    for (const action of sorted) {
      onAction?.(action.type, action.payload);
    }
    setApplied(new Set(actions.map((a) => a.type)));
  }

  if (actions.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {actions.length > 1 && !allApplied && (
        <button
          onClick={handleApplyAll}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-gradient-to-r from-green-500 to-green-600 rounded-lg hover:from-green-600 hover:to-green-700 transition-all shadow-sm"
        >
          <Sparkles className="h-3 w-3" />
          一键应用全部
        </button>
      )}
      {actions.map((action) => {
        const done = applied.has(action.type);
        return (
          <button
            key={action.type}
            onClick={() => !done && handleApply(action)}
            disabled={done}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all shadow-sm ${
              done
                ? 'bg-gray-100 text-gray-400 cursor-default'
                : 'text-white bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700'
            }`}
          >
            {done ? (
              <Check className="h-3 w-3" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            {done ? '已应用' : (labels[action.type] || '应用建议')}
          </button>
        );
      })}
    </div>
  );
}

function ChatMessage({ message, onAction }: {
  message: { role: 'user' | 'assistant'; content: string };
  onAction?: (type: string, payload: any) => void;
}) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div className="flex justify-end mb-3">
        <div className="max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5 bg-blue-500 text-white text-sm">
          {message.content}
        </div>
      </div>
    );
  }

  const { text, actions } = parseActions(message.content);

  return (
    <div className="flex justify-start mb-3">
      <div className="max-w-[85%] rounded-2xl rounded-bl-md px-3.5 py-2.5 bg-gray-100 text-gray-800 text-sm">
        <div className="prose prose-sm prose-gray max-w-none [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1 [&_li]:my-0.5 [&_pre]:my-1 [&_code]:text-xs [&_pre]:bg-gray-200 [&_pre]:rounded-lg [&_pre]:p-2">
          <ReactMarkdown>{text}</ReactMarkdown>
        </div>
        <ActionButtons actions={actions} onAction={onAction} />
      </div>
    </div>
  );
}

export function ChatPanel() {
  const { messages, isOpen, isLoading, inputHint, clearHint, toggleChat, sendMessage, onAction } = useChatContext();
  const { canChat, loading: planLoading } = usePlanCheck();
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hintAppliedRef = useRef('');

  // Position & size state
  const [pos, setPos] = useState({ x: 0, y: 0, width: 380, height: 520 });
  const [initialized, setInitialized] = useState(false);

  // Animation state — keep panel mounted during exit so transition plays
  const [visible, setVisible] = useState(false);
  const [animOpen, setAnimOpen] = useState(false);

  // Drag state refs
  const dragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  // Resize state refs
  const resizing = useRef(false);
  const resizeStart = useRef({ x: 0, y: 0, width: 0, height: 0 });

  // Drive enter/exit animations — delay unmount so the exit transition plays
  useEffect(() => {
    if (isOpen) {
      setVisible(true);
      requestAnimationFrame(() => setAnimOpen(true));
    } else {
      setAnimOpen(false);
      const t = setTimeout(() => setVisible(false), 200);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  // Initialize position to bottom-left on first open
  useEffect(() => {
    if (isOpen && !initialized) {
      setPos({
        x: 24,
        y: window.innerHeight - 520 - 24,
        width: 380,
        height: 520,
      });
      setInitialized(true);
    }
  }, [isOpen, initialized]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Apply hint to input when chat opens with a hint
  useEffect(() => {
    if (isOpen && inputHint && inputHint !== hintAppliedRef.current) {
      setInput(inputHint);
      hintAppliedRef.current = inputHint;
      clearHint();
      setTimeout(() => {
        inputRef.current?.focus();
        // Move cursor to end
        if (inputRef.current) {
          inputRef.current.selectionStart = inputRef.current.value.length;
          inputRef.current.selectionEnd = inputRef.current.value.length;
        }
      }, 150);
    }
  }, [isOpen, inputHint, clearHint]);

  // --- Drag logic ---
  const handleDragStart = useCallback((e: React.MouseEvent) => {
    // Only left button
    if (e.button !== 0) return;
    e.preventDefault();
    dragging.current = true;
    dragOffset.current = {
      x: e.clientX - pos.x,
      y: e.clientY - pos.y,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!dragging.current) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setPos((prev) => ({
        ...prev,
        x: clamp(ev.clientX - dragOffset.current.x, 0, vw - prev.width),
        y: clamp(ev.clientY - dragOffset.current.y, 0, vh - prev.height),
      }));
    }

    function onMouseUp() {
      dragging.current = false;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [pos.x, pos.y]);

  // --- Resize logic ---
  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    resizing.current = true;
    resizeStart.current = {
      x: e.clientX,
      y: e.clientY,
      width: pos.width,
      height: pos.height,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!resizing.current) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dx = ev.clientX - resizeStart.current.x;
      const dy = ev.clientY - resizeStart.current.y;
      setPos((prev) => {
        const newWidth = clamp(resizeStart.current.width + dx, MIN_WIDTH, vw - prev.x);
        const newHeight = clamp(resizeStart.current.height + dy, MIN_HEIGHT, vh - prev.y);
        return { ...prev, width: newWidth, height: newHeight };
      });
    }

    function onMouseUp() {
      resizing.current = false;
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [pos.width, pos.height]);

  async function handleSend() {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput('');
    await sendMessage(text);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  if (planLoading) return null;
  if (!visible) return null;

  return (
    <div
      className={`fixed z-50 flex flex-col rounded-2xl bg-white border border-gray-200 shadow-2xl overflow-hidden transition-all duration-200 ease-out origin-bottom-left ${
        animOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-3'
      }`}
      style={{
        left: pos.x,
        top: pos.y,
        width: pos.width,
        height: pos.height,
      }}
    >
      {/* Header - draggable */}
      <div
        onMouseDown={handleDragStart}
        className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white cursor-move select-none"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" />
          <span className="font-medium text-sm">AI 招聘助手</span>
        </div>
        <button
          onClick={toggleChat}
          aria-label="关闭对话"
          className="rounded-full p-1 hover:bg-white/20 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!canChat ? (
        /* Upgrade prompt for free users */
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-r from-blue-50 to-blue-100 flex items-center justify-center mb-4">
            <Sparkles className="h-8 w-8 text-blue-500" />
          </div>
          <h3 className="font-semibold text-gray-900 mb-2">AI 对话助手</h3>
          <p className="text-sm text-gray-500 mb-4">
            升级到专业版或企业版即可使用 AI 对话助手，帮你分析候选人、回答招聘相关问题。
          </p>
          <Link href="/billing">
            <Button size="sm" className="gap-1.5">
              <ArrowUpRight className="h-3.5 w-3.5" />
              查看套餐
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {/* Messages area */}
          <div className="flex-1 overflow-y-auto px-4 py-3">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center text-gray-400">
                <Sparkles className="h-8 w-8 mb-2 text-gray-300" />
                <p className="text-sm">你好！我是你的 AI 招聘助手。</p>
                <p className="text-xs mt-1 mb-3">试试问我：</p>
                <div className="flex flex-wrap gap-1.5 justify-center max-w-[280px]">
                  {['帮我优化 JD', '推荐评分维度', '分析候选人优劣势', '建议面试问题'].map((chip) => (
                    <button
                      key={chip}
                      onClick={() => { setInput(''); sendMessage(chip); }}
                      className="px-3 py-1.5 text-xs rounded-full border border-blue-200 text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <ChatMessage key={i} message={msg} onAction={onAction} />
            ))}
            {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
              <div className="flex justify-start mb-3">
                <div className="rounded-2xl rounded-bl-md px-3.5 py-2.5 bg-gray-100 text-gray-400 text-sm">
                  <span className="inline-flex gap-1">
                    <span className="animate-bounce">.</span>
                    <span className="animate-bounce" style={{ animationDelay: '0.1s' }}>.</span>
                    <span className="animate-bounce" style={{ animationDelay: '0.2s' }}>.</span>
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input area */}
          <div className="border-t border-gray-100 px-3 py-2">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入消息..."
                rows={1}
                className="flex-1 resize-none rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300 max-h-24"
                style={{ minHeight: '38px' }}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                aria-label="发送消息"
                className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Resize handle - bottom right corner */}
      <div
        onMouseDown={handleResizeStart}
        role="separator"
        aria-label="调整窗口大小"
        className="absolute bottom-0 right-0 w-3 h-3 cursor-nwse-resize"
        style={{ touchAction: 'none' }}
      >
        <svg
          width="8"
          height="8"
          viewBox="0 0 8 8"
          className="absolute bottom-0.5 right-0.5 text-gray-300"
        >
          <path d="M 6 8 L 8 6 M 4 8 L 8 4 M 2 8 L 8 2" stroke="currentColor" strokeWidth="1" />
        </svg>
      </div>
    </div>
  );
}
