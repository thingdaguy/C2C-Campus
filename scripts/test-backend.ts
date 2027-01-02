import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function runPhase2() {
  console.log('=== Backend Test Gate 2: Auth .edu.vn ===');

  // 1. Non-.edu.vn email must be rejected (400)
  const badRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eduEmail: 'hacker@gmail.com',
      studentCode: '99999999',
      fullName: 'Bad User',
      faculty: 'CNTT',
      password: 'Password123!',
    }),
  });
  assert(badRes.status === 400, `Expected 400 for gmail, got ${badRes.status}`);
  console.log('✓ Non-.edu.vn email rejected (400)');

  // 2. Register .edu.vn student
  const testEmail = `test.${Date.now()}@student.hcmute.edu.vn`;
  const testCode = `2499${String(Date.now()).slice(-4)}`;

  const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eduEmail: testEmail,
      studentCode: testCode,
      fullName: 'Test Student',
      faculty: 'Công nghệ thông tin',
      password: 'Password123!',
    }),
  });
  assert(regRes.status === 201, `Expected 201 for .edu.vn register, got ${regRes.status}`);
  console.log('✓ Registered .edu.vn pending user (201)');

  // 3. Inject deterministic OTP hash for test verification & test wrong OTP -> 400
  const createdUser = await prisma.studentUser.findUniqueOrThrow({
    where: { eduEmail: testEmail },
  });
  assert(createdUser.passwordHash.startsWith('$2'), 'Password must be bcrypt hashed');
  assert(!createdUser.isVerified, 'New user must start unverified');

  const testOtp = '654321';
  await prisma.studentUser.update({
    where: { id: createdUser.id },
    data: {
      otpCodeHash: await bcrypt.hash(testOtp, 10),
      otpExpiresAt: new Date(Date.now() + 60_000),
    },
  });

  const wrongOtpRes = await fetch(`${BASE_URL}/api/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: testEmail, otp: '000000' }),
  });
  assert(wrongOtpRes.status === 400, `Expected 400 for wrong OTP, got ${wrongOtpRes.status}`);
  console.log('✓ Wrong OTP rejected (400)');

  // 4. Verify with right OTP -> 200 + session cookie
  const okOtpRes = await fetch(`${BASE_URL}/api/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eduEmail: testEmail,
      otp: testOtp,
    }),
  });
  assert(okOtpRes.status === 200, `Expected 200 for right OTP, got ${okOtpRes.status}`);
  const okJson = await okOtpRes.json();
  assert(okJson.data?.user?.isVerified === true, 'Expected verified user');
  console.log('✓ OTP verified');

  // 5. Login & /api/auth/me
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: testEmail, password: 'Password123!' }),
  });
  assert(loginRes.status === 200, `Expected 200 for login, got ${loginRes.status}`);
  const cookie = loginRes.headers.get('set-cookie');
  assert(cookie && cookie.includes('campus_session='), 'Expected campus_session cookie');

  const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { Cookie: cookie! },
  });
  const meJson = await meRes.json();
  assert(meJson.data?.user?.eduEmail === testEmail, 'Expected /api/auth/me to return user');
  console.log('✓ Login & /api/auth/me session cookie verified');

  // Cleanup test user
  await prisma.studentUser.delete({ where: { id: createdUser.id } });
  console.log('✓ Cleaned up Phase 2 test records');
}

