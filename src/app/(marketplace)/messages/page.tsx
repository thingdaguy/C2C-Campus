import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { MessagesInbox } from '@/components/chat/MessagesInbox';
import { isAdminRole } from '@/lib/auth/rbac';
import { getSessionUser } from '@/lib/auth/session';
import { chatService } from '@/modules/chat/chat.service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Tin nhắn trao đổi',
  description: 'Trao đổi trực tiếp với người bán và người mua tại HCMUTE.',
};

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ thread?: string }>;
}) {
  const user = await getSessionUser();
  const { thread } = await searchParams;

  if (!user) {
    return (
      <div className="flex flex-1 flex-col bg-canvas">
        <Navbar activeRoute="messages" />
        <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-12 sm:px-8">
          <div className="rounded-2xl border border-brand-border bg-surface p-8 text-center">
            <h1 className="text-2xl font-semibold text-foreground">
              Đăng nhập để xem tin nhắn
            </h1>
            <p className="mt-2 text-sm text-ink-secondary">
              Chỉ sinh viên đã xác thực tài khoản mới có thể trao đổi trực tiếp
              trên sàn.
            </p>
            <Link
              href="/login?next=/messages"
              className="mt-5 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-surface"
            >
              Đăng nhập ngay
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (isAdminRole(user.role)) {
    redirect('/admin/messages');
  }

  const threads = await chatService.listThreads(user.userId);

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="messages" />
      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-9 sm:px-8"
      >
        <header className="border-b border-brand-border/80 pb-5">
          <h1 className="page-heading text-foreground">Tin nhắn trao đổi</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Hẹn điểm giao nhận, kiểm tra tình trạng giáo trình và thiết bị trước
            khi thanh toán.
          </p>
        </header>
        <MessagesInbox
          initialThreads={threads}
          currentUserId={user.userId}
          initialThreadId={thread}
        />
      </main>
    </div>
  );
}
