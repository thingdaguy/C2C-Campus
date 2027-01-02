import bcrypt from 'bcryptjs';
import type { PrismaClient, WithdrawalStatus } from '@prisma/client';
import type {
  CampusZone,
  ItemCondition,
  ListingCategory,
  ListingStatus,
  ListingType,
  OrderStatus,
  PaymentMethod,
  RiskLevel,
} from '../../src/types/enums';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EXTRA_COURSES = [
  { id: 'crs-09', courseCode: 'MECH230125', courseName: 'Sức bền vật liệu', faculty: 'Cơ khí', semesterWeek: 3, seoSlug: 'suc-ben-vat-lieu-mech230125' },
  { id: 'crs-10', courseCode: 'EEET230444', courseName: 'Mạch điện tử cơ bản', faculty: 'Điện - Điện tử', semesterWeek: 4, seoSlug: 'mach-dien-tu-co-ban-eeet230444' },
  { id: 'crs-11', courseCode: 'CIVE230812', courseName: 'Kết cấu bê tông cốt thép', faculty: 'Xây dựng', semesterWeek: 6, seoSlug: 'ket-cau-be-tong-cot-thep-cive230812' },
  { id: 'crs-12', courseCode: 'CHEM230510', courseName: 'Hóa hữu cơ ứng dụng', faculty: 'Công nghệ Hóa học', semesterWeek: 5, seoSlug: 'hoa-huu-co-ung-dung-chem230510' },
  { id: 'crs-13', courseCode: 'PRNT330218', courseName: 'Thiết kế đồ họa & In ấn', faculty: 'In & Truyền thông', semesterWeek: 7, seoSlug: 'thiet-ke-do-hoa-in-an-prnt330218' },
  { id: 'crs-14', courseCode: 'ECON230190', courseName: 'Kinh tế lượng', faculty: 'Kinh tế', semesterWeek: 8, seoSlug: 'kinh-te-luong-econ230190' },
  { id: 'crs-15', courseCode: 'AUTO330412', courseName: 'Cơ điện tử & PLC', faculty: 'Cơ khí', semesterWeek: 9, seoSlug: 'co-dien-tu-plc-auto330412' },
  { id: 'crs-16', courseCode: 'ELCT330901', courseName: 'Vi điều khiển STM32', faculty: 'Điện - Điện tử', semesterWeek: 11, seoSlug: 'vi-dieu-khien-stm32-elct330901' },
];

const FACULTIES = [
  'CNTT',
  'Kinh tế',
  'Cơ khí',
  'Điện - Điện tử',
  'Xây dựng',
  'Công nghệ Hóa học',
  'Ngoại ngữ',
  'In & Truyền thông',
];

const LAST_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ'];
const MID_NAMES = ['Minh', 'Quốc', 'Thảo', 'Gia', 'Hoàng', 'Thanh', 'Ngọc', 'Anh', 'Đức', 'Phương', 'Khánh', 'Hữu'];
const FIRST_NAMES = ['An', 'Bình', 'Châu', 'Dũng', 'Duy', 'Hà', 'Hân', 'Huy', 'Khoa', 'Linh', 'Long', 'Mai', 'Nam', 'Nhi', 'Phúc', 'Quân', 'Tâm', 'Thư', 'Trang', 'Tú', 'Uyên', 'Vinh', 'Vy', 'Yến'];

const ITEM_TEMPLATES: Array<{ prefix: string; category: ListingCategory }> = [
  { prefix: 'Giáo trình chính quy', category: 'TEXTBOOK' },
  { prefix: 'Bộ kit thực hành', category: 'LAB_KIT' },
  { prefix: 'Máy tính & thiết bị học tập', category: 'STUDY_DEVICE' },
  { prefix: 'Sách bài tập & đề thi', category: 'TEXTBOOK' },
  { prefix: 'Tài liệu tổng hợp', category: 'TEXTBOOK' },
  { prefix: 'Slide bài giảng in màu', category: 'TEXTBOOK' },
  { prefix: 'Bộ linh kiện mạch thực hành', category: 'LAB_KIT' },
  { prefix: 'Máy tính khoa học & thước kỹ thuật', category: 'STUDY_DEVICE' },
];

