'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MessageCircle, Search } from 'lucide-react';
import type {
  ChatMessageItem,
  ChatThreadSummary,
} from '@/modules/chat/chat.schema';
import { ChatBox } from './ChatBox';

interface MessagesInboxProps {
  initialThreads: ChatThreadSummary[];
  currentUserId: string;
  initialThreadId?: string;
  mode?: 'STUDENT' | 'ADMIN';
}

export function MessagesInbox({
  initialThreads,
  currentUserId,
  initialThreadId,
  mode = 'STUDENT',
}: MessagesInboxProps) {
  const [threads, setThreads] = useState<ChatThreadSummary[]>(initialThreads);
  const [activeId, setActiveId] = useState<string>(
    initialThreadId || initialThreads[0]?.id || '',
  );
  const [query, setQuery] = useState('');

  const filtered = threads.filter((t) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const partner = t.buyerId === currentUserId ? t.seller : t.buyer;
    return (
      partner.fullName.toLowerCase().includes(q) ||
      (t.listing?.title ?? '').toLowerCase().includes(q) ||
      (t.order?.orderCode ?? '').toLowerCase().includes(q)
    );
  });

  const activeThread = threads.find((t) => t.id === activeId) ?? null;

  function handleMessageSent(msg: ChatMessageItem) {
    setThreads((prev) =>
      prev
        .map((t) =>
          t.id === msg.threadId
            ? {
                ...t,
                lastMessageAt: msg.createdAt,
                lastMessage: {
                  id: msg.id,
                  senderId: msg.senderId,
                  content: msg.content,
                  createdAt: msg.createdAt,
                },
              }
            : t,
        )
        .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
    );
  }

  if (threads.length === 0) {
    return (
      <div className="rounded-2xl border border-brand-border bg-surface p-10 text-center">
        <MessageCircle className="mx-auto text-brand-muted" size={32} />
        <h2 className="mt-4 text-lg font-semibold text-foreground">
          Chưa có cuộc trò chuyện nào
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
          {mode === 'ADMIN'
            ? 'Chưa có yêu cầu hỗ trợ hoặc khiếu nại nào cần phản hồi. Bạn có thể mở chat trực tiếp từ trang chi tiết đơn hàng.'
            : 'Mở một tin đăng bạn quan tâm và bấm “Nhắn tin với người bán” để hẹn xem đồ hoặc thương lượng điểm trao đổi.'}
        </p>
        <Link
          href={mode === 'ADMIN' ? '/admin/orders' : '/'}
          className="mt-5 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-surface"
        >
          {mode === 'ADMIN' ? 'Xem danh sách đơn hàng' : 'Khám phá tin đăng'}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <section className="flex flex-col overflow-hidden rounded-2xl border border-brand-border bg-surface">
        <div className="border-b border-brand-border p-3">
          <div className="relative flex items-center">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 text-brand-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm người hoặc sản phẩm…"
              aria-label="Tìm cuộc trò chuyện"
              className="h-10 w-full rounded-xl border border-brand-border bg-canvas pl-9 pr-3 text-xs"
            />
          </div>
        </div>
        <div className="max-h-[480px] divide-y divide-brand-border overflow-y-auto">
          {filtered.map((t) => {
            const partner =
              t.buyerId === currentUserId ? t.seller : t.buyer;
            const isActive = t.id === activeThread?.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveId(t.id)}
                className={`flex w-full items-start gap-3 p-4 text-left transition-colors ${
                  isActive ? 'bg-brand-soft/60' : 'hover:bg-canvas'
                }`}
              >
                {t.listing?.imageUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={t.listing.imageUrl}
                    alt=""
                    width={44}
                    height={44}
                    className="size-11 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {partner.fullName}
                    </p>
                    <span className="shrink-0 text-[10.5px] text-brand-muted">
                      {partner.faculty}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-brand">
                    {t.listing?.title ??
                      (t.order
                        ? `Hỗ trợ đơn ${t.order.orderCode}`
                        : 'Hỗ trợ CampusC2C')}
                  </p>
                  <p className="mt-1 truncate text-xs text-ink-secondary">
                    {t.lastMessage
                      ? t.lastMessage.content
                      : 'Chưa có tin nhắn nào'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="min-w-0">
        {activeThread ? (
          <ChatBox
            key={activeThread.id}
            thread={activeThread}
            currentUserId={currentUserId}
            onMessageSent={handleMessageSent}
            heightClass="h-[540px]"
          />
        ) : (
          <div className="flex h-[540px] items-center justify-center rounded-2xl border border-brand-border bg-surface text-sm text-brand-muted">
            Chọn một cuộc trò chuyện để xem tin nhắn.
          </div>
        )}
      </section>
    </div>
  );
}
