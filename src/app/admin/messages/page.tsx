import { redirect } from 'next/navigation';
import { MessagesInbox } from '@/components/chat/MessagesInbox';
import { PageHeading } from '@/components/admin/shared';
import { getSessionUser } from '@/lib/auth/session';
import { chatService } from '@/modules/chat/chat.service';

export const dynamic = 'force-dynamic';

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ threadId?: string }>;
}) {
  const user = await getSessionUser();
  if (user?.role !== 'ADMIN') redirect('/admin/moderation');

  const sp = await searchParams;
  const threads = await chatService.listThreads(user.userId, user.role);

  return (
    <>
      <PageHeading
        title="Tin nhắn hỗ trợ"
        description="Trao đổi trực tiếp với người mua và người bán về đơn hàng, khiếu nại hoặc hỗ trợ tài khoản."
      />
      <MessagesInbox
        initialThreads={threads}
        currentUserId={user.userId}
        initialThreadId={sp.threadId}
        mode="ADMIN"
      />
    </>
  );
}