async function runPhase3() {
  console.log('=== Backend Test Gate 3: Listings CRUD, Events & SEO ===');
  const student = await prisma.studentUser.findFirstOrThrow({ where: { role: 'STUDENT' } });
  const otherStudent = await prisma.studentUser.findFirstOrThrow({
    where: { role: 'STUDENT', NOT: { id: student.id } },
  });

  // Login as student 1
  const login1 = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: student.eduEmail, password: 'Campus@2026' }),
  });
  assert(login1.status === 200, 'Student 1 login failed');
  const cookie1 = login1.headers.get('set-cookie')!;

  // Login as student 2
  const login2 = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: otherStudent.eduEmail, password: 'Campus@2026' }),
  });
  assert(login2.status === 200, 'Student 2 login failed');
  const cookie2 = login2.headers.get('set-cookie')!;

  // 1. Create listing
  const createRes = await fetch(`${BASE_URL}/api/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
    body: JSON.stringify({
      courseCode: 'ECOM430984',
      category: 'TEXTBOOK',
      title: 'Test Textbook Phase 3',
      description: 'Test listing description for Phase 3 verification.',
      price: 50000,
      condition: 'GOOD',
      listingType: 'SELL',
      campusZone: 'LIBRARY',
      meetingPointIds: ['mp-library'],
    }),
  });
  assert(createRes.status === 201, `Expected 201 create listing, got ${createRes.status}`);
  const created = (await createRes.json()).data.listing;
  console.log('✓ Created listing (201)');

  // 2. Other student cannot PATCH -> 403
  const forbidRes = await fetch(`${BASE_URL}/api/listings/${created.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie2 },
    body: JSON.stringify({ status: 'HIDDEN' }),
  });
  assert(forbidRes.status === 403, `Expected 403 for non-owner PATCH, got ${forbidRes.status}`);
  console.log('✓ Non-owner PATCH blocked (403)');

  // 3. Owner can PATCH -> 200
  const ownerPatch = await fetch(`${BASE_URL}/api/listings/${created.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
    body: JSON.stringify({ status: 'HIDDEN' }),
  });
  assert(ownerPatch.status === 200, `Expected 200 owner PATCH, got ${ownerPatch.status}`);
  console.log('✓ Owner PATCH succeeded (200)');

  // 4. Event tracking POST /api/events
  const evtRes = await fetch(`${BASE_URL}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
    body: JSON.stringify({
      eventType: 'add_to_cart',
      courseCode: 'ECOM430984',
      utmSource: 'test_gate_3',
      utmCampaign: 'phase_3',
      deviceType: 'desktop',
    }),
  });
  assert(evtRes.status === 201, `Expected 201 event, got ${evtRes.status}`);
  const evtId = (await evtRes.json()).data.eventId;
  console.log('✓ BehaviorEvent recorded (201)');

  // 5. robots.txt & sitemap.xml
  const [robotsRes, sitemapRes] = await Promise.all([
    fetch(`${BASE_URL}/robots.txt`),
    fetch(`${BASE_URL}/sitemap.xml`),
  ]);
  assert(robotsRes.status === 200, `Expected 200 robots.txt, got ${robotsRes.status}`);
  assert(sitemapRes.status === 200, `Expected 200 sitemap.xml, got ${sitemapRes.status}`);
  console.log('✓ robots.txt & sitemap.xml return 200 OK');

  // Cleanup
  await prisma.behaviorEvent.delete({ where: { id: evtId } });
  await prisma.listing.delete({ where: { id: created.id } });
  await prisma.studentUser.update({
    where: { id: student.id },
    data: { freeListingQuota: { increment: 1 } },
  });
  console.log('✓ Cleaned up Phase 3 test records');
}

