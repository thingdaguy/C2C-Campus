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
      images: {
        orderBy: { sortOrder: 'asc' },
        take: 1,
        select: { imageUrl: true },
      },
    },
  },
  order: {
    select: {
      id: true,
      orderCode: true,
      status: true,
      sellerConfirmedAt: true,
      payment: {
        select: { method: true, status: true, qrPayload: true, amount: true },
      },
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
          sellerConfirmedAt: row.order.sellerConfirmedAt
            ? row.order.sellerConfirmedAt.toISOString()
            : null,
          payment: row.order.payment,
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
  async listThreads(
    userId: string,
    role?: string,
  ): Promise<ChatThreadSummary[]> {
    const isAdmin = role === 'ADMIN';
    const rows = await prisma.chatThread.findMany({
      where: {
        OR: [
          { buyerId: userId },
          { sellerId: userId },
          ...(isAdmin ? [{ type: 'SUPPORT' as const }] : []),
        ],
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 60,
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

    const latestOrder = await prisma.order.findFirst({
      where: {
        buyerId,
        status: { not: 'CANCELLED' },
        items: { some: { listingId } },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });

    const row = await prisma.chatThread.upsert({
      where: { listingId_buyerId: { listingId, buyerId } },
      update: latestOrder ? { orderId: latestOrder.id } : {},
      create: {
        type: 'LISTING',
        listingId,
        buyerId,
        sellerId: listing.sellerId,
        ...(latestOrder ? { orderId: latestOrder.id } : {}),
      },
      include: THREAD_INCLUDE,
    });
    return toThreadSummary(row);
  },

  async openOrCreateDirectThread(params: {
    actorId: string;
    partnerId: string;
    listingId?: string;
  }): Promise<ChatThreadSummary> {
    if (params.actorId === params.partnerId) {
      throw new AppError(
        400,
        'Không thể tạo hội thoại với chính mình.',
        'SELF_CHAT_FORBIDDEN',
      );
    }

    const partner = await prisma.studentUser.findUnique({
      where: { id: params.partnerId },
      select: { id: true, role: true },
    });
    if (!partner || partner.role === 'ADMIN') {
      throw new AppError(
        404,
        'Không tìm thấy tài khoản sinh viên để nhắn tin.',
        'USER_NOT_FOUND',
      );
    }

    if (params.listingId) {
      const listing = await prisma.listing.findUnique({
        where: { id: params.listingId },
        select: { id: true, sellerId: true },
      });
      if (listing) {
        const buyerId =
          listing.sellerId === params.actorId
            ? params.partnerId
            : params.actorId;
        const sellerId = listing.sellerId;
        if (buyerId !== sellerId) {
          const latestOrder = await prisma.order.findFirst({
            where: {
              buyerId,
              status: { not: 'CANCELLED' },
              items: { some: { listingId: listing.id } },
            },
            orderBy: { createdAt: 'desc' },
            select: { id: true },
          });
          const row = await prisma.chatThread.upsert({
            where: { listingId_buyerId: { listingId: listing.id, buyerId } },
            update: latestOrder ? { orderId: latestOrder.id } : {},
            create: {
              type: 'LISTING',
              listingId: listing.id,
              buyerId,
              sellerId,
              ...(latestOrder ? { orderId: latestOrder.id } : {}),
            },
            include: THREAD_INCLUDE,
          });
          return toThreadSummary(row);
        }
      }
    }

    const existing = await prisma.chatThread.findFirst({
      where: {
        type: 'LISTING',
        listingId: null,
        OR: [
          { buyerId: params.actorId, sellerId: params.partnerId },
          { buyerId: params.partnerId, sellerId: params.actorId },
        ],
      },
      include: THREAD_INCLUDE,
    });
    if (existing) return toThreadSummary(existing);

    const created = await prisma.chatThread.create({
      data: {
        type: 'LISTING',
        listingId: null,
        buyerId: params.actorId,
        sellerId: params.partnerId,
      },
      include: THREAD_INCLUDE,
    });
    return toThreadSummary(created);
  },

  async openOrCreateSupportThread(params: {
    actorId: string;
    actorRole: string;
    orderId?: string;
    targetUserId?: string;
  }): Promise<ChatThreadSummary> {
    const isAdmin = params.actorRole === 'ADMIN';

    let userId: string;
    let adminId: string;

    if (isAdmin) {
      if (!params.targetUserId) {
        throw new AppError(
          400,
          'Vui lòng chọn người dùng cần nhắn tin.',
          'VALIDATION_ERROR',
        );
      }
      if (params.targetUserId === params.actorId) {
        throw new AppError(
          400,
          'Không thể tạo hội thoại hỗ trợ với chính mình.',
          'SELF_CHAT_FORBIDDEN',
        );
      }
      userId = params.targetUserId;
      adminId = params.actorId;
    } else {
      const admin = await prisma.studentUser.findFirst({
        where: { role: 'ADMIN', status: 'ACTIVE' },
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });
      if (!admin) {
        throw new AppError(
          503,
          'Hiện chưa có Quản trị viên trực tuyến.',
          'ADMIN_UNAVAILABLE',
        );
      }
      userId = params.actorId;
      adminId = admin.id;
    }

    if (params.orderId) {
      const order = await prisma.order.findUnique({
        where: { id: params.orderId },
        select: { id: true, buyerId: true, sellerId: true },
      });
      if (!order) {
        throw new AppError(404, 'Không tìm thấy đơn hàng.', 'ORDER_NOT_FOUND');
      }
      if (
        !isAdmin &&
        order.buyerId !== userId &&
        order.sellerId !== userId
      ) {
        throw new AppError(
          403,
          'Bạn không thuộc đơn hàng này.',
          'FORBIDDEN',
        );
      }

      const existing = await prisma.chatThread.findFirst({
        where: {
          type: 'SUPPORT',
          orderId: order.id,
          buyerId: userId,
        },
        include: THREAD_INCLUDE,
      });
      if (existing) return toThreadSummary(existing);

      const created = await prisma.chatThread.create({
        data: {
          type: 'SUPPORT',
          orderId: order.id,
          buyerId: userId,
          sellerId: adminId,
        },
        include: THREAD_INCLUDE,
      });
      return toThreadSummary(created);
    }

    const existingGeneral = await prisma.chatThread.findFirst({
      where: {
        type: 'SUPPORT',
        orderId: null,
        buyerId: userId,
      },
      include: THREAD_INCLUDE,
    });
    if (existingGeneral) return toThreadSummary(existingGeneral);

    const createdGeneral = await prisma.chatThread.create({
      data: {
        type: 'SUPPORT',
        buyerId: userId,
        sellerId: adminId,
      },
      include: THREAD_INCLUDE,
    });
    return toThreadSummary(createdGeneral);
  },

  async getThreadMessages(
    threadId: string,
    userId: string,
    role?: string,
  ): Promise<{ thread: ChatThreadSummary; messages: ChatMessageItem[] }> {
    const row = await prisma.chatThread.findUnique({
      where: { id: threadId },
      include: THREAD_INCLUDE,
    });
    if (!row) {
      throw new AppError(404, 'Không tìm thấy hội thoại.', 'THREAD_NOT_FOUND');
    }
    const isAdminSupport = role === 'ADMIN' && row.type === 'SUPPORT';
    if (row.buyerId !== userId && row.sellerId !== userId && !isAdminSupport) {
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
    role?: string,
  ): Promise<ChatMessageItem> {
    const thread = await prisma.chatThread.findUnique({
      where: { id: threadId },
      select: { id: true, type: true, buyerId: true, sellerId: true },
    });
    if (!thread) {
      throw new AppError(404, 'Không tìm thấy hội thoại.', 'THREAD_NOT_FOUND');
    }
    const isAdminSupport = role === 'ADMIN' && thread.type === 'SUPPORT';
    if (
      thread.buyerId !== senderId &&
      thread.sellerId !== senderId &&
      !isAdminSupport
    ) {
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
