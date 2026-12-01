import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2, MessageSquare, RotateCcw, Send, X } from 'lucide-react';
import { DecorTableRecord } from '../types';
import { useAuth } from '../context/AuthContext';
import { ATELIER_EASE } from './MotionPrimitives';

export interface ChatTurn {
  id: string;
  role: 'user' | 'model';
  content: string;
  model?: string;
}

interface AtelierChatWidgetProps {
  records: DecorTableRecord[];
  selectedZone: string;
}

const STARTER_PROMPTS = [
  'How should we condition scarlet poppies before placing?',
  'Summarize today’s shift tally & items needing attention',
  'Suggest spacing for 16 tapers across a 420cm runner',
];

const MODEL_OPTIONS = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { id: 'gemini-3.1-flash-lite', label: 'Flash Lite' },
] as const;

export function AtelierChatWidget({ records, selectedZone }: AtelierChatWidgetProps) {
  const { user, getAuthHeaders } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState<string>('gemini-4-hydrogen');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/chat/history', { headers });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      } catch {
        // Keep current thread
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, getAuthHeaders]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const tableContext = useMemo(() => {
    const active = records.slice(0, 8).map((r) => {
      const piecesCount =
        r.pieces.linens +
        r.pieces.chargers +
        r.pieces.tapers +
        r.pieces.vessels +
        r.pieces.stemware;
      return `${r.tableCode} (${r.zone}, status=${r.status}, lead=${r.leadWorker}, stems=${r.stemCount}, pieces=${piecesCount}, damaged=${r.damagedCount}, note="${r.notes}")`;
    });
    return `Selected Zone: ${selectedZone}\n${active.join('\n')}`;
  }, [records, selectedZone]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setErrorMsg(null);
    const userTurn: ChatTurn = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          model,
          tableContext,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not reach Atelier Assistant.');
      }

      const modelTurn: ChatTurn = {
        id: `model-${Date.now()}`,
        role: 'model',
        content: data.reply,
        model: data.model,
      };
      setMessages((prev) => [...prev, modelTurn]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleClear = async () => {
    setErrorMsg(null);
    setMessages([]);
    if (user) {
      try {
        const headers = await getAuthHeaders();
        await fetch('/api/chat/history', {
          method: 'DELETE',
          headers,
        });
      } catch {
        // Ignore clear error
      }
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end">
      <AnimatePresence>
        {open && (
          <motion.aside
            aria-label="Atelier Assistant Chat"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.24, ease: ATELIER_EASE }}
            className="mb-3 w-[min(410px,calc(100vw-2.25rem))] h-[520px] max-h-[75vh] bg-[#FAF8F4] border border-[#1A1916]/14 rounded-2xl shadow-xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-3.5 bg-[#F2EFE8] border-b border-[#1A1916]/10 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-[#C43C32]">Atelier Floor Guide</p>
                <h3 className="font-serif text-xl font-semibold text-[#1A1916] leading-tight">
                  Floral &amp; Table Assistant
                </h3>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Assistant model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="px-2 py-1 rounded-md bg-white border border-[#1A1916]/12 font-mono text-[11px] text-[#1A1916] focus:outline-none focus:border-[#C43C32]"
                >
                  {MODEL_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>

                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClear}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                    className="p-1.5 rounded-lg text-[#635E54] hover:text-[#1A1916] hover:bg-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close assistant"
                  className="p-1.5 rounded-lg text-[#635E54] hover:text-[#1A1916] hover:bg-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Message Thread */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <p className="text-xs text-[#635E54] leading-relaxed">
                    Ask about poppy conditioning, runner proportions, candle safety spacing, or a
                    quick summary of today&apos;s verified tables.
                  </p>
                  <div className="space-y-2">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="w-full text-left px-3.5 py-2.5 rounded-lg bg-white border border-[#1A1916]/10 hover:border-[#C43C32]/50 text-xs text-[#1A1916] transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[86%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                          isUser
                            ? 'bg-[#1A1916] text-[#FAF8F4]'
                            : 'bg-white border border-[#1A1916]/10 text-[#1A1916]'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  );
                })
              )}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-[#635E54]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C43C32]" />
                  <span>Preparing notes...</span>
                </div>
              )}

              {errorMsg && (
                <div className="px-3 py-2 rounded-lg bg-[#B42F25]/8 border border-[#B42F25]/25 text-xs text-[#B42F25]">
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="p-3 bg-[#F2EFE8] border-t border-[#1A1916]/10 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about floral stems, linens, or table checks..."
                className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#1A1916]/12 text-xs text-[#1A1916] placeholder:text-[#8E887E] focus:outline-none focus:border-[#C43C32]"
              />
              <button
                type="submit"
                disabled={!input.trim() || sending}
                aria-label="Send message"
                className="p-2 rounded-lg bg-[#1A1916] hover:bg-[#C43C32] disabled:opacity-45 text-[#FAF8F4] transition-colors shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1A1916] hover:bg-[#C43C32] text-[#FAF8F4] text-xs font-medium shadow-md border border-white/10 transition-colors cursor-pointer"
      >
        <MessageSquare className="w-4 h-4" />
        <span>{open ? 'Hide Assistant' : 'Atelier Assistant'}</span>
      </button>
    </div>
  );
}