function buildCategorySpecs(
  category: ListingCategory,
  course: { courseCode: string; courseName: string; faculty: string },
  idx: number,
) {
  return {
    isbn: category === 'TEXTBOOK' ? `978-604-${String(100000 + idx * 137).slice(0, 6)}-${idx % 10}` : null,
    edition: category === 'TEXTBOOK' ? `Ấn bản lần thứ ${(idx % 4) + 1}` : null,
    authors: category === 'TEXTBOOK' ? [`Bộ môn ${course.faculty} — HCMUTE`] : [],
    hasNotes: category === 'TEXTBOOK' ? idx % 2 === 0 : null,
    publishYear: category === 'TEXTBOOK' ? 2022 + (idx % 4) : null,
    brand: category === 'STUDY_DEVICE' ? (idx % 2 === 0 ? 'Casio' : 'Vinacal') : null,
    model: category === 'STUDY_DEVICE' ? `${course.courseCode}-D${(idx % 5) + 1}` : null,
    warrantyMonths: category === 'STUDY_DEVICE' ? (idx % 2 === 0 ? 6 : 3) : null,
    accessoriesIncluded:
      category === 'STUDY_DEVICE' ? ['Nắp trượt bảo vệ', 'Vỏ hộp', 'Pin dự phòng'] : [],
    subjectArea:
      category === 'LAB_KIT' ? `Thực hành ${course.faculty} — ${course.courseName}` : null,
    componentList:
      category === 'LAB_KIT'
        ? ['Bo mạch thực hành chính', 'Bộ dây cắm testboard 40 sợi', 'Hộp đựng phân ngăn']
        : [],
    safetyChecked: category === 'LAB_KIT' ? true : null,
  };
}

const ZONES: CampusZone[] = ['MAIN_CAMPUS', 'LIBRARY', 'DORM_A', 'DORM_B', 'LAB_AREA'];
const POINTS = ['mp-main', 'mp-library', 'mp-dorm-a', 'mp-dorm-b', 'mp-lab'];
const CONDITIONS: ItemCondition[] = ['NEW', 'LIKE_NEW', 'GOOD', 'FAIR'];
const UTM_SOURCES = ['hcmute_portal', 'facebook_ute_confession', 'zalo_lop', 'poster_ktx', 'direct'];
const DEVICES = ['desktop', 'mobile', 'tablet'];

