import fs from 'node:fs';
import { chromium } from 'playwright';
import { PrismaClient } from '@prisma/client';
import { getPrismaAiReadOnly } from '../src/lib/prisma';
import { adminRepository } from '../src/modules/admin/admin.repository';
import { getAnalytics } from '../src/modules/admin/analytics.service';
import {
  AI_SQL_MAX_ROWS,
  executeReadOnlySql,
  truncateRowsPayload,
  validateAndWrapReadOnlySql,
} from '../src/modules/admin/ai-sql-guard';

function loadEnv() {
  if (typeof process.loadEnvFile === 'function' && fs.existsSync('.env')) {
    process.loadEnvFile('.env');
  }
}

loadEnv();

const prisma = new PrismaClient();
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const SHOT_PATH =
  process.env.AI_SHOT_PATH ||
  'C:/Users/hp/.gemini/antigravity/brain/e2133672-09f0-4cdd-9fda-d6ebeba68b47/screenshots/admin_ai_assistant_live.png';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`AI GUARD ASSERTION FAILED: ${msg}`);
}

async function expectThrows(fn: () => unknown | Promise<unknown>, label: string) {
  let threw = false;
  try {
    await fn();
  } catch {
    threw = true;
  }
  assert(threw, `Expected failure for: ${label}`);
}

async function loginCookie(eduEmail: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eduEmail, password: 'Campus@2026' }),
  });
  assert(res.status === 200, `Login failed for ${eduEmail}: ${res.status}`);
  return (res.headers.get('set-cookie') || '').split(';')[0]!;
}

