import { adminRepository } from './admin.repository';
export interface AnalyticsFilter {
  faculty?: string;
  courseCode?: string;
  meetingPointId?: string;
  utmSource?: string;
}
export async function getAnalytics(filter: AnalyticsFilter = {}) {
  const data = await adminRepository.analyticsData();
  const courseFaculty = new Map(
    data.courses.map((c) => [c.courseCode, c.faculty]),
  );
  const orders = data.orders.filter(
    (o) =>
      (!filter.faculty ||
        o.buyer.faculty === filter.faculty ||
        o.seller.faculty === filter.faculty) &&
      (!filter.courseCode ||
        o.items.some((i) => i.listing.courseCode === filter.courseCode)) &&
      (!filter.meetingPointId || o.meetingPointId === filter.meetingPointId),
  );
  const events = data.events.filter(
    (e) =>
      (!filter.faculty || courseFaculty.get(e.courseCode) === filter.faculty) &&
      (!filter.courseCode || e.courseCode === filter.courseCode) &&
      (!filter.utmSource || e.utmSource === filter.utmSource),
  );
  const demand = new Map<
    string,
    { course: string; week: string; count: number }
  >();
  for (const e of events) {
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
    { source: string; target: string; value: number }
  >();
  const monthly = new Map<
    string,
    { month: string; orders: number; amount: number }
  >();
  for (const o of orders) {
    const month = o.createdAt.toISOString().slice(0, 7);
    const m = monthly.get(month) ?? { month, orders: 0, amount: 0 };
    m.orders++;
    if (o.status !== 'CANCELLED') m.amount += o.totalAmount;
    monthly.set(month, m);
    const key = o.buyer.faculty + '|' + o.seller.faculty;
    const n = network.get(key) ?? {
      source: o.buyer.faculty,
      target: o.seller.faculty,
      value: 0,
    };
    n.value++;
    network.set(key, n);
  }
  const sources = new Map<string, number>();
  events.forEach((e) =>
    sources.set(
      e.utmSource || 'Trực tiếp',
      (sources.get(e.utmSource || 'Trực tiếp') ?? 0) + 1,
    ),
  );
  return {
    filters: filter,
    options: {
      faculties: [...new Set(data.courses.map((c) => c.faculty))],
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
        .filter((o) => o.status !== 'CANCELLED')
        .reduce((n, o) => n + o.totalAmount, 0),
      events: events.length,
    },
    demand: [...demand.values()],
    network: [...network.values()],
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
