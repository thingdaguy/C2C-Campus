import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

function extractCookies(res: Response): string {
  const getSetCookie = (
    res.headers as unknown as { getSetCookie?: () => string[] }
  ).getSetCookie;
  const rawList =
    typeof getSetCookie === 'function'
      ? getSetCookie.call(res.headers)
      : [res.headers.get('set-cookie') ?? ''].filter(Boolean);
  return rawList
    .map((c) => c.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

function mergeCookieHeader(baseCookie: string, extraCookie: string): string {
  const map = new Map<string, string>();
  for (const raw of [baseCookie, extraCookie]) {
    for (const part of raw.split(';')) {
      const idx = part.indexOf('=');
      if (idx > 0) {
        map.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
      }
    }
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function signSepay(rawBody: string, secret: string) {
  const timestamp = Math.floor(Date.now() / 1000);
  const sig = `sha256=${crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')}`;
  return {
    'Content-Type': 'application/json',
    'X-SePay-Timestamp': String(timestamp),
    'X-SePay-Signature': sig,
  };
}

async function login(eduEmail: string, guestCookie = ''): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(guestCookie ? { Cookie: guestCookie } : {}),
    },
    body: JSON.stringify({ eduEmail, password: 'Campus@2026' }),
  });
  assert(res.status === 200, `Login failed for ${eduEmail}: ${res.status}`);
  return mergeCookieHeader(guestCookie, extractCookies(res));
}

