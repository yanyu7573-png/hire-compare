'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Send, Sparkles, ArrowUpRight, Check, Maximize2, Minimize2 } from 'lucide-react';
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
  const panelRef = useRef<HTMLDivElement>(null);
  // Mirror of pos used during drag/resize to avoid setState on every mousemove
  const posRef = useRef({ x: 0, y: 0, width: 380, height: 520 });

  // Position & size state
  const [pos, setPos] = useState({ x: 0, y: 0, width: 380, height: 520 });
  const [initialized, setInitialized] = useState(false);

  // Animation state — keep panel mounted during exit so transition plays
  const [visible, setVisible] = useState(false);
  const [animOpen, setAnimOpen] = useState(false);

  // Maximize state
  const [isMaximized, setIsMaximized] = useState(false);
  const [sizeAnim, setSizeAnim] = useState(false);
  const preMaximizePos = useRef({ x: 0, y: 0, width: 380, height: 520 });

  // Zoom/scale state (60% – 100%)
  const [panelScale, setPanelScale] = useState(1);
  function zoomOut() { setPanelScale((p) => Math.max(0.6, parseFloat((p - 0.1).toFixed(1)))); }
  function zoomIn()  { setPanelScale((p) => Math.min(1.0, parseFloat((p + 0.1).toFixed(1)))); }

  // Drag state refs
  const dragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  // Resize state refs
  const resizing = useRef(false);
  const resizeStart = useRef({ mouseX: 0, mouseY: 0, panelX: 0, panelY: 0, panelW: 0, panelH: 0 });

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

  // Keep posRef in sync so drag/resize handlers always see latest values
  useEffect(() => { posRef.current = pos; }, [pos]);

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

  // --- Drag logic (DOM-direct during drag, sync React state on mouseup) ---
  const handleDragStart = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging.current = true;
    dragOffset.current = {
      x: e.clientX - posRef.current.x,
      y: e.clientY - posRef.current.y,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!dragging.current) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const x = clamp(ev.clientX - dragOffset.current.x, 0, vw - posRef.current.width);
      const y = clamp(ev.clientY - dragOffset.current.y, 0, vh - posRef.current.height);
      posRef.current = { ...posRef.current, x, y };
      if (panelRef.current) {
        panelRef.current.style.left = `${x}px`;
        panelRef.current.style.top = `${y}px`;
      }
    }

    function onMouseUp() {
      dragging.current = false;
      setPos(posRef.current); // sync React state once
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, []);

  // --- Resize logic — supports all 8 directions (DOM-direct, sync on mouseup) ---
  const handleResizeStart = useCallback((e: React.MouseEvent, dir: string) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    resizing.current = true;
    resizeStart.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      panelX: posRef.current.x,
      panelY: posRef.current.y,
      panelW: posRef.current.width,
      panelH: posRef.current.height,
    };

    function onMouseMove(ev: MouseEvent) {
      if (!resizing.current) return;
      const dx = ev.clientX - resizeStart.current.mouseX;
      const dy = ev.clientY - resizeStart.current.mouseY;
      const { panelX, panelY, panelW, panelH } = resizeStart.current;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      let x = panelX, y = panelY, w = panelW, h = panelH;

      if (dir.includes('e')) w = clamp(panelW + dx, MIN_WIDTH, vw - panelX);
      if (dir.includes('s')) h = clamp(panelH + dy, MIN_HEIGHT, vh - panelY);
      if (dir.includes('w')) { w = clamp(panelW - dx, MIN_WIDTH, panelX + panelW); x = panelX + panelW - w; }
      if (dir.includes('n')) { h = clamp(panelH - dy, MIN_HEIGHT, panelY + panelH); y = panelY + panelH - h; }

      posRef.current = { x, y, width: w, height: h };
      if (panelRef.current) {
        panelRef.current.style.left   = `${x}px`;
        panelRef.current.style.top    = `${y}px`;
        panelRef.current.style.width  = `${w}px`;
        panelRef.current.style.height = `${h}px`;
      }
    }

    function onMouseUp() {
      resizing.current = false;
      setPos(posRef.current);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    }

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, []);

  function toggleMaximize() {
    setSizeAnim(true);
    setTimeout(() => setSizeAnim(false), 300);
    if (isMaximized) {
      setPos(preMaximizePos.current);
      setIsMaximized(false);
    } else {
      preMaximizePos.current = { ...posRef.current };
      const maxW = Math.min(720, window.innerWidth - 48);
      const maxH = Math.min(720, window.innerHeight - 48);
      setPos({
        x: Math.round((window.innerWidth - maxW) / 2),
        y: Math.round((window.innerHeight - maxH) / 2),
        width: maxW,
        height: maxH,
      });
      setIsMaximized(true);
    }
  }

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
      ref={panelRef}
      className={`fixed z-50 flex flex-col rounded-2xl bg-white border border-gray-200 shadow-2xl overflow-hidden transition-[opacity,transform] duration-200 ease-out origin-bottom-left ${
        animOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-3'
      }`}
      style={{
        left: pos.x,
        top: pos.y,
        width: pos.width,
        height: pos.height,
        transform: `scale(${panelScale})`,
        transformOrigin: 'top left',
        ...(sizeAnim && {
          transition: 'left 0.25s ease, top 0.25s ease, width 0.25s ease, height 0.25s ease, opacity 0.2s ease, transform 0.2s ease',
        }),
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
        <div className="flex items-center gap-1">
          {/* Zoom controls */}
          <div className="flex items-center gap-0.5 bg-white/10 rounded-full px-1.5 py-0.5 mr-1">
            <button
              onClick={zoomOut}
              disabled={panelScale <= 0.6}
              aria-label="缩小"
              className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white/20 transition-colors disabled:opacity-30 text-xs font-bold leading-none"
            >
              −
            </button>
            <span className="text-[11px] w-7 text-center select-none tabular-nums">
              {Math.round(panelScale * 100)}%
            </span>
            <button
              onClick={zoomIn}
              disabled={panelScale >= 1.0}
              aria-label="放大"
              className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white/20 transition-colors disabled:opacity-30 text-xs font-bold leading-none"
            >
              +
            </button>
          </div>
          <button
            onClick={toggleMaximize}
            aria-label={isMaximized ? '还原' : '最大化'}
            className="rounded-full p-1 hover:bg-white/20 transition-colors"
          >
            {isMaximized ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            onClick={toggleChat}
            aria-label="关闭对话"
            className="rounded-full p-1 hover:bg-white/20 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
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

      {/* Resize handles — 4 edges + 4 corners (all DOM-direct, no re-render during drag) */}
      {/* Edges */}
      <div onMouseDown={(e) => handleResizeStart(e, 'n')}  style={{ touchAction: 'none' }} className="absolute top-0    left-3  right-3  h-1.5 cursor-ns-resize   z-10" />
      <div onMouseDown={(e) => handleResizeStart(e, 's')}  style={{ touchAction: 'none' }} className="absolute bottom-0 left-3  right-3  h-1.5 cursor-ns-resize   z-10" />
      <div onMouseDown={(e) => handleResizeStart(e, 'e')}  style={{ touchAction: 'none' }} className="absolute top-3  bottom-3 right-0  w-1.5 cursor-ew-resize   z-10" />
      <div onMouseDown={(e) => handleResizeStart(e, 'w')}  style={{ touchAction: 'none' }} className="absolute top-3  bottom-3 left-0   w-1.5 cursor-ew-resize   z-10" />
      {/* Corners */}
      <div onMouseDown={(e) => handleResizeStart(e, 'nw')} style={{ touchAction: 'none' }} className="absolute top-0    left-0   w-3   h-3   cursor-nwse-resize  z-20" />
      <div onMouseDown={(e) => handleResizeStart(e, 'ne')} style={{ touchAction: 'none' }} className="absolute top-0    right-0  w-3   h-3   cursor-nesw-resize  z-20" />
      <div onMouseDown={(e) => handleResizeStart(e, 'sw')} style={{ touchAction: 'none' }} className="absolute bottom-0 left-0   w-3   h-3   cursor-nesw-resize  z-20" />
      <div onMouseDown={(e) => handleResizeStart(e, 'se')} style={{ touchAction: 'none' }} className="absolute bottom-0 right-0  w-3   h-3   cursor-nwse-resize  z-20" />
    </div>
  );
}