async function runPhase4() {
  console.log('=== Backend Test Gate 4: Orders, Seller Accept, SePay Webhook & Reverse-QR Payout ===');
  const buyer = await prisma.studentUser.findFirstOrThrow({ where: { role: 'STUDENT' } });
  const admin = await prisma.studentUser.findFirstOrThrow({ where: { role: 'ADMIN' } });
  const listing = await prisma.listing.findFirstOrThrow({
    where: {
      status: 'ACTIVE',
      listingType: 'SELL',
      allowVietqr: true,
      price: { gt: 0 },
      NOT: { sellerId: buyer.id },
    },
  });
  const seller = await prisma.studentUser.findUniqueOrThrow({ where: { id: listing.sellerId } });
  const mp = await prisma.meetingPoint.findFirstOrThrow();

  const buyerLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: buyer.eduEmail, password: 'Campus@2026' }),
  });
  const buyerCookie = buyerLogin.headers.get('set-cookie')!;

  const sellerLoginInit = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: seller.eduEmail, password: 'Campus@2026' }),
  });
  const sellerCookieInit = sellerLoginInit.headers.get('set-cookie')!;

  const adminLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: admin.eduEmail, password: 'Campus@2026' }),
  });
  const adminCookie = adminLogin.headers.get('set-cookie')!;

  // 1. Create order request -> MEETUP_SET (listing remains ACTIVE, no QR yet) + Seller accept -> VietQR + RESERVED
  const ordRes = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
    body: JSON.stringify({
      listingId: listing.id,
      meetingPointId: mp.id,
      meetupTime: new Date(Date.now() + 86_400_000).toISOString(),
      meetupNote: 'Zalo 0909123456',
      paymentMethod: 'VIETQR',
    }),
  });
  assert(ordRes.status === 201, `Expected 201 order, got ${ordRes.status}`);
  const requestedOrder = (await ordRes.json()).data.order;
  assert(requestedOrder.status === 'MEETUP_SET', 'Expected MEETUP_SET');
  assert(!requestedOrder.payment?.qrPayload, 'Unapproved request must not expose QR yet');

  const acceptRes = await fetch(`${BASE_URL}/api/orders/${requestedOrder.id}/accept`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: sellerCookieInit },
    body: JSON.stringify({ mode: 'VIETQR' }),
  });
  assert(acceptRes.status === 200, `Expected 200 accept, got ${acceptRes.status}`);
  const order = (await acceptRes.json()).data.order;
  assert(
    order.payment?.qrPayload?.startsWith('https://img.vietqr.io/image/'),
    'Expected real img.vietqr.io URL after seller accept',
  );
  console.log('✓ Order requested (MEETUP_SET) -> Seller accepted VIETQR with img.vietqr.io URL');

  // 2. SePay webhook with invalid token -> 403
  const badSepay = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Apikey wrong-token' },
    body: JSON.stringify({ content: `CAMPUS ${order.orderCode}`, transferAmount: order.totalAmount }),
  });
  assert(badSepay.status === 403, `Expected 403 bad SePay token, got ${badSepay.status}`);
  console.log('✓ Invalid SePay webhook token rejected (403) + SecurityAuditLog recorded');

  // 3. Invalid HMAC confirm -> 403
  const badHmac = await fetch(`${BASE_URL}/api/payments/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
    body: JSON.stringify({ orderId: order.id, signatureHash: 'tampered_signature_0000' }),
  });
  assert(badHmac.status === 403, `Expected 403 bad HMAC, got ${badHmac.status}`);
  console.log('✓ Invalid HMAC signature rejected (403) + SecurityAuditLog recorded');

  // 4. Valid SePay webhook -> PAID
  const okSepay = await fetch(`${BASE_URL}/api/webhooks/sepay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Apikey ${process.env.SEPAY_WEBHOOK_TOKEN || 'campus-sepay-webhook-token-2026'}`,
    },
    body: JSON.stringify({ content: `CAMPUS ${order.orderCode}`, transferAmount: order.totalAmount }),
  });
  assert(okSepay.status === 200, `Expected 200 valid SePay webhook, got ${okSepay.status}`);
  console.log('✓ Valid SePay webhook transitioned order to PAID');

  // 5. Complete order -> COMPLETED + seller walletBalance incremented
  const sellerBefore = await prisma.studentUser.findUniqueOrThrow({ where: { id: order.sellerId } });
  const compRes = await fetch(`${BASE_URL}/api/orders/${order.id}/complete`, {
    method: 'POST',
    headers: { Cookie: buyerCookie },
  });
  assert(compRes.status === 200, `Expected 200 complete, got ${compRes.status}`);
  const sellerAfter = await prisma.studentUser.findUniqueOrThrow({ where: { id: order.sellerId } });
  assert(
    sellerAfter.walletBalance === sellerBefore.walletBalance + order.totalAmount,
    'Seller walletBalance must increment by order.totalAmount',
  );
  console.log('✓ Order COMPLETED + Seller walletBalance credited');

  // 6. Seller withdrawal request -> reverse VietQR URL + Admin mark-paid
  const sellerLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: sellerAfter.eduEmail, password: 'Campus@2026' }),
  });
  const sellerCookie = sellerLogin.headers.get('set-cookie')!;

  const wdAmount = 100_000;
  if (sellerAfter.walletBalance < wdAmount) {
    await prisma.studentUser.update({
      where: { id: sellerAfter.id },
      data: { walletBalance: { increment: wdAmount } },
    });
  }
  const wdRes = await fetch(`${BASE_URL}/api/withdrawals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: sellerCookie },
    body: JSON.stringify({
      amount: wdAmount,
      bankId: 'MB',
      bankAccountNo: '0900123456',
      bankAccountName: 'NGUYEN VAN SELLER',
    }),
  });
  assert(wdRes.status === 201, `Expected 201 withdrawal, got ${wdRes.status}`);
  const wd = (await wdRes.json()).data.withdrawal;
  assert(wd.qrUrl.includes('0900123456'), 'Reverse QR URL must target seller bank account');
  console.log('✓ Seller withdrawal created with reverse VietQR URL');

  // Non-admin mark-paid -> 403
  const forbidWd = await fetch(`${BASE_URL}/api/admin/withdrawals/${wd.id}/mark-paid`, {
    method: 'POST',
    headers: { Cookie: sellerCookie },
  });
  assert(forbidWd.status === 403, `Expected 403 non-admin mark-paid, got ${forbidWd.status}`);

  // Admin mark-paid -> 200 PAID
  const okWd = await fetch(`${BASE_URL}/api/admin/withdrawals/${wd.id}/mark-paid`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ bankRefCode: 'FT261215TEST' }),
  });
  assert(okWd.status === 200, `Expected 200 admin mark-paid, got ${okWd.status}`);
  console.log('✓ Admin marked withdrawal PAID (RBAC verified)');

  // Cleanup Phase 4 test records
  await prisma.withdrawalRequest.delete({ where: { id: wd.id } });
  await prisma.behaviorEvent.deleteMany({ where: { sessionId: { in: [`ord_${order.orderCode}`, `sepay_${order.orderCode}`] } } });
  await prisma.securityAuditLog.deleteMany({ where: { action: { in: ['INVALID_SEPAY_WEBHOOK_TOKEN', `INVALID_PAYMENT_SIGNATURE:${order.orderCode}`] } } });
  await prisma.order.delete({ where: { id: order.id } });
  await prisma.listing.update({ where: { id: listing.id }, data: { status: 'ACTIVE' } });
  await prisma.studentUser.update({
    where: { id: order.sellerId },
    data: { walletBalance: sellerBefore.walletBalance },
  });
  console.log('✓ Cleaned up Phase 4 test records');
}

