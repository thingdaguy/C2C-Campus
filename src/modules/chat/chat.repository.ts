import type { Prisma } from '@prisma/client';
import { AppError } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';
import type { ChatMessageItem, ChatThreadSummary } from './chat.schema';

const THREAD_INCLUDE = {
  listing: {
    select: {
      id: true,
      slug: true,
      title: true,
      price: true,
      listingType: true,
      images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { imageUrl: true } },
    },
  },
  order: {
    select: {
      id: true,
      orderCode: true,
      status: true,
    },
  },
  buyer: {
    select: { id: true, fullName: true, studentCode: true, faculty: true },
  },
  seller: {
    select: { id: true, fullName: true, studentCode: true, faculty: true },
  },
  messages: {
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { id: true, senderId: true, content: true, createdAt: true },
  },
} satisfies Prisma.ChatThreadInclude;

type ThreadRow = Prisma.ChatThreadGetPayload<{ include: typeof THREAD_INCLUDE }>;

function toThreadSummary(row: ThreadRow): ChatThreadSummary {
  const last = row.messages[0] ?? null;
  return {
    id: row.id,
    type: row.type,
    listingId: row.listingId,
    orderId: row.orderId,
    buyerId: row.buyerId,
    sellerId: row.sellerId,
    lastMessageAt: row.lastMessageAt.toISOString(),
    listing: row.listing
      ? {
          id: row.listing.id,
          slug: row.listing.slug,
          title: row.listing.title,
          price: row.listing.price,
          listingType: row.listing.listingType,
          imageUrl: row.listing.images[0]?.imageUrl ?? null,
        }
      : null,
    order: row.order
      ? {
          id: row.order.id,
          orderCode: row.order.orderCode,
          status: row.order.status,
        }
      : null,
    buyer: row.buyer,
    seller: row.seller,
    lastMessage: last
      ? {
          id: last.id,
          senderId: last.senderId,
          content: last.content,
          createdAt: last.createdAt.toISOString(),
        }
      : null,
  };
}

export const chatRepository = {
  async listThreads(userId: string): Promise<ChatThreadSummary[]> {
    const rows = await prisma.chatThread.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      orderBy: { lastMessageAt: 'desc' },
      take: 50,
      include: THREAD_INCLUDE,
    });
    return rows.map(toThreadSummary);
  },

  async openOrCreateThread(
    listingId: string,
    buyerId: string,
  ): Promise<ChatThreadSummary> {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, sellerId: true, status: true },
    });
    if (!listing) {
      throw new AppError(404, 'Không tìm thấy tin đăng.', 'LISTING_NOT_FOUND');
    }
    if (listing.sellerId === buyerId) {
      throw new AppError(
        400,
        'Bạn là người bán của tin đăng này.',
        'SELF_CHAT_FORBIDDEN',
      );
    }

    const row = await prisma.chatThread.upsert({
      where: { listingId_buyerId: { listingId, buyerId } },
      update: {},
      create: {
        listingId,
        buyerId,
        sellerId: listing.sellerId,
      },
      include: THREAD_INCLUDE,
    });
    return toThreadSummary(row);
  },

  async getThreadMessages(
    threadId: string,
    userId: string,
  ): Promise<{ thread: ChatThreadSummary; messages: ChatMessageItem[] }> {
    const row = await prisma.chatThread.findUnique({
      where: { id: threadId },
      include: THREAD_INCLUDE,
    });
    if (!row) {
      throw new AppError(404, 'Không tìm thấy hội thoại.', 'THREAD_NOT_FOUND');
    }
    if (row.buyerId !== userId && row.sellerId !== userId) {
      throw new AppError(
        403,
        'Bạn không có quyền xem hội thoại này.',
        'FORBIDDEN',
      );
    }

    const msgs = await prisma.chatMessage.findMany({
      where: { threadId },
      orderBy: { createdAt: 'asc' },
      take: 100,
      select: {
        id: true,
        threadId: true,
        senderId: true,
        content: true,
        createdAt: true,
      },
    });

    return {
      thread: toThreadSummary(row),
      messages: msgs.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  },

  async sendMessage(
    threadId: string,
    senderId: string,
    content: string,
  ): Promise<ChatMessageItem> {
    const thread = await prisma.chatThread.findUnique({
      where: { id: threadId },
      select: { id: true, buyerId: true, sellerId: true },
    });
    if (!thread) {
      throw new AppError(404, 'Không tìm thấy hội thoại.', 'THREAD_NOT_FOUND');
    }
    if (thread.buyerId !== senderId && thread.sellerId !== senderId) {
      throw new AppError(
        403,
        'Bạn không có quyền gửi tin nhắn vào hội thoại này.',
        'FORBIDDEN',
      );
    }

    const msg = await prisma.$transaction(async (tx) => {
      const created = await tx.chatMessage.create({
        data: { threadId, senderId, content },
      });
      await tx.chatThread.update({
        where: { id: threadId },
        data: { lastMessageAt: created.createdAt },
      });
      return created;
    });

    return {
      id: msg.id,
      threadId: msg.threadId,
      senderId: msg.senderId,
      content: msg.content,
      createdAt: msg.createdAt.toISOString(),
    };
  },
};
