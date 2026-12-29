import type { Prisma } from '@prisma/client';
import ordersData from '../../src/data/orders.json';
import type { Order, Payment } from '../../src/types/order';
import type { TransactionReview } from '../../src/types/user';

export async function seedOrders(tx: Prisma.TransactionClient) {
  const { orders, payments, reviews } = ordersData as {
    orders: Order[];
    payments: Payment[];
    reviews: TransactionReview[];
  };

  let itemCount = 0;

  for (const order of orders) {
    await tx.order.upsert({
      where: { id: order.id },
      update: {
        orderCode: order.orderCode,
        buyerId: order.buyerId,
        sellerId: order.sellerId,
        meetingPointId: order.meetingPointId,
        totalAmount: order.totalAmount,
        totalPoints: order.totalPoints,
        status: order.status,
        meetupTime: new Date(order.meetupTime),
        createdAt: new Date(order.createdAt),
      },
      create: {
        id: order.id,
        orderCode: order.orderCode,
        buyerId: order.buyerId,
        sellerId: order.sellerId,
        meetingPointId: order.meetingPointId,
        totalAmount: order.totalAmount,
        totalPoints: order.totalPoints,
        status: order.status,
        meetupTime: new Date(order.meetupTime),
        createdAt: new Date(order.createdAt),
      },
    });

    for (const item of order.items) {
      await tx.orderItem.upsert({
        where: { id: item.id },
        update: {
          orderId: order.id,
          listingId: item.listingId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          pointValue: item.pointValue,
        },
        create: {
          id: item.id,
          orderId: order.id,
          listingId: item.listingId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          pointValue: item.pointValue,
        },
      });
      itemCount += 1;
    }
  }

  for (const payment of payments) {
    await tx.payment.upsert({
      where: { id: payment.id },
      update: {
        orderId: payment.orderId,
        method: payment.method,
        status: 'PAID',
        qrPayload: payment.qrPayload,
        amount: payment.amount,
        pointsUsed: payment.pointsUsed,
        signatureHash: payment.signatureHash,
        paidAt: payment.paidAt ? new Date(payment.paidAt) : new Date(),
      },
      create: {
        id: payment.id,
        orderId: payment.orderId,
        method: payment.method,
        status: 'PAID',
        qrPayload: payment.qrPayload,
        amount: payment.amount,
        pointsUsed: payment.pointsUsed,
        signatureHash: payment.signatureHash,
        paidAt: payment.paidAt ? new Date(payment.paidAt) : new Date(),
      },
    });
  }

  for (const review of reviews) {
    await tx.transactionReview.upsert({
      where: { id: review.id },
      update: {
        orderId: review.orderId,
        reviewerId: review.reviewerId,
        targetUserId: review.targetUserId,
        rating: review.rating,
        comment: review.comment,
        createdAt: new Date(review.createdAt),
      },
      create: {
        id: review.id,
        orderId: review.orderId,
        reviewerId: review.reviewerId,
        targetUserId: review.targetUserId,
        rating: review.rating,
        comment: review.comment,
        createdAt: new Date(review.createdAt),
      },
    });
  }

  return {
    orders: orders.length,
    orderItems: itemCount,
    payments: payments.length,
    reviews: reviews.length,
  };
}
