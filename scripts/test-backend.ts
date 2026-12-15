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

async function main() {
  const phaseArg = process.argv.find((a) => a.startsWith('--phase='))?.split('=')[1] || '2';
  if (phaseArg === '2') {
    await runPhase2();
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
