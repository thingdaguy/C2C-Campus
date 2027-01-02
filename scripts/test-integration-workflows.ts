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

function mergeCookies(base: string, extra: string): string {
  const map = new Map<string, string>();
  for (const raw of [base, extra]) {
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
  const ts = Math.floor(Date.now() / 1000);
  const sig = `sha256=${crypto
    .createHmac('sha256', secret)
    .update(`${ts}.${rawBody}`)
    .digest('hex')}`;
  return {
    'Content-Type': 'application/json',
    'X-SePay-Timestamp': String(ts),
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
  return mergeCookies(guestCookie, extractCookies(res));
}

async function computeLedgerSnapshot() {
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

  return {
    revTotal,
    revVietqr,
    revWallet,
    escrowHeld,
    walletTotal,
    wdPending,
    wdPaid,
    orderRefunded,
    bankNet,
    obligations,
    diff: bankNet - obligations,
  };
}

async function main() {
  const secret = process.env.SEPAY_WEBHOOK_SECRET?.trim();
  assert(secret, 'SEPAY_WEBHOOK_SECRET must be set in .env');

  // Verify ledger starts balanced
  const initialSnap = await computeLedgerSnapshot();
  assert(
    initialSnap.diff === 0,
    `Initial DB ledger must be balanced (diff=0), got ${initialSnap.diff}`,
  );
  console.log('✓ Initial DB 2-cashflow accounting balanced (diff = 0)');

  const admin = await prisma.studentUser.findFirstOrThrow({
    where: { role: 'ADMIN' },
  });
  const students = await prisma.studentUser.findMany({
    where: { role: 'STUDENT', status: 'ACTIVE' },
    take: 2,
    orderBy: { createdAt: 'asc' },
  });
  assert(students.length >= 2, 'Need at least 2 active students');
  const buyer = students[0];
  const seller = students[1];
  const mp = await prisma.meetingPoint.findFirstOrThrow({
    where: { isActive: true },
  });

  const adminCookie = await login(admin.eduEmail);
  const sellerCookie = await login(seller.eduEmail);
  let buyerCookie = await login(buyer.eduEmail);

  const createdListingIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdSepayIds: number[] = [];
  const createdWithdrawalIds: string[] = [];
  const createdQuotaIds: string[] = [];
  const createdThreadIds: string[] = [];

  const buyerInit = await prisma.studentUser.findUniqueOrThrow({
    where: { id: buyer.id },
  });
  const sellerInit = await prisma.studentUser.findUniqueOrThrow({
    where: { id: seller.id },
  });

  const nextSepay = () => {
    const id = 950_000_000 + Math.floor(Math.random() * 9_000_000);
    createdSepayIds.push(id);
    return id;
  };

  try {
    // =========================================================================
    // WORKFLOW 1: Seller creates listing (with outside address) -> Guest buys
    // via VietQR -> SePay pays -> Login merges session -> Buyer completes ->
    // Seller buys 1 listing slot from Wallet (5.000đ) -> Seller withdraws >= 100k
    // -> Admin marks PAID -> Buyer leaves review -> Check DB Ledger diff === 0
    // =========================================================================
    console.log('\n=== Workflow 1: Full Happy Path + Guest Merge + 2-Cashflow ===');

    const l1Res = await fetch(`${BASE_URL}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({
        courseCode: 'ECOM430984',
        category: 'TEXTBOOK',
        title: 'Integration Workflow 1 Book',
        description: 'Sách kiểm thử tích hợp luồng 1 đầy đủ.',
        price: 150_000,
        condition: 'LIKE_NEW',
        listingType: 'SELL',
        campusZone: 'MAIN_CAMPUS',
        locationScope: 'OUTSIDE_CAMPUS',
        customLocationLabel: 'Highlands Coffee Võ Văn Ngân, Thủ Đức',
        customLocationLat: 10.8501,
        customLocationLng: 106.7641,
        meetingPointIds: [],
      }),
    });
    assert(l1Res.status === 201, `Create listing 1 failed: ${l1Res.status}`);
    const listing1 = (await l1Res.json()).data.listing;
    createdListingIds.push(listing1.id);

    // Guest creates VietQR order
    const gOrdRes = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        listingId: listing1.id,
        meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
        paymentMethod: 'VIETQR',
        guestName: 'Nguyễn Khách',
        guestPhone: '0911222333',
      }),
    });
    assert(gOrdRes.status === 201, `Guest order 1 failed: ${gOrdRes.status}`);
    const guestCookie1 = extractCookies(gOrdRes);
    const ord1 = (await gOrdRes.json()).data.order;
    createdOrderIds.push(ord1.id);

    // Seller approves Guest request (mode: VIETQR) -> issues VietQR & locks RESERVED
    const acc1Res = await fetch(`${BASE_URL}/api/orders/${ord1.id}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({ mode: 'VIETQR' }),
    });
    assert(acc1Res.status === 200, `Seller accept WF1 failed: ${acc1Res.status}`);

    // SePay webhook pays ord1 -> PAID
    const s1 = nextSepay();
    const s1Body = JSON.stringify({
      id: s1,
      gateway: 'BIDV',
      transferType: 'in',
      transferAmount: 150_000,
      code: ord1.orderCode,
      referenceCode: `FT_WF1_${s1}`,
    });
    const s1Res = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
      method: 'POST',
      headers: signSepay(s1Body, secret),
      body: s1Body,
    });
    assert(s1Res.status === 200 && (await s1Res.json()).success === true, 'SePay WF1 failed');

    // Guest logs in -> merges order 1
    buyerCookie = await login(buyer.eduEmail, guestCookie1);

    // Buyer completes order 1 -> wallet += 150k, listing1 = SOLD
    const comp1 = await fetch(`${BASE_URL}/api/orders/${ord1.id}/complete`, {
      method: 'POST',
      headers: { Cookie: buyerCookie },
    });
    assert(comp1.status === 200, `Complete WF1 failed: ${comp1.status}`);

    // Seller buys 1 listing slot from wallet (5.000đ)
    const qWalletRes = await fetch(`${BASE_URL}/api/listings/quota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({ slots: 1, paymentMethod: 'WALLET' }),
    });
    assert(qWalletRes.status === 201, `Wallet quota failed: ${qWalletRes.status}`);
    const qWallet = (await qWalletRes.json()).data.purchase;
    createdQuotaIds.push(qWallet.id);

    // Seller withdraws 120.000đ (>= 100k)
    const wd1Res = await fetch(`${BASE_URL}/api/withdrawals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({
        amount: 120_000,
        bankId: 'MB',
        bankAccountNo: '0900112233',
        bankAccountName: 'SELLER WF1',
      }),
    });
    assert(wd1Res.status === 201, `Withdraw WF1 failed: ${wd1Res.status}`);
    const wd1 = (await wd1Res.json()).data.withdrawal;
    createdWithdrawalIds.push(wd1.id);

    // Ensure seller has no active DISPUTED from other tests, or check if seller is demo seller
    const sellerActiveDisputes = await prisma.order.count({
      where: { sellerId: seller.id, status: 'DISPUTED' },
    });
    if (sellerActiveDisputes === 0) {
      const markWd1 = await fetch(
        `${BASE_URL}/api/admin/withdrawals/${wd1.id}/mark-paid`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({ bankRefCode: 'FT_WD_WF1' }),
        },
      );
      assert(markWd1.status === 200, `Mark paid WF1 failed: ${markWd1.status}`);
    }

    // Buyer submits review
    const rev1 = await fetch(`${BASE_URL}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({
        orderId: ord1.id,
        rating: 5,
        comment: 'Giao hàng chuẩn giờ tại quán!',
      }),
    });
    assert(rev1.status === 201, `Review WF1 failed: ${rev1.status}`);

    const snap1 = await computeLedgerSnapshot();
    assert(snap1.diff === 0, `Ledger mismatch after WF1: diff=${snap1.diff}`);
    assert(
      snap1.revWallet === initialSnap.revWallet + 5000,
      'Platform wallet revenue must increase by 5.000đ',
    );
    console.log('✓ Workflow 1 passed & accounting balanced (diff = 0)');

    // =========================================================================
    // WORKFLOW 2: Logged-in Order -> SePay PAID -> 3-Day Dispute -> Withdraw
    // Blocked -> Admin Chat -> Admin Refund (HIDDEN) -> Ledger diff === 0
    // =========================================================================
    console.log('\n=== Workflow 2: Dispute 3-Day + Withdraw Block + Chat + Refund (HIDDEN) ===');

    const l2Res = await fetch(`${BASE_URL}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({
        courseCode: 'ECOM430984',
        category: 'STUDY_DEVICE',
        title: 'Integration Workflow 2 Calculator',
        description: 'Máy tính kiểm thử tranh chấp và hoàn tiền ẩn bài.',
        price: 200_000,
        condition: 'GOOD',
        listingType: 'SELL',
        campusZone: 'LIBRARY',
        locationScope: 'CAMPUS_PRESET',
        meetingPointIds: [mp.id],
      }),
    });
    assert(l2Res.status === 201, `Create listing 2 failed: ${l2Res.status}`);
    const listing2 = (await l2Res.json()).data.listing;
    createdListingIds.push(listing2.id);

    const ord2Res = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({
        listingId: listing2.id,
        meetingPointId: mp.id,
        meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
        paymentMethod: 'VIETQR',
      }),
    });
    assert(ord2Res.status === 201, `Order 2 failed: ${ord2Res.status}`);
    const ord2 = (await ord2Res.json()).data.order;
    createdOrderIds.push(ord2.id);

    const acc2Res = await fetch(`${BASE_URL}/api/orders/${ord2.id}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({ mode: 'VIETQR' }),
    });
    assert(acc2Res.status === 200, `Seller accept WF2 failed: ${acc2Res.status}`);

    const s2 = nextSepay();
    const s2Body = JSON.stringify({
      id: s2,
      gateway: 'BIDV',
      transferType: 'in',
      transferAmount: 200_000,
      code: ord2.orderCode,
      referenceCode: `FT_WF2_${s2}`,
    });
    const s2Res = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
      method: 'POST',
      headers: signSepay(s2Body, secret),
      body: s2Body,
    });
    assert(s2Res.status === 200 && (await s2Res.json()).success === true, 'SePay WF2 failed');

    // Buyer disputes
    const disp2 = await fetch(`${BASE_URL}/api/orders/${ord2.id}/dispute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({
        reason: 'Sản phẩm không đúng mô tả / bị hư hỏng',
        description: 'Màn hình máy tính bị sọc đen khi kiểm tra tại thư viện.',
      }),
    });
    assert(disp2.status === 200, `Dispute WF2 failed: ${disp2.status}`);

    // Seller creates another withdrawal -> Admin payout MUST be blocked (409)
    await prisma.studentUser.update({
      where: { id: seller.id },
      data: { walletBalance: { increment: 100_000 } },
    });
    const wd2Res = await fetch(`${BASE_URL}/api/withdrawals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({
        amount: 100_000,
        bankId: 'MB',
        bankAccountNo: '0900112233',
        bankAccountName: 'SELLER WF2',
      }),
    });
    assert(wd2Res.status === 201, 'Withdraw WF2 failed');
    const wd2 = (await wd2Res.json()).data.withdrawal;
    createdWithdrawalIds.push(wd2.id);

    const blockWd2 = await fetch(
      `${BASE_URL}/api/admin/withdrawals/${wd2.id}/mark-paid`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ bankRefCode: 'FT_BLOCK' }),
      },
    );
    assert(blockWd2.status === 409, `Expected 409 block, got ${blockWd2.status}`);

    // Admin chats with buyer & seller, then refunds + HIDDEN
    const chRes = await fetch(`${BASE_URL}/api/chat/threads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ type: 'SUPPORT', orderId: ord2.id, targetUserId: seller.id }),
    });
    assert(chRes.status === 201, 'Admin chat with seller failed');
    const thread = (await chRes.json()).data.thread;
    createdThreadIds.push(thread.id);

    const ref2 = await fetch(`${BASE_URL}/api/admin/orders/${ord2.id}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        decision: 'REFUNDED',
        reason: 'Hàng lỗi màn hình, hoàn tiền người mua và ẩn bài.',
        listingStatus: 'HIDDEN',
      }),
    });
    assert(ref2.status === 200, `Resolve REFUNDED failed: ${ref2.status}`);
    const hiddenCheck = await prisma.listing.findUniqueOrThrow({
      where: { id: listing2.id },
    });
    assert(hiddenCheck.status === 'HIDDEN', 'Listing2 must be HIDDEN');

    // Admin rejects wd2 so temporary 100k is cleanly removed before restoring
    const rejWd2 = await fetch(
      `${BASE_URL}/api/admin/withdrawals/${wd2.id}/reject`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ reason: 'Test cleanup reject' }),
      },
    );
    assert(rejWd2.status === 200, 'Reject wd2 failed');
    await prisma.studentUser.update({
      where: { id: seller.id },
      data: { walletBalance: { decrement: 100_000 } },
    });

    const snap2 = await computeLedgerSnapshot();
    assert(snap2.diff === 0, `Ledger mismatch after WF2: diff=${snap2.diff}`);
    console.log('✓ Workflow 2 passed & accounting balanced (diff = 0)');

    // =========================================================================
    // WORKFLOW 3: Concurrent Guest Payment Conflict + VietQR Quota Top-up
    // =========================================================================
    console.log('\n=== Workflow 3: Guest Payment Race + VietQR Quota Top-up ===');

    const l3Res = await fetch(`${BASE_URL}/api/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({
        courseCode: 'ECOM430984',
        category: 'LAB_KIT',
        title: 'Integration Workflow 3 Kit',
        description: 'Kit thực hành kiểm thử 2 khách thanh toán trùng.',
        price: 110_000,
        condition: 'NEW',
        listingType: 'SELL',
        campusZone: 'LAB_AREA',
        locationScope: 'CAMPUS_CUSTOM',
        customLocationLabel: 'Trước xưởng Cơ khí khu A',
        meetingPointIds: [mp.id],
      }),
    });
    assert(l3Res.status === 201, `Create listing 3 failed: ${l3Res.status}`);
    const listing3 = (await l3Res.json()).data.listing;
    createdListingIds.push(listing3.id);

    const [gaRes, gbRes] = await Promise.all([
      fetch(`${BASE_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing3.id,
          meetingPointId: mp.id,
          meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
          paymentMethod: 'VIETQR',
          guestName: 'Guest A',
          guestPhone: '0901111111',
        }),
      }),
      fetch(`${BASE_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing3.id,
          meetingPointId: mp.id,
          meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
          paymentMethod: 'VIETQR',
          guestName: 'Guest B',
          guestPhone: '0902222222',
        }),
      }),
    ]);
    assert(gaRes.status === 201 && gbRes.status === 201, 'Both guest orders must be created');
    const ordA = (await gaRes.json()).data.order;
    const ordB = (await gbRes.json()).data.order;
    createdOrderIds.push(ordA.id, ordB.id);

    // Both requests keep listing ACTIVE; Seller accepts Guest A (auto-cancels Guest B)
    const accARes = await fetch(`${BASE_URL}/api/orders/${ordA.id}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({ mode: 'VIETQR' }),
    });
    assert(accARes.status === 200, `Seller accept Guest A failed: ${accARes.status}`);
    const cancelledB = await prisma.order.findUniqueOrThrow({ where: { id: ordB.id } });
    assert(cancelledB.status === 'CANCELLED', 'Accepting Guest A must cancel Guest B');

    // Guest A pays first -> PAID + listing3 RESERVED
    const s3a = nextSepay();
    const s3aBody = JSON.stringify({
      id: s3a,
      gateway: 'BIDV',
      transferType: 'in',
      transferAmount: 110_000,
      code: ordA.orderCode,
      referenceCode: `FT_WF3A_${s3a}`,
    });
    const r3a = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
      method: 'POST',
      headers: signSepay(s3aBody, secret),
      body: s3aBody,
    });
    assert(r3a.status === 200 && (await r3a.json()).success === true, 'Guest A payment failed');

    // Simulate rare edge case: Guest B somehow already held an approved QR + listing was SOLD -> triggers CONCURRENT_PAYMENT_CONFLICT
    await prisma.order.update({
      where: { id: ordB.id },
      data: { status: 'MEETUP_SET', sellerConfirmedAt: new Date() },
    });
    await prisma.payment.upsert({
      where: { orderId: ordB.id },
      update: { method: 'VIETQR', amount: 110_000, status: 'PENDING' },
      create: {
        orderId: ordB.id,
        method: 'VIETQR',
        amount: 110_000,
        status: 'PENDING',
        qrPayload: `https://img.vietqr.io/test/${ordB.orderCode}`,
        signatureHash: 'test-conflict-sig',
      },
    });
    await prisma.listing.update({ where: { id: listing3.id }, data: { status: 'SOLD' } });

    // Guest B pays -> auto-escalates to DISPUTED so Admin refunds Guest B!
    const s3b = nextSepay();
    const s3bBody = JSON.stringify({
      id: s3b,
      gateway: 'BIDV',
      transferType: 'in',
      transferAmount: 110_000,
      code: ordB.orderCode,
      referenceCode: `FT_WF3B_${s3b}`,
    });
    const r3b = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
      method: 'POST',
      headers: signSepay(s3bBody, secret),
      body: s3bBody,
    });
    const r3bJson = await r3b.json();
    assert(r3b.status === 200 && r3bJson.reason === 'CONCURRENT_PAYMENT_CONFLICT', 'Guest B must trigger CONCURRENT_PAYMENT_CONFLICT');

    // Seller buys 2 listing slots via VietQR (10.000đ)
    const qQrRes = await fetch(`${BASE_URL}/api/listings/quota`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
      body: JSON.stringify({ slots: 2, paymentMethod: 'VIETQR' }),
    });
    assert(qQrRes.status === 201, 'VietQR quota failed');
    const qQr = (await qQrRes.json()).data.purchase;
    createdQuotaIds.push(qQr.id);

    const s3q = nextSepay();
    const s3qBody = JSON.stringify({
      id: s3q,
      gateway: 'BIDV',
      transferType: 'in',
      transferAmount: 10_000,
      code: qQr.purchaseCode,
      referenceCode: `FT_WF3Q_${s3q}`,
    });
    const r3q = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
      method: 'POST',
      headers: signSepay(s3qBody, secret),
      body: s3qBody,
    });
    assert(r3q.status === 200 && (await r3q.json()).success === true, 'Quota VietQR webhook failed');

    const snap3 = await computeLedgerSnapshot();
    assert(snap3.diff === 0, `Ledger mismatch after WF3: diff=${snap3.diff}`);
    assert(
      snap3.revVietqr === initialSnap.revVietqr + 10_000,
      'VietQR platform revenue must increase by 10.000đ',
    );
    console.log('✓ Workflow 3 passed & accounting balanced (diff = 0)');

    console.log('\nALL 3 MULTI-STEP INTEGRATION WORKFLOWS PASSED (LEDGER DIFF = 0)!');
  } finally {
    if (createdThreadIds.length) {
      await prisma.chatThread.deleteMany({ where: { id: { in: createdThreadIds } } });
    }
    if (createdQuotaIds.length) {
      await prisma.listingQuotaPurchase.deleteMany({ where: { id: { in: createdQuotaIds } } });
    }
    if (createdWithdrawalIds.length) {
      await prisma.walletTransaction.deleteMany({
        where: { withdrawalId: { in: createdWithdrawalIds } },
      });
      await prisma.withdrawalRequest.deleteMany({
        where: { id: { in: createdWithdrawalIds } },
      });
    }
    if (createdSepayIds.length) {
      await prisma.sepayWebhookEvent.deleteMany({
        where: { sepayId: { in: createdSepayIds } },
      });
    }
    if (createdOrderIds.length) {
      await prisma.walletTransaction.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
      await prisma.securityAuditLog.deleteMany({
        where: { targetId: { in: createdOrderIds } },
      });
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    if (createdListingIds.length) {
      await prisma.listing.deleteMany({ where: { id: { in: createdListingIds } } });
    }
    await prisma.studentUser.update({
      where: { id: buyer.id },
      data: {
        walletBalance: buyerInit.walletBalance,
        freeListingQuota: buyerInit.freeListingQuota,
        trustScore: buyerInit.trustScore,
      },
    });
    await prisma.studentUser.update({
      where: { id: seller.id },
      data: {
        walletBalance: sellerInit.walletBalance,
        freeListingQuota: sellerInit.freeListingQuota,
        trustScore: sellerInit.trustScore,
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
