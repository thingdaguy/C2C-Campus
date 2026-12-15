import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function runPhase2() {
  console.log('=== Backend Test Gate 2: Auth .edu.vn & Referral ===');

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

  // 2. Register .edu.vn with referralCode of seeded student '22110001'
  const inviterBefore = await prisma.studentUser.findFirstOrThrow({
    where: { role: 'STUDENT' },
  });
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
      referralCode: inviterBefore.studentCode,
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

  // 4. Verify with right OTP -> 200 + referral bonus + session cookie
  const okOtpRes = await fetch(`${BASE_URL}/api/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eduEmail: testEmail,
      otp: testOtp,
      referralCode: inviterBefore.studentCode,
    }),
  });
  assert(okOtpRes.status === 200, `Expected 200 for right OTP, got ${okOtpRes.status}`);
  const okJson = await okOtpRes.json();
  assert(okJson.data?.referralRedeemed === true, 'Expected referralRedeemed = true');

  const inviterAfter = await prisma.studentUser.findUniqueOrThrow({
    where: { id: inviterBefore.id },
  });
  assert(
    inviterAfter.freeListingQuota === inviterBefore.freeListingQuota + 1,
    'Inviter freeListingQuota must increment by 1',
  );
  console.log('✓ OTP verified + ReferralInvite redeemed (+1 quota)');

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

  // Cleanup test user & referral
  await prisma.referralInvite.deleteMany({ where: { inviteeEmail: testEmail } });
  await prisma.studentUser.update({
    where: { id: inviterBefore.id },
    data: { freeListingQuota: inviterBefore.freeListingQuota },
  });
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
      pointValue: 50,
      condition: 'GOOD',
      listingType: 'SELL',
      campusZone: 'LIBRARY',
      meetingPointIds: ['mp-01'],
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

async function main() {
  const phaseArg = process.argv.find((a) => a.startsWith('--phase='))?.split('=')[1] || '2';
  if (phaseArg === '2') {
    await runPhase2();
  } else if (phaseArg === '3') {
    await runPhase3();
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
