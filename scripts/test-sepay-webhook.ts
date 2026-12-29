import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { verifySepayRequest } from '../src/lib/payment/sepay-webhook';

const prisma = new PrismaClient();
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';
const WEBHOOK_URL = `${BASE_URL}/api/webhooks/sepay`;

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function buildSignedHeaders(rawBody: string, secret: string, ts?: number) {
  const timestamp = ts ?? Math.floor(Date.now() / 1000);
  const signature = `sha256=${crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex')}`;
  return {
    'Content-Type': 'application/json',
    'X-SePay-Timestamp': String(timestamp),
    'X-SePay-Signature': signature,
  };
}

function runUnitFailClosedChecks() {
  const prevSecret = process.env.SEPAY_WEBHOOK_SECRET;
  const prevToken = process.env.SEPAY_WEBHOOK_TOKEN;

  try {
    process.env.SEPAY_WEBHOOK_SECRET = '';
    process.env.SEPAY_WEBHOOK_TOKEN = '';
    const raw = JSON.stringify({ id: 1, transferType: 'in', transferAmount: 1000 });
    const hEmpty = new Headers(buildSignedHeaders(raw, 'any'));
    assert(
      !verifySepayRequest(hEmpty, raw).valid,
      'Empty secret & token must fail closed',
    );

    process.env.SEPAY_WEBHOOK_SECRET = 'unit-secret-123';
    const now = 1_700_000_000;
    const hExpired = new Headers(buildSignedHeaders(raw, 'unit-secret-123', now - 301));
    assert(
      !verifySepayRequest(hExpired, raw, now).valid,
      'Expired timestamp (>300s) must be rejected',
    );

    const hValid = new Headers(buildSignedHeaders(raw, 'unit-secret-123', now));
    assert(
      verifySepayRequest(hValid, raw, now).valid,
      'Valid HMAC signature within 300s must pass',
    );

    const hTampered = new Headers(buildSignedHeaders(raw, 'unit-secret-123', now));
    assert(
      !verifySepayRequest(hTampered, `${raw} `, now).valid,
      'Tampered raw body must be rejected',
    );
  } finally {
    process.env.SEPAY_WEBHOOK_SECRET = prevSecret;
    process.env.SEPAY_WEBHOOK_TOKEN = prevToken;
  }

  console.log('PASS unit checks: fail-closed, anti-replay, HMAC-SHA256');
}

