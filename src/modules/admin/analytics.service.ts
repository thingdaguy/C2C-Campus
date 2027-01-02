import type { PrismaClient } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { adminRepository } from './admin.repository';

export interface AnalyticsFilter {
  faculty?: string;
  courseCode?: string;
  meetingPointId?: string;
  utmSource?: string;
  dateFrom?: string;
  dateTo?: string;
}

const FUNNEL_STEPS = [
  { key: 'page_view', label: 'Xem trang' },
  { key: 'product_view', label: 'Xem sản phẩm' },
  { key: 'add_to_cart', label: 'Thêm giỏ hàng' },
  { key: 'begin_checkout', label: 'Bắt đầu thanh toán' },
  { key: 'purchase', label: 'Hoàn tất mua' },
] as const;

export async function getAnalytics(
  filter: AnalyticsFilter = {},
  db: PrismaClient = prisma,
) {
  const data = await adminRepository.analyticsData(db);
  const courseFaculty = new Map(
    data.courses.map((c) => [c.courseCode, c.faculty]),
  );

  const fromDate = filter.dateFrom ? new Date(`${filter.dateFrom}T00:00:00.000Z`) : null;
  const toDate = filter.dateTo ? new Date(`${filter.dateTo}T23:59:59.999Z`) : null;
  const inRange = (d: Date) =>
    (!fromDate || d >= fromDate) && (!toDate || d <= toDate);

  const orders = data.orders.filter(
    (o) =>
      inRange(o.createdAt) &&
      (!filter.faculty ||
        o.buyer?.faculty === filter.faculty ||
        o.seller.faculty === filter.faculty) &&
      (!filter.courseCode ||
        o.items.some((i) => i.listing.courseCode === filter.courseCode)) &&
      (!filter.meetingPointId || o.meetingPointId === filter.meetingPointId),
  );

  const events = data.events.filter(
    (e) =>
      inRange(e.createdAt) &&
      (!filter.faculty || courseFaculty.get(e.courseCode) === filter.faculty) &&
      (!filter.courseCode || e.courseCode === filter.courseCode) &&
      (!filter.utmSource || e.utmSource === filter.utmSource),
  );

  const demand = new Map<
    string,
    { course: string; week: string; count: number }
  >();
  for (const e of events) {
    if (!e.courseCode || e.courseCode === 'GENERAL') continue;
    const d = new Date(e.createdAt);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const week = d.toISOString().slice(0, 10);
    const key = e.courseCode + week;
    const item = demand.get(key) ?? { course: e.courseCode, week, count: 0 };
    item.count++;
    demand.set(key, item);
  }

  const network = new Map<
    string,
    { source: string; target: string; value: number; amount: number }
  >();
  const facultyVolume = new Map<string, number>();
  const monthly = new Map<
    string,
    { month: string; orders: number; amount: number }
  >();

  for (const o of orders) {
    const isSettledOrHeld =
      o.status === 'PAID' ||
      o.status === 'DISPUTED' ||
      o.status === 'COMPLETED';
    const month = o.createdAt.toISOString().slice(0, 7);
    const m = monthly.get(month) ?? { month, orders: 0, amount: 0 };
    m.orders++;
    if (isSettledOrHeld) m.amount += o.totalAmount;
    monthly.set(month, m);

    const buyerFaculty = o.buyer?.faculty ?? 'Khách';
    facultyVolume.set(
      buyerFaculty,
      (facultyVolume.get(buyerFaculty) ?? 0) + 1,
    );
    facultyVolume.set(
      o.seller.faculty,
      (facultyVolume.get(o.seller.faculty) ?? 0) + 1,
    );

    const key = buyerFaculty + '|' + o.seller.faculty;
    const n = network.get(key) ?? {
      source: buyerFaculty,
      target: o.seller.faculty,
      value: 0,
      amount: 0,
    };
    n.value++;
    if (isSettledOrHeld) n.amount += o.totalAmount;
    network.set(key, n);
  }

  const sources = new Map<string, number>();
  const eventCounts = new Map<string, number>();
  for (const e of events) {
    const src = e.utmSource || 'Trực tiếp';
    sources.set(src, (sources.get(src) ?? 0) + 1);
    eventCounts.set(e.eventType, (eventCounts.get(e.eventType) ?? 0) + 1);
  }

  const allFaculties = new Set<string>([
    ...data.courses.map((c) => c.faculty),
    ...data.orders.flatMap((o) =>
      o.buyer ? [o.buyer.faculty, o.seller.faculty] : [o.seller.faculty],
    ),
  ]);

  return {
    filters: filter,
    options: {
      faculties: [...allFaculties].sort(),
      courses: data.courses.map((c) => ({
        code: c.courseCode,
        name: c.courseName,
      })),
      points: data.points.map((p) => ({ id: p.id, name: p.buildingName })),
      sources: [
        ...new Set(data.events.map((e) => e.utmSource).filter(Boolean)),
      ],
    },
    kpis: {
      orders: orders.length,
      completed: orders.filter((o) => o.status === 'COMPLETED').length,
      amount: orders
        .filter(
          (o) =>
            o.status === 'PAID' ||
            o.status === 'DISPUTED' ||
            o.status === 'COMPLETED',
        )
        .reduce((n, o) => n + o.totalAmount, 0),
      vietqrAmount: orders
        .filter(
          (o) =>
            o.payment?.method === 'VIETQR' && o.payment?.status === 'PAID',
        )
        .reduce((n, o) => n + (o.payment?.amount ?? 0), 0),
      platformRevenue: data.quotaPurchases.reduce((n, q) => n + q.amount, 0),
      events: events.length,
    },
    demand: [...demand.values()],
    network: [...network.values()],
    facultyNodes: [...facultyVolume.entries()].map(([name, total]) => ({
      name,
      total,
    })),
    funnel: FUNNEL_STEPS.map((s) => ({
      step: s.key,
      label: s.label,
      count: eventCounts.get(s.key) ?? 0,
    })),
    monthly: [...monthly.values()].sort((a, b) =>
      a.month.localeCompare(b.month),
    ),
    sources: [...sources].map(([name, value]) => ({ name, value })),
    points: data.points
      .filter((p) => !filter.meetingPointId || p.id === filter.meetingPointId)
      .map((p) => {
        const os = orders.filter((o) => o.meetingPointId === p.id);
        const completed = os.filter((o) => o.status === 'COMPLETED').length;
        return {
          id: p.id,
          name: p.buildingName,
          total: os.length,
          completed,
          rate: os.length ? Math.round((completed / os.length) * 100) : 0,
          latitude: p.latitude,
          longitude: p.longitude,
        };
      }),
  };
}

export type AnalyticsData = Awaited<ReturnType<typeof getAnalytics>>;
