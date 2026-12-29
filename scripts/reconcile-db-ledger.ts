import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Reconciles seeded/historical DB balances so:
 * - Every seller's `walletBalance` equals their real net completed VIETQR sales
 *   minus withdrawals (PENDING + PAID) and wallet quota purchases.
 * - Realistic ListingQuotaPurchase (VietQR + Wallet) and 1 DISPUTED + 1 REFUNDED
 *   order exist so Admin 2-cashflow & withdrawal-dispute-guard pages demo accurately.
 */
async function main() {
  // 1. Ensure 1 seller with a PENDING withdrawal has 1 DISPUTED order for realistic demo
  const pendingWd = await prisma.withdrawalRequest.findFirst({
    where: { status: 'PENDING' },
    include: { seller: true },
  });

  if (pendingWd) {
    const existingDispute = await prisma.order.findFirst({
      where: { sellerId: pendingWd.sellerId, status: 'DISPUTED' },
    });

    if (!existingDispute) {
      const paidOrderOfSeller = await prisma.order.findFirst({
        where: {
          sellerId: pendingWd.sellerId,
          status: 'PAID',
          buyerId: { not: null },
          payment: { method: 'VIETQR', status: 'PAID' },
        },
        include: { items: true },
      });

      if (paidOrderOfSeller && paidOrderOfSeller.buyerId) {
        await prisma.$transaction(async (tx) => {
          await tx.order.update({
            where: { id: paidOrderOfSeller.id },
            data: { status: 'DISPUTED' },
          });
          await tx.dispute.upsert({
            where: { orderId: paidOrderOfSeller.id },
            update: {},
            create: {
              orderId: paidOrderOfSeller.id,
              openedById: paidOrderOfSeller.buyerId!,
              reason: 'Người bán chưa bàn giao đúng lịch hẹn',
              description:
                'Người mua đã chuyển khoản VietQR nhưng tới giờ hẹn không liên hệ được người bán tại điểm hẹn.',
              status: 'OPEN',
            },
          });
        });
        console.log(
          `Created demo DISPUTED order ${paidOrderOfSeller.orderCode} for seller ${pendingWd.seller.fullName}`,
        );
      }
    }
  }

  // 2. Ensure realistic ListingQuotaPurchase records exist (VietQR + Wallet)
  const existingQuotas = await prisma.listingQuotaPurchase.count();
  if (existingQuotas === 0) {
    const students = await prisma.studentUser.findMany({
      where: { role: 'STUDENT' },
      take: 4,
      orderBy: { createdAt: 'asc' },
    });
    if (students.length >= 2) {
      await prisma.listingQuotaPurchase.createMany({
        data: [
          {
            id: 'quota-seed-01',
            purchaseCode: 'QUOTA100001',
            userId: students[0].id,
            slots: 3,
            amount: 15000,
            paymentMethod: 'VIETQR',
            status: 'PAID',
            qrUrl:
              'https://img.vietqr.io/image/BIDV-962471010202678-compact2.png?amount=15000&addInfo=CAMPUS%20QUOTA100001',
            referenceCode: 'FT_QUOTA_01',
            paidAt: new Date(Date.UTC(2026, 2, 20)),
          },
          {
            id: 'quota-seed-02',
            purchaseCode: 'QUOTA100002',
            userId: students[1].id,
            slots: 5,
            amount: 25000,
            paymentMethod: 'VIETQR',
            status: 'PAID',
            qrUrl:
              'https://img.vietqr.io/image/BIDV-962471010202678-compact2.png?amount=25000&addInfo=CAMPUS%20QUOTA100002',
            referenceCode: 'FT_QUOTA_02',
            paidAt: new Date(Date.UTC(2026, 2, 22)),
          },
        ],
        skipDuplicates: true,
      });
      console.log('Seeded 2 VietQR ListingQuotaPurchase records (40.000đ)');
    }
  }

  // 3. Reconcile every user's walletBalance with COMPLETED VIETQR orders minus withdrawals & wallet quota purchases
  // Also make sure no seeded withdrawal exceeds the seller's actual completed VIETQR earnings.
  const users = await prisma.studentUser.findMany({
    select: { id: true, fullName: true },
  });

  for (const u of users) {
    const completedVietqr = await prisma.payment.aggregate({
      where: {
        method: 'VIETQR',
        status: 'PAID',
        order: { sellerId: u.id, status: 'COMPLETED' },
      },
      _sum: { amount: true },
    });
    const earned = completedVietqr._sum.amount ?? 0;

    const walletQuotas = await prisma.listingQuotaPurchase.aggregate({
      where: { userId: u.id, status: 'PAID', qrUrl: null },
      _sum: { amount: true },
    });
    const spentOnQuota = walletQuotas._sum.amount ?? 0;

    const wds = await prisma.withdrawalRequest.findMany({
      where: { sellerId: u.id, status: { in: ['PENDING', 'PAID'] } },
      orderBy: { createdAt: 'asc' },
    });

    let availableForWd = Math.max(0, earned - spentOnQuota);
    let withdrawnTotal = 0;

    for (const w of wds) {
      if (w.amount <= availableForWd) {
        availableForWd -= w.amount;
        withdrawnTotal += w.amount;
      } else {
        // Reclassify excess seeded withdrawal as REJECTED so ledger stays 100% consistent
        await prisma.withdrawalRequest.update({
          where: { id: w.id },
          data: {
            status: 'REJECTED',
            rejectionReason:
              'Điều chỉnh đối soát: số dư thực tế từ đơn VietQR chưa đủ.',
            processedBy: 'usr-01',
            processedAt: new Date(),
            paidAt: null,
          },
        });
      }
    }

    const reconciledBalance = Math.max(0, earned - spentOnQuota - withdrawnTotal);
    await prisma.studentUser.update({
      where: { id: u.id },
      data: { walletBalance: reconciledBalance },
    });
  }

  // 4. Verify exact reconciliation equation
  const [quotas, payments, escrowOrders, walletAgg, wds] = await Promise.all([
    prisma.listingQuotaPurchase.findMany({ where: { status: 'PAID' } }),
    prisma.payment.groupBy({
      by: ['status'],
      where: { method: 'VIETQR', status: { in: ['PAID', 'REFUNDED'] } },
      _sum: { amount: true },
    }),
    prisma.order.findMany({
      where: {
        status: { in: ['PAID', 'DISPUTED'] },
        payment: { method: 'VIETQR', status: 'PAID' },
      },
      include: { payment: { select: { amount: true } } },
    }),
    prisma.studentUser.aggregate({ _sum: { walletBalance: true } }),
    prisma.withdrawalRequest.groupBy({
      by: ['status'],
      _sum: { amount: true },
    }),
  ]);

  const revVietqr = quotas
    .filter((q) => q.qrUrl !== null)
    .reduce((n, q) => n + q.amount, 0);
  const revWallet = quotas
    .filter((q) => q.qrUrl === null)
    .reduce((n, q) => n + q.amount, 0);
  const revTotal = revVietqr + revWallet;

  const orderPaid = payments.find((p) => p.status === 'PAID')?._sum.amount ?? 0;
  const orderRefunded =
    payments.find((p) => p.status === 'REFUNDED')?._sum.amount ?? 0;
  const escrowHeld = escrowOrders.reduce(
    (n, o) => n + (o.payment?.amount ?? 0),
    0,
  );
  const walletTotal = walletAgg._sum.walletBalance ?? 0;
  const wdPending = wds.find((w) => w.status === 'PENDING')?._sum.amount ?? 0;
  const wdPaid = wds.find((w) => w.status === 'PAID')?._sum.amount ?? 0;

  const bankNet = orderPaid + orderRefunded + revVietqr - wdPaid - orderRefunded;
  const obligations = revTotal + escrowHeld + walletTotal + wdPending;

  console.log({
    revTotal,
    escrowHeld,
    walletTotal,
    wdPending,
    wdPaid,
    bankNet,
    obligations,
    reconciliationDiff: bankNet - obligations,
  });

  if (bankNet !== obligations) {
    throw new Error(`Reconciliation mismatch: diff=${bankNet - obligations}`);
  }
  console.log('DB LEDGER RECONCILED PERFECTLY (DIFF = 0 VND)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