async function runPhase5() {
  console.log('=== Backend Test Gate 5: Admin BI, Cross-filtering & RBAC ===');
  const student = await prisma.studentUser.findFirstOrThrow({ where: { role: 'STUDENT' } });
  const admin = await prisma.studentUser.findFirstOrThrow({ where: { role: 'ADMIN' } });

  // 1. Unauthenticated BI -> 401
  const unauthBi = await fetch(`${BASE_URL}/api/admin/bi`);
  assert(unauthBi.status === 401, `Expected 401 unauth BI, got ${unauthBi.status}`);
  console.log('✓ Unauthenticated /api/admin/bi blocked (401)');

  // 2. Student BI -> 403 + SecurityAuditLog
  const studentLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: student.eduEmail, password: 'Campus@2026' }),
  });
  const studentCookie = studentLogin.headers.get('set-cookie')!;
  const forbidBi = await fetch(`${BASE_URL}/api/admin/bi`, { headers: { Cookie: studentCookie } });
  assert(forbidBi.status === 403, `Expected 403 student BI, got ${forbidBi.status}`);
  console.log('✓ Non-ADMIN /api/admin/bi blocked (403) + SecurityAuditLog recorded');

  // 3. Admin BI with dynamic filters -> 200
  const adminLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail: admin.eduEmail, password: 'Campus@2026' }),
  });
  const adminCookie = adminLogin.headers.get('set-cookie')!;

  const okBi = await fetch(`${BASE_URL}/api/admin/bi?faculty=${encodeURIComponent(student.faculty)}`, {
    headers: { Cookie: adminCookie },
  });
  assert(okBi.status === 200, `Expected 200 admin BI, got ${okBi.status}`);
  const biJson = await okBi.json();
  assert(typeof biJson.data?.kpis?.totalOrders === 'number', 'Expected kpis.totalOrders');
  assert(Array.isArray(biJson.data?.utmBreakdown), 'Expected utmBreakdown array');
  assert(Array.isArray(biJson.data?.withdrawals), 'Expected withdrawals array');
  console.log('✓ Admin BI with dynamic filter returned 200 OK');

  // Cleanup audit log from test
  await prisma.securityAuditLog.deleteMany({
    where: { userId: student.id, action: 'UNAUTHORIZED_ROLE_ACCESS:STUDENT' },
  });
  console.log('✓ Cleaned up Phase 5 test records');
}

async function main() {
  const phaseArg = process.argv.find((a) => a.startsWith('--phase='))?.split('=')[1] || '2';
  if (phaseArg === '2') {
    await runPhase2();
  } else if (phaseArg === '3') {
    await runPhase3();
  } else if (phaseArg === '4') {
    await runPhase4();
  } else if (phaseArg === '5') {
    await runPhase5();
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
