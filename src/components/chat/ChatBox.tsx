'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type {
  ChatMessageItem,
  ChatThreadSummary,
} from '@/modules/chat/chat.schema';

interface ChatBoxProps {
  thread: ChatThreadSummary;
  currentUserId: string;
  onMessageSent?: (msg: ChatMessageItem) => void;
  heightClass?: string;
}

const QUICK_REPLIES = [
  'Món này còn không bạn?',
  'Chiều nay gặp ở Thư viện được không?',
];

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso));
}

export function ChatBox({
  thread,
  currentUserId,
  onMessageSent,
  heightClass = 'h-[420px]',
}: ChatBoxProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const partner =
    thread.buyerId === currentUserId ? thread.seller : thread.buyer;

  useEffect(() => {
    let active = true;

    async function fetchMessages(initial = false) {
      if (!initial && document.visibilityState !== 'visible') return;
      try {
        const res = await fetch(`/api/chat/threads/${thread.id}/messages`, {
          cache: 'no-store',
        });
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json.ok) {
          if (initial) {
            setError(json.error?.message ?? 'Không thể tải tin nhắn.');
          }
          return;
        }
        setMessages(json.data.messages ?? []);
        setError(null);
      } catch {
        if (active && initial) setError('Không thể kết nối máy chủ.');
      } finally {
        if (active && initial) setLoading(false);
      }
    }

    void fetchMessages(true);
    const timer = setInterval(() => {
      void fetchMessages(false);
    }, 3500);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [thread.id]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  async function submitContent(content: string) {
    const trimmed = content.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/chat/threads/${thread.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể gửi tin nhắn.');
        return;
      }
      const created: ChatMessageItem = json.data.message;
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created],
      );
      setText('');
      onMessageSent?.(created);
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border border-brand-border bg-surface ${heightClass}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-brand-border bg-canvas px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {partner.fullName}
          </p>
          <p className="truncate text-xs text-brand-muted">
            {partner.faculty} · MSSV {partner.studentCode}
          </p>
        </div>
        {thread.listing ? (
          <Link
            href={`/listings/${thread.listing.slug}`}
            className="max-w-48 truncate rounded-lg border border-brand-border bg-surface px-2.5 py-1.5 text-xs font-medium text-brand hover:bg-brand-soft"
          >
            {thread.listing.title}
          </Link>
        ) : thread.order ? (
          <span className="max-w-48 truncate rounded-lg border border-brand-border bg-surface px-2.5 py-1.5 font-mono text-xs font-medium text-brand">
            Đơn {thread.order.orderCode}
          </span>
        ) : (
          <span className="rounded-lg border border-brand-border bg-surface px-2.5 py-1.5 text-xs font-medium text-brand">
            Hỗ trợ CampusC2C
          </span>
        )}
      </div>

      {thread.order &&
        thread.order.status === 'MEETUP_SET' &&
        thread.order.sellerConfirmedAt &&
        thread.order.payment?.method === 'VIETQR' &&
        currentUserId === thread.buyerId && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand/25 bg-brand-soft/65 px-4 py-2.5 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-foreground">
                Người bán đã tạo mã VietQR cho đơn {thread.order.orderCode}
              </p>
              <p className="text-[11px] text-ink-secondary">
                Số tiền:{' '}
                <strong className="font-semibold text-foreground tabular-nums">
                  {thread.order.payment.amount.toLocaleString('vi-VN')} ₫
                </strong>{' '}
                · Nội dung CK: <code>CAMPUS {thread.order.orderCode}</code>
              </p>
            </div>
            <Link
              href="/account?tab=orders"
              className="shrink-0 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-surface hover:bg-brand-hover"
            >
              Mở mã VietQR thanh toán
            </Link>
          </div>
        )}

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {loading ? (
          <p className="py-8 text-center text-xs text-brand-muted">
            Đang tải cuộc trò chuyện…
          </p>
        ) : messages.length === 0 ? (
          <div className="space-y-3 py-6 text-center">
            <p className="text-xs text-brand-muted">
              Chưa có tin nhắn. Bắt đầu hỏi về tình trạng hoặc điểm hẹn nhé.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {QUICK_REPLIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void submitContent(q)}
                  className="rounded-full border border-brand-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-brand hover:text-brand"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.senderId === currentUserId;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    mine
                      ? 'rounded-br-sm bg-brand text-surface'
                      : 'rounded-bl-sm border border-brand-border bg-canvas text-foreground'
                  }`}
                >
                  {m.content}
                </div>
                <span className="mt-1 px-1 text-[10.5px] text-brand-muted tabular-nums">
                  {formatTime(m.createdAt)}
                </span>
              </div>
            );
          })
        )}
      </div>

      {error && (
        <p role="alert" className="border-t border-danger/20 bg-danger-soft px-4 py-2 text-xs text-danger">
          {error}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitContent(text);
        }}
        className="flex items-center gap-2 border-t border-brand-border bg-surface p-3"
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nhập tin nhắn hẹn gặp hoặc hỏi thêm…"
          maxLength={1000}
          aria-label="Nội dung tin nhắn"
          className="flex-1 text-sm"
        />
        <Button type="submit" disabled={sending || !text.trim()} size="md">
          <Send size={15} />
          <span>Gửi</span>
        </Button>
      </form>
    </div>
  );
}