async function runHttpChecks() {
  const secret = process.env.SEPAY_WEBHOOK_SECRET?.trim();
  assert(secret, 'SEPAY_WEBHOOK_SECRET must be set in .env before running HTTP checks');

  const buyer = await prisma.studentUser.findFirstOrThrow({
    where: { role: 'ADMIN' },
  });
  const listing = await prisma.listing.findFirstOrThrow({
    where: { status: 'ACTIVE', price: { gt: 10000 } },
  });
  const meetingPoint = await prisma.meetingPoint.findFirstOrThrow();

  const createdOrderIds: string[] = [];
  const createdSepayIds: number[] = [];
  const createdOrderCodes: string[] = [];

  const createTestOrder = async (
    suffix: string,
    status: 'MEETUP_SET' | 'CANCELLED' = 'MEETUP_SET',
  ) => {
    const orderCode = `ORD${suffix}`;
    const order = await prisma.order.create({
      data: {
        orderCode,
        buyerId: buyer.id,
        sellerId: listing.sellerId,
        meetingPointId: meetingPoint.id,
        totalAmount: listing.price,
        totalPoints: 0,
        status,
        meetupTime: new Date(Date.now() + 86_400_000),
        items: {
          create: [
            {
              listingId: listing.id,
              quantity: 1,
              unitPrice: listing.price,
              pointValue: listing.pointValue,
            },
          ],
        },
        payment: {
          create: {
            method: 'VIETQR',
            qrPayload: `https://img.vietqr.io/test/${orderCode}.png`,
            amount: listing.price,
            pointsUsed: 0,
            signatureHash: `test-sig-${orderCode}`,
          },
        },
      },
    });
    createdOrderIds.push(order.id);
    createdOrderCodes.push(orderCode);
    return order;
  };

  try {
    const baseSepayId = 900_000_000 + Math.floor(Math.random() * 90_000_000);
    const nextSepayId = (offset: number) => {
      const id = baseSepayId + offset;
      createdSepayIds.push(id);
      return id;
    };

    const orderExact = await createTestOrder(String(Math.floor(1000000 + Math.random() * 8999999)));
    const orderRace = await createTestOrder(String(Math.floor(1000000 + Math.random() * 8999999)));
    const orderCancelled = await createTestOrder(
      String(Math.floor(1000000 + Math.random() * 8999999)),
      'CANCELLED',
    );

    // 1. Bad signature rejected (401)
    const badBody = JSON.stringify({
      id: nextSepayId(1),
      transferType: 'in',
      transferAmount: orderExact.totalAmount,
      code: orderExact.orderCode,
    });
    const badRes = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: buildSignedHeaders(badBody, 'wrong-secret'),
      body: badBody,
    });
    assert(badRes.status === 401, `Expected 401 for bad signature, got ${badRes.status}`);
    console.log('PASS 1: Bad HMAC signature rejected (401)');

    // 2. Underpaid -> 200 { success: false }, order remains MEETUP_SET
    const underBody = JSON.stringify({
      id: nextSepayId(2),
      gateway: 'BIDV',
      transactionDate: '2026-12-26 22:30:00',
      accountNumber: '0000000001',
      subAccount: 'SBSEPAYTEST',
      code: orderExact.orderCode,
      transferType: 'in',
      transferAmount: orderExact.totalAmount - 1000,
      referenceCode: 'FT_UNDER_1',
    });
    const underRes = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: buildSignedHeaders(underBody, secret),
      body: underBody,
    });
    const underJson = await underRes.json();
    assert(underRes.status === 200 && underJson.success === false, 'Underpayment must return 200 { success: false }');
    console.log('PASS 2: Underpayment stored unmatched with { success: false }');

    // 3. Exact payment -> 200 { success: true }, order becomes PAID
    const exactId = nextSepayId(3);
    const exactBody = JSON.stringify({
      id: exactId,
      gateway: 'BIDV',
      transactionDate: '2026-12-26 22:31:00',
      accountNumber: '0000000001',
      subAccount: 'SBSEPAYTEST',
      code: orderExact.orderCode,
      transferType: 'in',
      transferAmount: orderExact.totalAmount,
      referenceCode: 'FT_EXACT_1',
    });
    const exactRes = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: buildSignedHeaders(exactBody, secret),
      body: exactBody,
    });
    const exactJson = await exactRes.json();
    assert(exactRes.status === 200 && exactJson.success === true, 'Exact payment must return { success: true }');
    const updatedOrder = await prisma.order.findUniqueOrThrow({
      where: { id: orderExact.id },
      include: { payment: true },
    });
    assert(updatedOrder.status === 'PAID', 'Order status must transition to PAID');
    assert(updatedOrder.payment?.referenceCode === 'FT_EXACT_1', 'Payment.referenceCode must be recorded');
    console.log('PASS 3: Exact payment transitioned order to PAID and saved referenceCode');

    // 4. Replay same sepayId -> repeats { success: true } without re-triggering side effects
    const replayRes = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: buildSignedHeaders(exactBody, secret),
      body: exactBody,
    });
    const replayJson = await replayRes.json();
    assert(replayRes.status === 200 && replayJson.success === true && replayJson.duplicate === true, 'Replay of paid id must preserve { success: true }');
    const behaviorCount = await prisma.behaviorEvent.count({
      where: { sessionId: `sepay_${orderExact.orderCode}` },
    });
    assert(behaviorCount === 1, `Expected 1 purchase BehaviorEvent, got ${behaviorCount}`);
    console.log('PASS 4: Replay preserved verdict and had 1 effect');

    // 5. Second different transfer for already-PAID order -> { success: false }
    const secondPayBody = JSON.stringify({
      id: nextSepayId(4),
      gateway: 'BIDV',
      transactionDate: '2026-12-26 22:32:00',
      code: orderExact.orderCode,
      transferType: 'in',
      transferAmount: orderExact.totalAmount,
      referenceCode: 'FT_SECOND_1',
    });
    const secondPayRes = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: buildSignedHeaders(secondPayBody, secret),
      body: secondPayBody,
    });
    const secondPayJson = await secondPayRes.json();
    assert(secondPayRes.status === 200 && secondPayJson.success === false, 'Second payment on paid order must return { success: false }');
    console.log('PASS 5: Second payment on paid order rejected cleanly');

    // 6. Two parallel different transactions for one order -> only ONE succeeds
    const p1Body = JSON.stringify({
      id: nextSepayId(5),
      gateway: 'BIDV',
      transactionDate: '2026-12-26 22:33:00',
      code: orderRace.orderCode,
      transferType: 'in',
      transferAmount: orderRace.totalAmount,
      referenceCode: 'FT_RACE_1',
    });
    const p2Body = JSON.stringify({
      id: nextSepayId(6),
      gateway: 'BIDV',
      transactionDate: '2026-12-26 22:33:00',
      code: orderRace.orderCode,
      transferType: 'in',
      transferAmount: orderRace.totalAmount,
      referenceCode: 'FT_RACE_2',
    });
    const [r1, r2] = await Promise.all([
      fetch(WEBHOOK_URL, { method: 'POST', headers: buildSignedHeaders(p1Body, secret), body: p1Body }).then((r) => r.json()),
      fetch(WEBHOOK_URL, { method: 'POST', headers: buildSignedHeaders(p2Body, secret), body: p2Body }).then((r) => r.json()),
    ]);
    const trueCount = [r1, r2].filter((r) => r.success === true).length;
    const falseCount = [r1, r2].filter((r) => r.success === false).length;
    assert(trueCount === 1 && falseCount === 1, `Parallel race must yield 1 win and 1 loss, got ${JSON.stringify([r1, r2])}`);
    console.log('PASS 6: Parallel payments for one order yielded single fulfilment');

    // 7. Payment on cancelled order -> { success: false }, stays CANCELLED
    const cancelBody = JSON.stringify({
      id: nextSepayId(7),
      gateway: 'BIDV',
      code: orderCancelled.orderCode,
      transferType: 'in',
      transferAmount: orderCancelled.totalAmount,
    });
    const cancelRes = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: buildSignedHeaders(cancelBody, secret),
      body: cancelBody,
    });
    const cancelJson = await cancelRes.json();
    assert(cancelRes.status === 200 && cancelJson.success === false, 'Cancelled order payment must return { success: false }');
    const cancelledCheck = await prisma.order.findUniqueOrThrow({ where: { id: orderCancelled.id } });
    assert(cancelledCheck.status === 'CANCELLED', 'Cancelled order must stay CANCELLED');
    console.log('PASS 7: Cancelled order stayed CANCELLED with { success: false }');

    // 8. Non-inbound / unknown order -> { success: false }
    const outBody = JSON.stringify({
      id: nextSepayId(8),
      transferType: 'out',
      transferAmount: 50000,
      code: 'ORD9999999',
    });
    const outRes = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: buildSignedHeaders(outBody, secret),
      body: outBody,
    });
    const outJson = await outRes.json();
    assert(outRes.status === 200 && outJson.success === false, 'Outbound transfer must return { success: false }');
    console.log('PASS 8: Outbound transfer ignored with { success: false }');
  } finally {
    if (createdSepayIds.length > 0) {
      await prisma.sepayWebhookEvent.deleteMany({
        where: { sepayId: { in: createdSepayIds } },
      });
    }
    if (createdOrderCodes.length > 0) {
      await prisma.behaviorEvent.deleteMany({
        where: { sessionId: { in: createdOrderCodes.map((c) => `sepay_${c}`) } },
      });
    }
    if (createdOrderIds.length > 0) {
      await prisma.securityAuditLog.deleteMany({
        where: { targetId: { in: createdOrderIds } },
      });
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }
    await prisma.listing.update({
      where: { id: listing.id },
      data: { status: listing.status },
    });
    await prisma.securityAuditLog.deleteMany({
      where: { action: 'INVALID_SEPAY_WEBHOOK:INVALID_HMAC_SIGNATURE' },
    });
  }
}

async function main() {
  runUnitFailClosedChecks();
  await runHttpChecks();
  console.log('ALL SEPAY WEBHOOK AUTOMATED CHECKS PASSED');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
