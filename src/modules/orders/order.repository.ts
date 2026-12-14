import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { Order } from '@/types/order';
import type { OrderRepository } from './order.schema';

type OrderRow = Prisma.OrderGetPayload<{
  include: { items: true };
}>;

function toOrderDomain(row: OrderRow): Order {
  return {
    id: row.id,
    orderCode: row.orderCode,
    buyerId: row.buyerId,
    sellerId: row.sellerId,
    meetingPointId: row.meetingPointId,
    items: row.items.map((item) => ({
      id: item.id,
      listingId: item.listingId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      pointValue: item.pointValue,
    })),
    totalAmount: row.totalAmount,
    totalPoints: row.totalPoints,
    status: row.status,
    meetupTime: row.meetupTime.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

export class PrismaOrderRepository implements OrderRepository {
  async findAll(): Promise<Order[]> {
    const rows = await prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toOrderDomain);
  }

  async findByListingId(id: string): Promise<Order[]> {
    const rows = await prisma.order.findMany({
      where: {
        items: {
          some: { listingId: id },
        },
      },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toOrderDomain);
  }
}