async function run() {
  const aiDb = getPrismaAiReadOnly();
  const auditStartedAt = new Date();

  try {
    console.log('=== 1. AST & SQL Guardrail Verification ===');
    const badQueries = [
      ['semicolon', 'SELECT id FROM "Listing";'],
      ['multi statement', 'SELECT 1; DROP TABLE "Listing"'],
      ['line comment', 'SELECT id FROM "Listing" -- bypass'],
      ['block comment', 'SELECT id /* comment */ FROM "Listing"'],
      ['UPDATE', 'UPDATE "Listing" SET price = 0'],
      ['DELETE', 'DELETE FROM "Listing"'],
      ['DROP', 'DROP TABLE "Order"'],
      ['SELECT INTO', 'SELECT * INTO temp_tbl FROM "Listing"'],
      ['FOR UPDATE', 'SELECT id FROM "Order" FOR UPDATE'],
      ['pg_sleep', 'SELECT pg_sleep(5)'],
      ['disallowed table ChatMessage', 'SELECT content FROM "ChatMessage"'],
      ['system catalog pg_catalog', 'SELECT rolname FROM pg_catalog.pg_roles'],
      ['information_schema', 'SELECT table_name FROM information_schema.tables'],
    ];

    for (const [label, q] of badQueries) {
      await expectThrows(() => validateAndWrapReadOnlySql(q), label);
    }

    const cteOk = validateAndWrapReadOnlySql(
      'WITH top_ord AS (SELECT "sellerId", "totalAmount" FROM "Order" LIMIT 500) SELECT "sellerId", "totalAmount" FROM top_ord',
    );
    assert(
      cteOk.wrappedSql.includes(`LIMIT ${AI_SQL_MAX_ROWS}`),
      'Wrapped SQL must enforce LIMIT 50',
    );

    const bigRows = Array.from({ length: 40 }, (_, i) => ({
      id: `row-${i}`,
      longText: 'A'.repeat(230),
    }));
    const trimmed = truncateRowsPayload(bigRows, 1500);
    assert(
      trimmed.truncated === true && JSON.stringify(trimmed.rows).length <= 1500,
      'Payload truncation must respect maxChars budget',
    );
    console.log('✓ All 13 malicious/disallowed SQL inputs blocked by AST guard + payload trimmed cleanly');

    console.log('=== 2. Real Neon ai_readonly Engine Isolation & Code Reuse ===');
    const timeouts = await aiDb.$queryRawUnsafe<
      Array<{ stmt_to: string; lock_to: string }>
    >(
      `SELECT current_setting('statement_timeout') AS stmt_to, current_setting('lock_timeout') AS lock_to`,
    );
    assert(timeouts[0]?.stmt_to === '5s', `Expected 5s statement_timeout, got ${timeouts[0]?.stmt_to}`);
    assert(timeouts[0]?.lock_to === '2s', `Expected 2s lock_timeout, got ${timeouts[0]?.lock_to}`);

    const dbDeniedChecks: Array<[string, string]> = [
      ['UPDATE via ai_readonly', 'UPDATE "Listing" SET "viewCount" = "viewCount"'],
      ['DELETE via ai_readonly', 'DELETE FROM "Listing" WHERE id = \'non-existent\''],
      ['INSERT via ai_readonly', 'INSERT INTO "Course" ("id","courseCode","courseName","faculty","semesterWeek","seoSlug") VALUES (\'x\',\'X\',\'X\',\'X\',1,\'x\')'],
      ['PII StudentUser.passwordHash', 'SELECT "passwordHash" FROM "StudentUser" LIMIT 1'],
      ['PII Order.qrCheckinToken', 'SELECT "qrCheckinToken" FROM "Order" LIMIT 1'],
      ['PII Order.guestPhone', 'SELECT "guestPhone" FROM "Order" LIMIT 1'],
      ['Secret Payment.signatureHash', 'SELECT "signatureHash" FROM "Payment" LIMIT 1'],
      ['Secret SepayWebhookEvent.rawPayload', 'SELECT "rawPayload" FROM "SepayWebhookEvent" LIMIT 1'],
      ['Private ChatMessage', 'SELECT "content" FROM "ChatMessage" LIMIT 1'],
    ];

    for (const [label, sql] of dbDeniedChecks) {
      await expectThrows(() => aiDb.$queryRawUnsafe(sql), label);
    }

    const cappedResult = await executeReadOnlySql(
      'SELECT "orderCode", "totalAmount", "status" FROM "Order" ORDER BY "createdAt" DESC LIMIT 200',
    );
    assert(
      cappedResult.rowCount > 0 && cappedResult.rowCount <= AI_SQL_MAX_ROWS,
      `Expected 1..50 rows, got ${cappedResult.rowCount}`,
    );

    const [overviewOwner, overviewAi, biAi] = await Promise.all([
      adminRepository.overview(prisma),
      adminRepository.overview(aiDb),
      getAnalytics({}, aiDb),
    ]);
    assert(
      overviewOwner.cashflow.bankNetCash === overviewAi.cashflow.bankNetCash &&
        overviewOwner.cashflow.reconciliationDiff === overviewAi.cashflow.reconciliationDiff,
      'Reused overview(aiDb) must match Dashboard overview(prisma) 100%',
    );
    assert(
      biAi.kpis.platformRevenue === overviewOwner.cashflow.platformRevenueTotal,
      'Reused getAnalytics(aiDb) must match platform revenue 100%',
    );
    console.log('✓ Neon ai_readonly role enforced (5s/2s timeout, writes & PII blocked, LIMIT 50 capped, reused services matched 100%)');

    console.log('=== 3. Endpoint RBAC Isolation ===');
    const [student, moderator] = await Promise.all([
      prisma.studentUser.findFirstOrThrow({ where: { role: 'STUDENT', status: 'ACTIVE' } }),
      prisma.studentUser.findFirstOrThrow({ where: { role: 'MODERATOR', status: 'ACTIVE' } }),
    ]);

    const guestRes = await fetch(`${BASE_URL}/api/admin/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ id: '1', role: 'user', parts: [{ type: 'text', text: 'hi' }] }] }),
    });
    assert(guestRes.status === 401, `Guest must get 401, got ${guestRes.status}`);

    const [stuCookie, modCookie] = await Promise.all([
      loginCookie(student.eduEmail),
      loginCookie(moderator.eduEmail),
    ]);

    const [stuRes, modRes] = await Promise.all([
      fetch(`${BASE_URL}/api/admin/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: stuCookie },
        body: JSON.stringify({ messages: [{ id: '1', role: 'user', parts: [{ type: 'text', text: 'hi' }] }] }),
      }),
      fetch(`${BASE_URL}/api/admin/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: modCookie },
        body: JSON.stringify({ messages: [{ id: '1', role: 'user', parts: [{ type: 'text', text: 'hi' }] }] }),
      }),
    ]);
    assert(stuRes.status === 403 && modRes.status === 403, `Expected 403 for STUDENT/MODERATOR, got ${stuRes.status}/${modRes.status}`);
    console.log('✓ /api/admin/assistant blocked Guest (401), STUDENT (403), MODERATOR (403)');

    console.log('=== 4. Live Gemini Streaming & Playwright UI (/admin/assistant) ===');
    const browser = await chromium.launch({ headless: true });
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
      const page = await ctx.newPage();
      const pageErrors: string[] = [];
      page.on('pageerror', (e) => pageErrors.push(e.message));

      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
      await Promise.all([
        page.waitForURL((u) => u.pathname.startsWith('/admin'), { timeout: 20000 }),
        page.getByRole('button', { name: 'Admin Demo' }).click(),
      ]);

      await page.getByRole('link', { name: 'Trợ lý BI' }).first().click();
      await page.waitForURL((u) => u.pathname === '/admin/assistant', { timeout: 15000 });
      await page.getByRole('heading', { name: /Trợ lý AI BI/ }).waitFor({ state: 'visible', timeout: 10000 });
      await page.screenshot({
        path: 'C:/Users/hp/.gemini/antigravity/brain/e2133672-09f0-4cdd-9fda-d6ebeba68b47/screenshots/admin_ai_empty.png',
        fullPage: true,
      });

      // Question 1: Function tool getLedgerAndOverview
      await page
        .getByRole('button', {
          name: /Đối soát 2 dòng tiền/,
        })
        .click();

      await page.getByRole('button', { name: 'Hỏi AI' }).waitFor({ state: 'visible', timeout: 45000 });
      await page
        .getByText(/40\.000|26\.144\.000|32\.018\.000|5\.004\.000/)
        .first()
        .waitFor({ state: 'visible', timeout: 15000 });

      // Question 2: Text-to-SQL via runReadOnlySql
      const input = page.locator('textarea');
      await input.fill(
        'Dùng SQL truy vấn top 5 khoa của người bán có tổng số đơn hàng nhiều nhất từ bảng Order và StudentUser.',
      );
      await page.getByRole('button', { name: 'Hỏi AI' }).click();
      await page.getByRole('button', { name: 'Hỏi AI' }).waitFor({ state: 'visible', timeout: 45000 });
      await page
        .getByText(/Truy vấn dữ liệu trực tiếp/)
        .first()
        .waitFor({ state: 'visible', timeout: 15000 });

      // Expand SQL details to verify executed SQL is inspectable
      await page
        .locator('details summary', { hasText: 'Truy vấn dữ liệu trực tiếp' })
        .first()
        .click();

      await page.screenshot({ path: SHOT_PATH, fullPage: true });
      assert(pageErrors.length === 0, `Page errors on /admin/assistant: ${pageErrors.join('; ')}`);

      const sqlLogs = await prisma.securityAuditLog.count({
        where: {
          action: 'ADMIN_AI_SQL_QUERY',
          createdAt: { gte: auditStartedAt },
        },
      });
      assert(sqlLogs >= 1, 'Expected ADMIN_AI_SQL_QUERY entry in SecurityAuditLog');

      await ctx.close();
      console.log('✓ Live Gemini 3 Flash streaming, Function Tool ledger match, and Read-Only Text-to-SQL verified in Playwright!');
    } finally {
      await browser.close();
    }
  } finally {
    await prisma.securityAuditLog.deleteMany({
      where: {
        createdAt: { gte: auditStartedAt },
        action: {
          in: [
            'ADMIN_AI_SQL_QUERY',
            'FORBIDDEN_PERMISSION:admin:operations:STUDENT',
            'FORBIDDEN_PERMISSION:admin:operations:MODERATOR',
          ],
        },
      },
    });
    await aiDb.$disconnect().catch(() => undefined);
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