async function main() {
  const secret = process.env.SEPAY_WEBHOOK_SECRET?.trim();
  assert(secret, 'SEPAY_WEBHOOK_SECRET must be configured in .env');

  const admin = await prisma.studentUser.findFirstOrThrow({
    where: { role: 'ADMIN' },
  });
  const students = await prisma.studentUser.findMany({
    where: { role: 'STUDENT', status: 'ACTIVE' },
    take: 2,
    orderBy: { createdAt: 'asc' },
  });
  assert(students.length >= 2, 'Need at least 2 seeded STUDENT users');
  const buyer = students[0];
  const seller = students[1];

  const mp = await prisma.meetingPoint.findFirstOrThrow({
    where: { isActive: true },
  });

  const buyerBefore = await prisma.studentUser.findUniqueOrThrow({
    where: { id: buyer.id },
  });
  const sellerBefore = await prisma.studentUser.findUniqueOrThrow({
    where: { id: seller.id },
  });

  // Create a dedicated test listing owned by seller with OUTSIDE_CAMPUS location
  const testListing = await prisma.listing.create({
    data: {
      slug: `test-escrow-${Date.now()}`,
      sellerId: seller.id,
      courseCode: 'ECOM430984',
      category: 'TEXTBOOK',
      title: 'Sách Test Nghiệp Vụ Escrow 2026',
      description: 'Mô tả test quy trình Escrow, Guest Checkout và Dispute 3 ngày.',
      price: 120_000,
      condition: 'GOOD',
      listingType: 'SELL',
      allowVietqr: true,
      allowDirectPay: false,
      status: 'ACTIVE',
      campusZone: 'MAIN_CAMPUS',
      locationScope: 'OUTSIDE_CAMPUS',
      customLocationLabel: 'Vincom Thủ Đức, Võ Văn Ngân',
      customLocationLat: 10.8505,
      customLocationLng: 106.7652,
      meetingPointIds: [mp.id],
    },
  });

  const createdOrderIds: string[] = [];
  const createdSepayIds: number[] = [];
  const createdWithdrawalIds: string[] = [];
  const createdQuotaIds: string[] = [];
  const createdThreadIds: string[] = [];

  try {
    const adminCookie = await login(admin.eduEmail);
    const sellerCookie = await login(seller.eduEmail);
    let buyerCookie = await login(buyer.eduEmail);

    console.log('--- 1. Security & Business Guards ---');

    // 1a. Self-purchase blocked
    const selfBuy = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({
        listingId: testListing.id,
        meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
        paymentMethod: 'VIETQR',
      }),
    });
    assert(selfBuy.status === 400, `Self-purchase must be 400, got ${selfBuy.status}`);
    console.log('✓ Self-purchase blocked (400)');

    // 1b. DIRECT_SWAP on SELL listing blocked
    const zeroExploit = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({
        listingId: testListing.id,
        meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
        paymentMethod: 'DIRECT_SWAP',
      }),
    });
    assert(zeroExploit.status === 400, `SELL + DIRECT_SWAP must be 400, got ${zeroExploit.status}`);
    console.log('✓ Price-0 DIRECT_SWAP exploit on SELL blocked (400)');

    // 1c. Authenticated order leaves listing ACTIVE; Seller accept (VIETQR) locks RESERVED; cancel restores ACTIVE
    const authOrderRes = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({
        listingId: testListing.id,
        meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
        paymentMethod: 'VIETQR',
      }),
    });
    assert(authOrderRes.status === 201, `Auth order failed: ${authOrderRes.status}`);
    const authOrder = (await authOrderRes.json()).data.order;
    createdOrderIds.push(authOrder.id);

    const activeBeforeAccept = await prisma.listing.findUniqueOrThrow({
      where: { id: testListing.id },
    });
    assert(
      activeBeforeAccept.status === 'ACTIVE',
      'Unapproved buyer request must keep listing ACTIVE',
    );

    const acceptAuthRes = await fetch(`${BASE_URL}/api/orders/${authOrder.id}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({ mode: 'VIETQR' }),
    });
    assert(acceptAuthRes.status === 200, `Seller accept failed: ${acceptAuthRes.status}`);

    const reservedCheck = await prisma.listing.findUniqueOrThrow({
      where: { id: testListing.id },
    });
    assert(reservedCheck.status === 'RESERVED', 'Listing must be RESERVED after seller accept');

    // Seller cannot edit RESERVED listing
    const lockedPatch = await fetch(`${BASE_URL}/api/listings/${testListing.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({ title: 'Sửa lách phí' }),
    });
    assert(lockedPatch.status === 409, `Editing RESERVED listing must be 409, got ${lockedPatch.status}`);
    console.log('✓ Editing RESERVED listing blocked (409)');

    // Unpaid order cannot be completed or reviewed
    const unpaidComp = await fetch(`${BASE_URL}/api/orders/${authOrder.id}/complete`, {
      method: 'POST',
      headers: { Cookie: buyerCookie },
    });
    assert(unpaidComp.status === 409, `Unpaid complete must be 409, got ${unpaidComp.status}`);

    const unpaidRev = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({ orderId: authOrder.id, rating: 5, comment: 'Fake' }),
    });
    assert(unpaidRev.status === 409, `Unpaid review must be 409, got ${unpaidRev.status}`);
    console.log('✓ Unpaid complete & review blocked (409)');

    // Buyer cancels -> Listing returns ACTIVE
    const cancelRes = await fetch(`${BASE_URL}/api/orders/${authOrder.id}/cancel`, {
      method: 'POST',
      headers: { Cookie: buyerCookie },
    });
    assert(cancelRes.status === 200, `Cancel failed: ${cancelRes.status}`);
    const activeAgain = await prisma.listing.findUniqueOrThrow({
      where: { id: testListing.id },
    });
    assert(activeAgain.status === 'ACTIVE', 'Cancel must restore listing to ACTIVE');
    console.log('✓ Cancel order restored listing to ACTIVE');

    console.log('--- 2. Guest Checkout -> SePay -> Merge -> Dispute -> Withdraw Guard -> Refund ---');

    // 2a. Guest creates VIETQR order without login
    const guestOrderRes = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        listingId: testListing.id,
        meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
        paymentMethod: 'VIETQR',
        guestName: 'Khách Test',
        guestPhone: '0909123456',
      }),
    });
    assert(guestOrderRes.status === 201, `Guest order failed: ${guestOrderRes.status}`);
    const guestCookie = extractCookies(guestOrderRes);
    assert(guestCookie.includes('campus_guest_id='), 'Guest cookie must be set');
    const guestOrder = (await guestOrderRes.json()).data.order;
    createdOrderIds.push(guestOrder.id);

    // Guest listing remains ACTIVE before seller approval
    const stillActive = await prisma.listing.findUniqueOrThrow({
      where: { id: testListing.id },
    });
    assert(stillActive.status === 'ACTIVE', 'Unapproved guest request must keep listing ACTIVE');

    // Seller approves Guest request with VIETQR -> creates QR & reserves listing
    const acceptGuestRes = await fetch(`${BASE_URL}/api/orders/${guestOrder.id}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({ mode: 'VIETQR' }),
    });
    assert(acceptGuestRes.status === 200, `Seller accept guest failed: ${acceptGuestRes.status}`);

    // 2b. SePay webhook pays Guest order -> PAID & listing stays RESERVED
    const sepayId1 = 910_000_000 + Math.floor(Math.random() * 100_000);
    createdSepayIds.push(sepayId1);
    const sepayBody1 = JSON.stringify({
      id: sepayId1,
      gateway: 'BIDV',
      transferType: 'in',
      transferAmount: guestOrder.totalAmount,
      code: guestOrder.orderCode,
      referenceCode: `FT${sepayId1}`,
    });
    const sepayRes1 = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
      method: 'POST',
      headers: signSepay(sepayBody1, secret),
      body: sepayBody1,
    });
    assert(sepayRes1.status === 200, `SePay failed: ${sepayRes1.status}`);
    const sepayJson1 = await sepayRes1.json();
    assert(sepayJson1.success === true, 'SePay must return success: true');

    const paidListing = await prisma.listing.findUniqueOrThrow({
      where: { id: testListing.id },
    });
    assert(paidListing.status === 'RESERVED', 'Paid guest order must reserve listing');
    console.log('✓ Guest order paid via SePay webhook & listing reserved');

    // 2c. Guest cannot dispute before login -> 401
    const unauthDispute = await fetch(`${BASE_URL}/api/orders/${guestOrder.id}/dispute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: guestCookie },
      body: JSON.stringify({
        reason: 'Không gặp được người bán',
        description: 'Tôi đứng chờ 30 phút nhưng không thấy người bán.',
      }),
    });
    assert(unauthDispute.status === 401, 'Unauthenticated dispute must return 401');

    // 2d. Guest logs in -> session merges order to buyer.id
    buyerCookie = await login(buyer.eduEmail, guestCookie);
    const mergedOrder = await prisma.order.findUniqueOrThrow({
      where: { id: guestOrder.id },
    });
    assert(mergedOrder.buyerId === buyer.id, 'Guest order must merge to logged-in buyer');
    console.log('✓ Guest order merged seamlessly on login');

    // 2e. Buyer opens 3-day dispute -> DISPUTED
    const disputeRes = await fetch(`${BASE_URL}/api/orders/${guestOrder.id}/dispute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({
        reason: 'Không gặp được người bán',
        description: 'Người bán không xuất hiện tại điểm hẹn như đã hẹn.',
      }),
    });
    assert(disputeRes.status === 200, `Dispute failed: ${disputeRes.status}`);
    console.log('✓ Buyer opened DISPUTED within 3-day window');

    // 2f. Seller withdrawal < 100k blocked (400); >= 100k created, but Admin mark-paid blocked (409) due to DISPUTED!
    const lowWd = await fetch(`${BASE_URL}/api/withdrawals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({
        amount: 50_000,
        bankId: 'MB',
        bankAccountNo: '0900123456',
        bankAccountName: 'TEST SELLER',
      }),
    });
    assert(lowWd.status === 400, `Withdrawal < 100k must be 400, got ${lowWd.status}`);

    await prisma.studentUser.update({
      where: { id: seller.id },
      data: { walletBalance: { increment: 150_000 } },
    });
    const okWd = await fetch(`${BASE_URL}/api/withdrawals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({
        amount: 100_000,
        bankId: 'MB',
        bankAccountNo: '0900123456',
        bankAccountName: 'TEST SELLER',
      }),
    });
    assert(okWd.status === 201, `Withdrawal >= 100k failed: ${okWd.status}`);
    const wd = (await okWd.json()).data.withdrawal;
    createdWithdrawalIds.push(wd.id);

    const blockedPayout = await fetch(
      `${BASE_URL}/api/admin/withdrawals/${wd.id}/mark-paid`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ bankRefCode: 'FT_BLOCKED' }),
      },
    );
    assert(
      blockedPayout.status === 409,
      `Admin payout with active DISPUTED order must be blocked (409), got ${blockedPayout.status}`,
    );
    console.log('✓ Min 100k withdrawal enforced & Admin payout blocked (409) when seller has DISPUTED');

    // 2g. Admin opens support chat with buyer on this order
    const chatRes = await fetch(`${BASE_URL}/api/chat/threads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        type: 'SUPPORT',
        orderId: guestOrder.id,
        targetUserId: buyer.id,
      }),
    });
    assert(chatRes.status === 201, `Admin support chat failed: ${chatRes.status}`);
    const thread = (await chatRes.json()).data.thread;
    createdThreadIds.push(thread.id);

    const msgRes = await fetch(`${BASE_URL}/api/chat/threads/${thread.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ content: 'Admin đang xác minh đơn hàng cho bạn.' }),
    });
    assert(msgRes.status === 201, `Admin send message failed: ${msgRes.status}`);
    console.log('✓ Admin support chat opened & message delivered');

    // 2h. Admin resolves DISPUTED -> REFUNDED + returns listing to ACTIVE
    const refundRes = await fetch(
      `${BASE_URL}/api/admin/orders/${guestOrder.id}/resolve`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          decision: 'REFUNDED',
          reason: 'Đã xác minh người bán không ra điểm hẹn, hoàn tiền cho khách.',
          listingStatus: 'ACTIVE',
        }),
      },
    );
    assert(refundRes.status === 200, `Admin refund failed: ${refundRes.status}`);
    const refundedListing = await prisma.listing.findUniqueOrThrow({
      where: { id: testListing.id },
    });
    assert(refundedListing.status === 'ACTIVE', 'Refund must return listing to ACTIVE');
    console.log('✓ Admin resolved DISPUTED -> REFUNDED & listing returned ACTIVE');

    console.log('--- 3. Complete + Review Uniqueness + Quota Purchase ---');

    // 3a. Happy path: order -> SePay PAID -> Buyer complete -> COMPLETED -> Review + duplicate blocked
    const happyOrderRes = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({
        listingId: testListing.id,
        meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
        paymentMethod: 'VIETQR',
      }),
    });
    assert(happyOrderRes.status === 201, 'Happy order failed');
    const happyOrder = (await happyOrderRes.json()).data.order;
    createdOrderIds.push(happyOrder.id);

    const acceptHappy = await fetch(`${BASE_URL}/api/orders/${happyOrder.id}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({ mode: 'VIETQR' }),
    });
    assert(acceptHappy.status === 200, 'Happy order seller accept failed');

    // Fake client VIETQR confirm blocked
    const fakeConfirm = await fetch(`${BASE_URL}/api/payments/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({ orderId: happyOrder.id, signatureHash: 'anything' }),
    });
    assert(fakeConfirm.status === 403, `Fake VIETQR confirm must be 403, got ${fakeConfirm.status}`);

    const sepayId2 = sepayId1 + 1;
    createdSepayIds.push(sepayId2);
    const sepayBody2 = JSON.stringify({
      id: sepayId2,
      gateway: 'BIDV',
      transferType: 'in',
      transferAmount: happyOrder.totalAmount,
      code: happyOrder.orderCode,
      referenceCode: `FT${sepayId2}`,
    });
    const sepayRes2 = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
      method: 'POST',
      headers: signSepay(sepayBody2, secret),
      body: sepayBody2,
    });
    assert(sepayRes2.status === 200, 'Happy SePay failed');

    const completeRes = await fetch(
      `${BASE_URL}/api/orders/${happyOrder.id}/complete`,
      { method: 'POST', headers: { Cookie: buyerCookie } },
    );
    assert(completeRes.status === 200, 'Happy complete failed');

    const rev1 = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({
        orderId: happyOrder.id,
        rating: 5,
        comment: 'Giao hàng đúng hẹn!',
      }),
    });
    assert(rev1.status === 201, `Review 1 failed: ${rev1.status}`);

    const rev2 = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({
        orderId: happyOrder.id,
        rating: 1,
        comment: 'Spam review!',
      }),
    });
    assert(rev2.status === 409, `Duplicate review must be 409, got ${rev2.status}`);
    console.log('✓ Happy path COMPLETED + 1 review allowed + duplicate review blocked (409)');

    // 3b. Quota purchase via VietQR + SePay (5.000đ / 1 lượt)
    const quotaBefore = (
      await prisma.studentUser.findUniqueOrThrow({ where: { id: buyer.id } })
    ).freeListingQuota;
    const quotaRes = await fetch(`${BASE_URL}/api/listings/quota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({ slots: 1, paymentMethod: 'VIETQR' }),
    });
    assert(quotaRes.status === 201, `Quota order failed: ${quotaRes.status}`);
    const quotaPurchase = (await quotaRes.json()).data.purchase;
    createdQuotaIds.push(quotaPurchase.id);
    assert(quotaPurchase.amount === 5000, '1 slot must cost 5.000đ');

    const sepayId3 = sepayId1 + 2;
    createdSepayIds.push(sepayId3);
    const sepayBody3 = JSON.stringify({
      id: sepayId3,
      gateway: 'BIDV',
      transferType: 'in',
      transferAmount: 5000,
      code: quotaPurchase.purchaseCode,
      referenceCode: `FT${sepayId3}`,
    });
    const sepayRes3 = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
      method: 'POST',
      headers: signSepay(sepayBody3, secret),
      body: sepayBody3,
    });
    assert(sepayRes3.status === 200 && (await sepayRes3.json()).success === true, 'Quota SePay failed');

    const quotaAfter = (
      await prisma.studentUser.findUniqueOrThrow({ where: { id: buyer.id } })
    ).freeListingQuota;
    assert(quotaAfter === quotaBefore + 1, 'freeListingQuota must increment by 1');
    console.log('✓ Quota purchase (5.000đ/1 lượt) via SePay verified');

    console.log('\nALL ESCROW, DISPUTE, GUEST MERGE & CHAT CHECKS PASSED!');
  } finally {
    if (createdThreadIds.length > 0) {
      await prisma.chatThread.deleteMany({ where: { id: { in: createdThreadIds } } });
    }
    if (createdQuotaIds.length > 0) {
      await prisma.listingQuotaPurchase.deleteMany({ where: { id: { in: createdQuotaIds } } });
    }
    if (createdWithdrawalIds.length > 0) {
      await prisma.walletTransaction.deleteMany({
        where: { withdrawalId: { in: createdWithdrawalIds } },
      });
      await prisma.withdrawalRequest.deleteMany({
        where: { id: { in: createdWithdrawalIds } },
      });
    }
    if (createdSepayIds.length > 0) {
      await prisma.sepayWebhookEvent.deleteMany({
        where: { sepayId: { in: createdSepayIds } },
      });
    }
    if (createdOrderIds.length > 0) {
      await prisma.walletTransaction.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.securityAuditLog.deleteMany({
        where: { targetId: { in: createdOrderIds } },
      });
      await prisma.behaviorEvent.deleteMany({
        where: {
          OR: [
            { sessionId: { startsWith: 'ord_ORD' } },
            { sessionId: { startsWith: 'sepay_ORD' } },
          ],
        },
      });
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    await prisma.listing.delete({ where: { id: testListing.id } }).catch(() => undefined);
    await prisma.studentUser.update({
      where: { id: buyer.id },
      data: {
        walletBalance: buyerBefore.walletBalance,
        freeListingQuota: buyerBefore.freeListingQuota,
        trustScore: buyerBefore.trustScore,
      },
    });
    await prisma.studentUser.update({
      where: { id: seller.id },
      data: {
        walletBalance: sellerBefore.walletBalance,
        freeListingQuota: sellerBefore.freeListingQuota,
        trustScore: sellerBefore.trustScore,
      },
    });
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
