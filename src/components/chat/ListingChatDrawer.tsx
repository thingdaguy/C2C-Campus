'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MessageCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ChatThreadSummary } from '@/modules/chat/chat.schema';
import { ChatBox } from './ChatBox';

interface ListingChatDrawerProps {
  listingId?: string;
  listingSlug?: string;
  sellerId?: string;
  loginNextPath?: string;
  buttonLabel?: string;
  buttonClassName?: string;
  currentUserId: string | null;
}

export function ListingChatDrawer({
  listingId,
  listingSlug,
  sellerId,
  loginNextPath,
  buttonLabel = 'Nhắn tin với người bán',
  buttonClassName = 'w-full',
  currentUserId,
}: ListingChatDrawerProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [thread, setThread] = useState<ChatThreadSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleOpenChat() {
    if (!currentUserId) {
      setError('Vui lòng đăng nhập tài khoản sinh viên để nhắn tin.');
      return;
    }
    if (thread) {
      setOpen(true);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload = sellerId
        ? { type: 'DIRECT', partnerId: sellerId, ...(listingId ? { listingId } : {}) }
        : { listingId };
      const res = await fetch('/api/chat/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể mở hội thoại.');
        return;
      }
      setThread(json.data.thread);
      setOpen(true);
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={buttonClassName}
        disabled={loading}
        onClick={() => void handleOpenChat()}
      >
        <MessageCircle size={16} />
        <span>{loading ? 'Đang mở hộp thoại…' : buttonLabel}</span>
      </Button>

      {error && (
        <p className="rounded-xl border border-brand-border bg-canvas px-3 py-2 text-xs text-ink-secondary">
          {error}{' '}
          {!currentUserId && (
            <Link
              href={`/login?next=${encodeURIComponent(
                loginNextPath ?? (listingSlug ? `/listings/${listingSlug}` : '/'),
              )}`}
              className="font-semibold text-brand underline"
            >
              Đăng nhập ngay
            </Link>
          )}
        </p>
      )}

      {open && thread && currentUserId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hộp chat với người bán"
          className="fixed inset-0 z-50 flex items-end justify-end bg-foreground/35 p-0 backdrop-blur-[1px] sm:p-5"
        >
          <div className="w-full max-w-md overflow-hidden rounded-t-2xl bg-surface shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-brand-border px-4 py-3">
              <span className="text-sm font-semibold text-foreground">
                Trao đổi trực tiếp
              </span>
              <div className="flex items-center gap-3">
                <Link
                  href="/messages"
                  className="text-xs font-medium text-brand hover:underline"
                >
                  Mở hộp thư
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng hộp chat"
                  className="rounded-lg p-1.5 text-ink-secondary hover:bg-canvas hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="p-3">
              <ChatBox
                thread={thread}
                currentUserId={currentUserId}
                heightClass="h-[440px]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
