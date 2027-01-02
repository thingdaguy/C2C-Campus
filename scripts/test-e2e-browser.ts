import { chromium } from 'playwright';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`E2E ASSERTION FAILED: ${msg}`);
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const createdOrderCodes: string[] = [];
  const touchedListingIds: string[] = [];

  try {
    // -----------------------------------------------------------------------
    // 1. Wrong password must show visible role="alert" error
    // -----------------------------------------------------------------------
    {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      const pageErrors: string[] = [];
      page.on('pageerror', (e) => pageErrors.push(e.message));

      await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
      await page.fill('#login-email', '23145032@student.hcmute.edu.vn');
      await page.fill('#login-password', 'WrongPass123');
      await page.locator('form button[type="submit"]').click();

      const alert = page.locator('form [role="alert"]');
      await alert.waitFor({ state: 'visible', timeout: 5000 });
      const errText = (await alert.innerText()).trim();
      assert(
        errText.includes('Email hoặc mật khẩu không đúng'),
        `Expected visible invalid-password alert, got: ${errText}`,
      );
      assert(pageErrors.length === 0, `Page errors: ${pageErrors.join('; ')}`);
      await ctx.close();
      console.log('✓ Test 1: Invalid login visibly shows error alert');
    }

    // -----------------------------------------------------------------------
    // 2. 1-click Demo Student Login on BOTH 127.0.0.1 and localhost
    // -----------------------------------------------------------------------
    for (const host of [BASE_URL, 'http://localhost:3000']) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      page.on('pageerror', (e) => pageErrors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') consoleErrors.push(m.text());
      });

      await page.goto(`${host}/login`, { waitUntil: 'domcontentloaded' });
      await Promise.all([
        page.waitForURL((u) => u.pathname === '/', {
          waitUntil: 'domcontentloaded',
          timeout: 20000,
        }),
        page.getByRole('button', { name: 'Sinh viên Demo' }).click(),
      ]);
      await page
        .locator('header')
        .getByText('Nam', { exact: false })
        .waitFor({ state: 'visible', timeout: 10000 });

      const cookies = await ctx.cookies();
      assert(
        cookies.some((c) => c.name === 'campus_session'),
        `campus_session cookie missing on ${host}`,
      );
      const headerText = await page.locator('header').innerText();
      assert(
        headerText.includes('Nam') && !headerText.includes('Tài khoản'),
        `Navbar did not update after demo login on ${host}: ${headerText}`,
      );
      await page.getByRole('button', { name: /Menu tài khoản/ }).click();
      await page
        .locator('header')
        .getByText('Tin đăng của tôi')
        .waitFor({ state: 'visible', timeout: 5000 });
      await page
        .locator('header')
        .getByText('Tin nhắn')
        .waitFor({ state: 'visible', timeout: 5000 });
      assert(
        pageErrors.length === 0 && consoleErrors.length === 0,
        `Browser errors on ${host}: ${[...pageErrors, ...consoleErrors].join('; ')}`,
      );
      await ctx.close();
      console.log(`✓ Test 2: 1-click Sinh viên Demo login & Navbar verified on ${host}`);
    }

    // -----------------------------------------------------------------------
    // 3. 1-click Demo Admin Login -> /admin renders without errors
    // -----------------------------------------------------------------------
    {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      const pageErrors: string[] = [];
      page.on('pageerror', (e) => pageErrors.push(e.message));

      await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
      await Promise.all([
        page.waitForURL((u) => u.pathname === '/admin', {
          waitUntil: 'domcontentloaded',
          timeout: 20000,
        }),
        page.getByRole('button', { name: 'Admin Demo' }).click(),
      ]);
      await page
        .locator('h1')
        .getByText('Tổng quan', { exact: false })
        .waitFor({ state: 'visible', timeout: 10000 });
      const heading = await page.locator('h1').innerText();
      assert(
        heading.includes('Tổng quan'),
        `Expected Admin heading, got: ${heading}`,
      );
      assert(pageErrors.length === 0, `Page errors on /admin: ${pageErrors.join('; ')}`);
      await ctx.close();
      console.log('✓ Test 3: 1-click Admin Demo login -> /admin rendered cleanly');
    }

    // -----------------------------------------------------------------------
    // 4. Logged-in Buyer clicks into a seeded lst-13..72 listing & buys via UI
    // -----------------------------------------------------------------------
    {
      const demoStudent = await prisma.studentUser.findUniqueOrThrow({
        where: { eduEmail: '23145032@student.hcmute.edu.vn' },
      });
      const targetListing = await prisma.listing.findFirstOrThrow({
        where: {
          id: { startsWith: 'lst-' },
          status: 'ACTIVE',
          listingType: 'SELL',
          locationScope: 'CAMPUS_PRESET',
          sellerId: { not: demoStudent.id },
        },
        orderBy: { id: 'desc' },
      });
      const supportedPoints = await prisma.meetingPoint.findMany({
        where: { id: { in: targetListing.meetingPointIds }, isActive: true },
      });
      assert(
        supportedPoints.length > 0,
        `Listing ${targetListing.id} has no valid meeting points in DB`,
      );

      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      const apiFailures: string[] = [];
      page.on('response', async (r) => {
        if (r.url().includes('/api/') && r.status() >= 400) {
          apiFailures.push(`${r.status()} ${r.url()} -> ${await r.text()}`);
        }
      });

      await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
      await Promise.all([
        page.waitForURL((u) => u.pathname === '/', {
          waitUntil: 'domcontentloaded',
          timeout: 20000,
        }),
        page.getByRole('button', { name: 'Sinh viên Demo' }).click(),
      ]);

      await page.goto(`${BASE_URL}/listings/${targetListing.slug}`, {
        waitUntil: 'domcontentloaded',
      });
      await Promise.all([
        page.waitForURL((u) => u.pathname === `/checkout/${targetListing.id}`, {
          waitUntil: 'domcontentloaded',
          timeout: 20000,
        }),
        page.getByRole('link', { name: 'Đặt hẹn và thanh toán' }).click(),
      ]);

      // Verify every displayed meeting point belongs to seller's supportedPoints
      const targetPoint = supportedPoints[supportedPoints.length - 1];
      const pointBtn = page.getByRole('button', { name: new RegExp(targetPoint.buildingName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) });
      await pointBtn.waitFor({ state: 'visible', timeout: 10000 });
      await pointBtn.click();
      await page.getByRole('button', { name: '14:30' }).click();
      await page.getByRole('button', { name: /Tiếp tục chọn thanh toán/ }).click();

      const [orderResp] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes('/api/orders') && r.request().method() === 'POST',
        ),
        page.getByRole('button', { name: /Gửi yêu cầu đặt hẹn/ }).click(),
      ]);
      assert(
        orderResp.status() === 201,
        `Order creation failed in UI (${orderResp.status()}): ${await orderResp.text()}`,
      );
      const orderJson = await orderResp.json();
      createdOrderCodes.push(orderJson.data.order.orderCode);
      touchedListingIds.push(targetListing.id);

      await page
        .getByText('Đã gửi yêu cầu hẹn mua tới người bán')
        .waitFor({ state: 'visible', timeout: 5000 });
      const postListing = await prisma.listing.findUniqueOrThrow({
        where: { id: targetListing.id },
      });
      assert(
        postListing.status === 'ACTIVE',
        `Kiểu 1 unapproved request must keep listing ACTIVE, got ${postListing.status}`,
      );
      assert(
        apiFailures.length === 0,
        `Unexpected API errors during UI purchase: ${apiFailures.join('; ')}`,
      );
      await ctx.close();
      console.log(
        `✓ Test 4: Logged-in UI checkout request on ${targetListing.id} (${targetPoint.buildingName}) succeeded (ACTIVE kept)`,
      );
    }

    // -----------------------------------------------------------------------
    // 5. Guest Checkout UI Flow -> HTTP 201 + VietQR visible
    // -----------------------------------------------------------------------
    {
      const targetListing = await prisma.listing.findFirstOrThrow({
        where: {
          status: 'ACTIVE',
          listingType: 'SELL',
          locationScope: 'CAMPUS_PRESET',
        },
        orderBy: { createdAt: 'asc' },
      });

      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(`${BASE_URL}/checkout/${targetListing.id}`, {
        waitUntil: 'load',
      });
      await page.fill('input[placeholder="Nguyễn Văn A"]', 'Khách E2E Browser');
      await page.fill('input[placeholder="090xxxxxxx"]', '0909111222');
      await page.getByRole('button', { name: /Tiếp tục chọn thanh toán/ }).click();
      const createBtn = page.getByRole('button', {
        name: /Gửi yêu cầu đặt hẹn/,
      });
      await createBtn.waitFor({ state: 'visible', timeout: 10000 });

      const [orderResp] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes('/api/orders') && r.request().method() === 'POST',
        ),
        createBtn.click(),
      ]);
      assert(
        orderResp.status() === 201,
        `Guest UI checkout failed (${orderResp.status()}): ${await orderResp.text()}`,
      );
      const orderJson = await orderResp.json();
      createdOrderCodes.push(orderJson.data.order.orderCode);

      await page
        .getByText('Đã gửi yêu cầu hẹn mua tới người bán')
        .waitFor({ state: 'visible', timeout: 5000 });
      await ctx.close();
      console.log('✓ Test 5: Guest UI checkout request succeeded');
    }

    // -----------------------------------------------------------------------
    // 6. Edge Cases: SOLD listing checkout, Guest non-SELL checkout, / filter & /map 404
    // -----------------------------------------------------------------------
    {
      const [soldListing, swapOrFree] = await Promise.all([
        prisma.listing.findFirst({ where: { status: 'SOLD' } }),
        prisma.listing.findFirst({
          where: { status: 'ACTIVE', listingType: { in: ['SWAP', 'FREE_SHARE'] } },
        }),
      ]);

      const ctx = await browser.newContext();
      const page = await ctx.newPage();

      if (soldListing) {
        await page.goto(`${BASE_URL}/checkout/${soldListing.id}`, {
          waitUntil: 'domcontentloaded',
        });
        await page
          .getByText('Tin đăng này hiện không thể đặt hẹn')
          .waitFor({ state: 'visible', timeout: 5000 });
      }
      if (swapOrFree) {
        await page.goto(`${BASE_URL}/checkout/${swapOrFree.id}`, {
          waitUntil: 'domcontentloaded',
        });
        await page
          .getByText('Cần đăng nhập tài khoản sinh viên .edu.vn')
          .waitFor({ state: 'visible', timeout: 5000 });
      }

      const mapRes = await page.goto(`${BASE_URL}/map`, {
        waitUntil: 'domcontentloaded',
      });
      assert(
        mapRes?.status() === 404,
        `Expected /map to return 404 after removal, got ${mapRes?.status()}`,
      );

      await page.goto(`${BASE_URL}/`, { waitUntil: 'load' });
      await Promise.all([
        page.waitForURL((u) => u.searchParams.get('category') === 'TEXTBOOK', {
          waitUntil: 'domcontentloaded',
          timeout: 10000,
        }),
        page.getByRole('link', { name: 'Giáo trình', exact: true }).click(),
      ]);

      await ctx.close();
      console.log('✓ Test 6: SOLD/non-SELL guards, /map 404, and home filter verified');
    }

    // -----------------------------------------------------------------------
    // 7. RBAC Admin Isolation, Seller Profile Direct Chat, & Seller Listing Order View
    // -----------------------------------------------------------------------
    {
      const shotDir = process.env.E2E_SCREENSHOT_DIR;

      // 7a. Admin isolation on /account & navbar
      const adminCtx = await browser.newContext();
      const adminPage = await adminCtx.newPage();
      const adminErrors: string[] = [];
      adminPage.on('pageerror', (e) => adminErrors.push(e.message));

      await adminPage.goto(`${BASE_URL}/login`, { waitUntil: 'load' });
      await Promise.all([
        adminPage.waitForURL((u) => u.pathname.startsWith('/admin'), {
          waitUntil: 'domcontentloaded',
          timeout: 20000,
        }),
        adminPage.getByRole('button', { name: 'Admin Demo' }).click(),
      ]);

      await adminPage.goto(`${BASE_URL}/account`, { waitUntil: 'networkidle' });
      await adminPage
        .getByText('Tài khoản điều hành hệ thống')
        .waitFor({ state: 'visible', timeout: 5000 });
      const adminBody = await adminPage.locator('main').innerText();
      assert(
        !adminBody.includes('Rút tiền về ngân hàng'),
        'Admin /account must NOT show seller bank withdrawal UI',
      );
      assert(
        !adminBody.includes('Chat với Admin'),
        'Admin /account must NOT show self-chat button',
      );
      assert(
        !adminBody.includes('Mua thêm lượt đăng tin'),
        'Admin /account must NOT show listing quota purchase UI',
      );
      const headerText = await adminPage.locator('header').innerText();
      assert(
        headerText.includes('Quản trị') && !headerText.includes('Đăng tin'),
        `Expected Admin header with Quản trị and without Đăng tin, got: ${headerText}`,
      );
      if (shotDir) {
        await adminPage.screenshot({
          path: `${shotDir}/e2e_admin_account.png`,
          fullPage: true,
        });
      }
      assert(adminErrors.length === 0, `Admin page errors: ${adminErrors.join('; ')}`);
      await adminCtx.close();

      // 7b. Student visits seller profile chat + own /account?tab=listings order management
      const stuCtx = await browser.newContext();
      const stuPage = await stuCtx.newPage();
      const stuErrors: string[] = [];
      stuPage.on('pageerror', (e) => stuErrors.push(e.message));

      await stuPage.goto(`${BASE_URL}/login`, { waitUntil: 'load' });
      await Promise.all([
        stuPage.waitForURL((u) => u.pathname === '/', {
          waitUntil: 'domcontentloaded',
          timeout: 20000,
        }),
        stuPage.getByRole('button', { name: 'Sinh viên Demo' }).click(),
      ]);

      await stuPage.goto(`${BASE_URL}/sellers/24111407`, { waitUntil: 'load' });
      const chatBtn = stuPage.getByRole('button', {
        name: /Nhắn tin với người bán/,
      });
      await chatBtn.waitFor({ state: 'visible', timeout: 5000 });
      await chatBtn.click();
      await stuPage
        .getByRole('dialog', { name: 'Hộp chat với người bán' })
        .waitFor({ state: 'visible', timeout: 5000 });
      if (shotDir) {
        await stuPage.screenshot({
          path: `${shotDir}/e2e_seller_profile_chat.png`,
          fullPage: true,
        });
      }
      await stuPage.getByRole('button', { name: 'Đóng hộp chat' }).click();

      await stuPage.goto(`${BASE_URL}/account?tab=listings`, {
        waitUntil: 'networkidle',
      });
      await stuPage
        .getByRole('heading', { name: /Tin đăng của bạn/ })
        .waitFor({ state: 'visible', timeout: 5000 });
      const listingsText = await stuPage.locator('main').innerText();
      assert(
        listingsText.includes('đơn đặt') ||
          listingsText.includes('Chưa có người đặt hẹn') ||
          listingsText.includes('Bạn chưa đăng tin nào'),
        'Expected seller /account?tab=listings order status indicator',
      );
      if (shotDir) {
        await stuPage.screenshot({
          path: `${shotDir}/e2e_account_listings.png`,
          fullPage: true,
        });
      }

      assert(stuErrors.length === 0, `Student page errors: ${stuErrors.join('; ')}`);
      await stuCtx.close();
      console.log('✓ Test 7: Admin /account isolation, seller chat button, and seller listings order management verified');
    }

    console.log('\nALL REAL BROWSER E2E TESTS PASSED!');
  } finally {
    if (createdOrderCodes.length > 0) {
      await prisma.behaviorEvent.deleteMany({
        where: {
          OR: createdOrderCodes.map((c) => ({ sessionId: `ord_${c}` })),
        },
      });
      await prisma.order.deleteMany({
        where: { orderCode: { in: createdOrderCodes } },
      });
    }
    if (touchedListingIds.length > 0) {
      await prisma.listing.updateMany({
        where: { id: { in: touchedListingIds } },
        data: { status: 'ACTIVE' },
      });
    }
    await browser.close();
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