export async function seedFullScaleData(prisma: PrismaClient) {
  const rand = mulberry32(20261225);
  const passwordHash = await bcrypt.hash('Campus@2026', 10);

  await prisma.course.createMany({
    data: EXTRA_COURSES,
    skipDuplicates: true,
  });

  const existingUsers = await prisma.studentUser.findMany({
    select: { id: true, faculty: true, studentCode: true, fullName: true },
  });
  const existingIds = new Set(existingUsers.map((u) => u.id));

  const newUsers: Array<{
    id: string;
    studentCode: string;
    eduEmail: string;
    fullName: string;
    faculty: string;
    passwordHash: string;
    isVerified: boolean;
    freeListingQuota: number;
    walletBalance: number;
    bankId: string;
    bankAccountNo: string;
    bankAccountName: string;
    trustScore: number;
    role: 'STUDENT';
    status: 'ACTIVE';
  }> = [];

  for (let i = 7; i <= 30; i++) {
    const id = `usr-${String(i).padStart(2, '0')}`;
    if (existingIds.has(id)) continue;
    const faculty = FACULTIES[(i - 7) % FACULTIES.length];
    const studentCode = `2411${String(1000 + i * 37).slice(-4)}`;
    const fullName = `${LAST_NAMES[i % LAST_NAMES.length]} ${MID_NAMES[(i * 3) % MID_NAMES.length]} ${FIRST_NAMES[(i * 5) % FIRST_NAMES.length]}`;
    const bankAccountName = fullName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toUpperCase();

    newUsers.push({
      id,
      studentCode,
      eduEmail: `${studentCode}@student.hcmute.edu.vn`,
      fullName,
      faculty,
      passwordHash,
      isVerified: true,
      freeListingQuota: 5,
      walletBalance: Math.round((150000 + rand() * 450000) / 1000) * 1000,
      bankId: i % 2 === 0 ? 'MB' : 'VCB',
      bankAccountNo: `0901${studentCode}`,
      bankAccountName,
      trustScore: Number((4.4 + rand() * 0.6).toFixed(1)),
      role: 'STUDENT',
      status: 'ACTIVE',
    });
  }

  if (newUsers.length) {
    await prisma.studentUser.createMany({ data: newUsers, skipDuplicates: true });
  }

  const allUsers = await prisma.studentUser.findMany({
    where: { role: { in: ['STUDENT', 'MODERATOR'] } },
    select: { id: true, faculty: true, studentCode: true, fullName: true, bankId: true, bankAccountNo: true, bankAccountName: true },
  });
  const allCourses = await prisma.course.findMany();
  const allPoints = (await prisma.meetingPoint.findMany({ select: { id: true }, orderBy: { id: 'asc' } })).map((p) => p.id);
  const pointIds = allPoints.length ? allPoints : POINTS;

  const existingListingIds = new Set(
    (await prisma.listing.findMany({ select: { id: true } })).map((l) => l.id),
  );

  const newListings: Array<{
    id: string;
    slug: string;
    sellerId: string;
    courseCode: string;
    category: ListingCategory;
    title: string;
    description: string;
    price: number;
    condition: ItemCondition;
    listingType: ListingType;
    allowVietqr: boolean;
    allowDirectPay: boolean;
    status: ListingStatus;
    meetingPointIds: string[];
    campusZone: CampusZone;
    viewCount: number;
    createdAt: Date;
    isbn: string | null;
    edition: string | null;
    authors: string[];
    hasNotes: boolean | null;
    publishYear: number | null;
    brand: string | null;
    model: string | null;
    warrantyMonths: number | null;
    accessoriesIncluded: string[];
    subjectArea: string | null;
    componentList: string[];
    safetyChecked: boolean | null;
  }> = [];
  const newListingImages: Array<{
    id: string;
    listingId: string;
    imageUrl: string;
    isPrimary: boolean;
    sortOrder: number;
  }> = [];

  for (let i = 13; i <= 72; i++) {
    const id = `lst-${String(i).padStart(2, '0')}`;
    if (existingListingIds.has(id)) continue;
    const course = allCourses[(i - 13) % allCourses.length];
    const seller = allUsers[(i * 7) % allUsers.length];
    const tpl = ITEM_TEMPLATES[i % ITEM_TEMPLATES.length];
    const category = tpl.category;
    const listingType: ListingType =
      i % 9 === 0 ? 'FREE_SHARE' : i % 4 === 0 ? 'SWAP' : 'SELL';
    const price =
      listingType === 'FREE_SHARE'
        ? 0
        : Math.round((35 + rand() * 320)) * 1000;
    const title = `${tpl.prefix} ${course.courseName} (${course.courseCode}) #${i}`;
    const slug = `san-pham-${course.courseCode.toLowerCase()}-${i}`;
    // Storefront lst-13..72 stay clean (ACTIVE or HIDDEN) with zero attached orders
    const status: ListingStatus = i % 15 === 0 ? 'HIDDEN' : 'ACTIVE';
    const mp1 = pointIds[i % pointIds.length];
    const mp2 = pointIds[(i + 2) % pointIds.length];
    const daysAgo = Math.floor(rand() * 170);
    const createdAt = new Date(Date.UTC(2026, 2, 20) - daysAgo * 86400000);

    newListings.push({
      id,
      slug,
      sellerId: seller.id,
      courseCode: course.courseCode,
      category,
      title,
      description: `${title} do sinh viên khoa ${seller.faculty} chia sẻ lại sau khi hoàn thành môn học. Sách/thiết bị còn sử dụng tốt, hẹn xem trực tiếp tại điểm hẹn trong trường.`,
      price,
      condition: CONDITIONS[i % CONDITIONS.length],
      listingType,
      allowVietqr: listingType === 'SELL',
      allowDirectPay: listingType === 'SELL' ? i % 6 !== 1 : true,
      status,
      meetingPointIds: [mp1, mp2],
      campusZone: ZONES[i % ZONES.length],
      viewCount: Math.floor(15 + rand() * 240),
      createdAt,
      ...buildCategorySpecs(category, course, i),
    });

    const imgIdx = ((i - 1) % 12) + 1;
    newListingImages.push({
      id: `img-${id}-1`,
      listingId: id,
      imageUrl: `/images/listings/lst-${String(imgIdx).padStart(2, '0')}.jpg`,
      isPrimary: true,
      sortOrder: 0,
    });
  }

  const existingOrderIds = new Set(
    (await prisma.order.findMany({ select: { id: true } })).map((o) => o.id),
  );

  // 270 additional historical orders across Oct 2025 -> Mar 2026 (1 dedicated listing per order)
  const monthAnchors = [
    Date.UTC(2025, 9, 15),
    Date.UTC(2025, 10, 15),
    Date.UTC(2025, 11, 15),
    Date.UTC(2026, 0, 15),
    Date.UTC(2026, 1, 15),
    Date.UTC(2026, 2, 15),
  ];

  const newOrders: Array<{
    id: string;
    orderCode: string;
    buyerId: string;
    sellerId: string;
    meetingPointId: string;
    totalAmount: number;
    status: OrderStatus;
    sellerConfirmedAt: Date | null;
    meetupTime: Date;
    createdAt: Date;
  }> = [];
  const newOrderItems: Array<{
    id: string;
    orderId: string;
    listingId: string;
    quantity: number;
    unitPrice: number;
  }> = [];
  const newPayments: Array<{
    id: string;
    orderId: string;
    method: PaymentMethod;
    status: 'PAID';
    qrPayload: string;
    amount: number;
    signatureHash: string;
    paidAt: Date;
  }> = [];

  for (let i = 11; i <= 280; i++) {
    const id = `ord-${String(i).padStart(3, '0')}`;
    if (existingOrderIds.has(id)) continue;

    const course = allCourses[(i * 3) % allCourses.length];
    const seller = allUsers[(i * 7 + 1) % allUsers.length];
    let buyer = allUsers[(i * 13 + 3) % allUsers.length];
    if (buyer.id === seller.id) {
      buyer = allUsers[(i * 13 + 4) % allUsers.length];
    }

    const r = rand();
    const status: OrderStatus =
      r < 0.66
        ? 'COMPLETED'
        : r < 0.78
          ? 'PAID'
          : r < 0.87
            ? 'MEETUP_SET'
            : r < 0.93
              ? 'PENDING'
              : 'CANCELLED';

    const monthBase = monthAnchors[i % monthAnchors.length];
    const dayOffset = Math.floor((rand() - 0.5) * 24) * 86400000;
    const createdAt = new Date(monthBase + dayOffset);
    const meetupTime = new Date(createdAt.getTime() + 86400000);
    const amount = Math.round(45 + rand() * 300) * 1000;
    const method: PaymentMethod = i % 5 === 0 ? 'DIRECT_SWAP' : 'VIETQR';
    const histListingId = `lst-hist-${String(i).padStart(3, '0')}`;
    const histListingStatus: ListingStatus =
      status === 'COMPLETED'
        ? 'SOLD'
        : status === 'CANCELLED'
          ? 'HIDDEN'
          : 'RESERVED';
    const histTpl = ITEM_TEMPLATES[i % ITEM_TEMPLATES.length];
    const histCategory = histTpl.category;
    const histTitle = `${histTpl.prefix} ${course.courseName} (${course.courseCode}) #H${i}`;

    if (!existingListingIds.has(histListingId)) {
      newListings.push({
        id: histListingId,
        slug: `don-lich-su-${course.courseCode.toLowerCase()}-${i}`,
        sellerId: seller.id,
        courseCode: course.courseCode,
        category: histCategory,
        title: histTitle,
        description: `${histTitle} do sinh viên khoa ${seller.faculty} đăng trao đổi tại HCMUTE.`,
        price: amount,
        condition: CONDITIONS[i % CONDITIONS.length],
        listingType: method === 'DIRECT_SWAP' ? 'SWAP' : 'SELL',
        allowVietqr: method !== 'DIRECT_SWAP',
        allowDirectPay: true,
        status: histListingStatus,
        meetingPointIds: [pointIds[i % pointIds.length]],
        campusZone: ZONES[i % ZONES.length],
        viewCount: Math.floor(20 + rand() * 180),
        createdAt: new Date(createdAt.getTime() - 2 * 86400000),
        ...buildCategorySpecs(histCategory, course, i),
      });

      const imgIdx = ((i - 1) % 12) + 1;
      newListingImages.push({
        id: `img-${histListingId}-1`,
        listingId: histListingId,
        imageUrl: `/images/listings/lst-${String(imgIdx).padStart(2, '0')}.jpg`,
        isPrimary: true,
        sortOrder: 0,
      });
    }

    newOrders.push({
      id,
      orderCode: `UTE-2026-${String(i).padStart(4, '0')}`,
      buyerId: buyer.id,
      sellerId: seller.id,
      meetingPointId: pointIds[(i + Math.floor(rand() * 2)) % pointIds.length],
      totalAmount: amount,
      status,
      sellerConfirmedAt: status === 'CANCELLED' ? null : new Date(createdAt.getTime() + 180000),
      meetupTime,
      createdAt,
    });

    newOrderItems.push({
      id: `oi-${id}`,
      orderId: id,
      listingId: histListingId,
      quantity: 1,
      unitPrice: amount,
    });

    if (status === 'COMPLETED' || status === 'PAID') {
      newPayments.push({
        id: `pay-${id}`,
        orderId: id,
        method,
        status: 'PAID',
        qrPayload: `VIETQR|${id}|${amount}`,
        amount: method === 'DIRECT_SWAP' ? 0 : amount,
        signatureHash: `hmac_seed_${id}`,
        paidAt: new Date(createdAt.getTime() + 600000),
      });
    }
  }

  if (newListings.length) {
    await prisma.listing.createMany({ data: newListings, skipDuplicates: true });
    await prisma.listingImage.createMany({ data: newListingImages, skipDuplicates: true });
  }

  if (newOrders.length) {
    await prisma.order.createMany({ data: newOrders, skipDuplicates: true });
    await prisma.orderItem.createMany({ data: newOrderItems, skipDuplicates: true });
    await prisma.payment.createMany({ data: newPayments, skipDuplicates: true });
  }

  // Seed WithdrawalRequests (PENDING, PAID, REJECTED) so /admin/withdrawals is populated
  const existingWithdrawals = new Set(
    (await prisma.withdrawalRequest.findMany({ select: { id: true } })).map((w) => w.id),
  );
  const newWithdrawals: Array<{
    id: string;
    withdrawalCode: string;
    sellerId: string;
    amount: number;
    bankId: string;
    bankAccountNo: string;
    bankAccountName: string;
    qrUrl: string;
    status: WithdrawalStatus;
    bankRefCode: string | null;
    rejectionReason: string | null;
    processedBy: string | null;
    createdAt: Date;
    paidAt: Date | null;
    processedAt: Date | null;
  }> = [];

  const wStatuses: WithdrawalStatus[] = ['PENDING', 'PENDING', 'PENDING', 'PENDING', 'PAID', 'PAID', 'PAID', 'REJECTED'];
  for (let i = 1; i <= 8; i++) {
    const id = `wdr-${String(i).padStart(2, '0')}`;
    if (existingWithdrawals.has(id)) continue;
    const seller = allUsers[(i + 2) % allUsers.length];
    const amount = (120 + i * 35) * 1000;
    const st = wStatuses[i - 1];
    const bankId = seller.bankId || 'MB';
    const accNo = seller.bankAccountNo || '0900112233';
    const accName = seller.bankAccountName || 'SINH VIEN HCMUTE';
    const createdAt = new Date(Date.UTC(2026, 2, 10 + i));
    const processedAt = st === 'PENDING' ? null : new Date(createdAt.getTime() + 7200000);

    newWithdrawals.push({
      id,
      withdrawalCode: `WD-2026-${String(i).padStart(4, '0')}`,
      sellerId: seller.id,
      amount,
      bankId,
      bankAccountNo: accNo,
      bankAccountName: accName,
      qrUrl: `https://img.vietqr.io/image/${bankId}-${accNo}-compact2.png?amount=${amount}&addInfo=CAMPUS%20${id}`,
      status: st,
      bankRefCode: st === 'PAID' ? `FT2603${1000 + i}` : null,
      rejectionReason: st === 'REJECTED' ? 'Số tài khoản chưa khớp tên sinh viên đã xác thực.' : null,
      processedBy: st === 'PENDING' ? null : 'usr-01',
      createdAt,
      paidAt: st === 'PAID' ? processedAt : null,
      processedAt,
    });
  }

  if (newWithdrawals.length) {
    await prisma.withdrawalRequest.createMany({ data: newWithdrawals, skipDuplicates: true });
  }

  // Seed 1,600 BehaviorEvents across 15 weeks (Jan 12 -> Apr 20, 2026)
  const existingEvtIds = new Set(
    (await prisma.behaviorEvent.findMany({ where: { id: { startsWith: 'evt-full-' } }, select: { id: true } })).map((e) => e.id),
  );
  const funnelWeights: Array<{ type: string; weight: number }> = [
    { type: 'page_view', weight: 0.42 },
    { type: 'product_view', weight: 0.70 },
    { type: 'add_to_cart', weight: 0.85 },
    { type: 'begin_checkout', weight: 0.94 },
    { type: 'purchase', weight: 1.0 },
  ];

  const newEvents: Array<{
    id: string;
    userId: string;
    sessionId: string;
    eventType: string;
    courseCode: string;
    utmSource: string;
    utmCampaign: string;
    deviceType: string;
    createdAt: Date;
  }> = [];

  const startWeek = Date.UTC(2026, 0, 12);
  for (let i = 1; i <= 1600; i++) {
    const id = `evt-full-${String(i).padStart(4, '0')}`;
    if (existingEvtIds.has(id)) continue;
    const p = rand();
    const eventType = funnelWeights.find((fw) => p <= fw.weight)?.type ?? 'page_view';
    const weekIdx = Math.floor(rand() * 15);
    const dayOffset = Math.floor(rand() * 7) * 86400000 + Math.floor(rand() * 86400000);
    const course = allCourses[Math.floor(rand() * allCourses.length)];
    const user = allUsers[Math.floor(rand() * allUsers.length)];

    newEvents.push({
      id,
      userId: user.id,
      sessionId: `sess-full-${Math.floor(i / 4)}`,
      eventType,
      courseCode: course.courseCode,
      utmSource: UTM_SOURCES[Math.floor(rand() * UTM_SOURCES.length)],
      utmCampaign: weekIdx < 4 ? 'dau_hoc_ky_2026' : 'on_thi_giua_ky',
      deviceType: DEVICES[Math.floor(rand() * DEVICES.length)],
      createdAt: new Date(startWeek + weekIdx * 7 * 86400000 + dayOffset),
    });
  }

  if (newEvents.length) {
    await prisma.behaviorEvent.createMany({ data: newEvents, skipDuplicates: true });
  }

  // Seed 30 SecurityAuditLogs
  const existingAudIds = new Set(
    (await prisma.securityAuditLog.findMany({ where: { id: { startsWith: 'aud-full-' } }, select: { id: true } })).map((a) => a.id),
  );
  const actions: Array<{ action: string; risk: RiskLevel; reason: string }> = [
    { action: 'VIETQR_SIGNATURE_MISMATCH_RETRY', risk: 'HIGH', reason: 'Chữ ký HMAC-SHA256 không khớp khi xác nhận thanh toán' },
    { action: 'UNAUTHORIZED_ROLE_ACCESS:STUDENT', risk: 'HIGH', reason: 'Tài khoản sinh viên truy cập API quản trị' },
    { action: 'RAPID_ORDER_CANCELLATION_DETECTED', risk: 'HIGH', reason: 'Hủy liên tiếp 3 đơn trong 10 phút' },
    { action: 'MULTIPLE_OTP_FAILURES_EDU_EMAIL', risk: 'MEDIUM', reason: 'Nhập sai OTP 4 lần liên tiếp' },
    { action: 'NEW_DEVICE_LOGIN_CAMPUS_WIFI', risk: 'LOW', reason: 'Đăng nhập từ thiết bị mới trong mạng trường' },
    { action: 'LISTING_HIDDEN', risk: 'LOW', reason: 'Kiểm duyệt viên ẩn tin đăng trùng lặp' },
  ];

  const newAudits: Array<{
    id: string;
    userId: string;
    action: string;
    ipAddress: string;
    riskLevel: RiskLevel;
    reason: string;
    createdAt: Date;
  }> = [];

  for (let i = 1; i <= 30; i++) {
    const id = `aud-full-${String(i).padStart(2, '0')}`;
    if (existingAudIds.has(id)) continue;
    const tpl = actions[i % actions.length];
    const user = allUsers[(i * 3) % allUsers.length];
    newAudits.push({
      id,
      userId: user.id,
      action: tpl.action,
      ipAddress: `172.16.${(i % 4) + 1}.${20 + i}`,
      riskLevel: tpl.risk,
      reason: tpl.reason,
      createdAt: new Date(Date.UTC(2026, 2, 1) + i * 18 * 3600000),
    });
  }

  if (newAudits.length) {
    await prisma.securityAuditLog.createMany({ data: newAudits, skipDuplicates: true });
  }

  return {
    extraCourses: EXTRA_COURSES.length,
    newUsers: newUsers.length,
    newListings: newListings.length,
    newOrders: newOrders.length,
    newWithdrawals: newWithdrawals.length,
    newEvents: newEvents.length,
    newAudits: newAudits.length,
  };
}
