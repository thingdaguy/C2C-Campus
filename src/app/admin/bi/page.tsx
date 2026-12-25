import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUser } from '@/lib/auth/session';
import { getAnalytics } from '@/modules/admin/analytics.service';
import { AnalyticsPanels } from '@/components/admin/AnalyticsPanels';
import { PageHeading } from '@/components/admin/shared';

export const dynamic = 'force-dynamic';

export default async function BI({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await getSessionUser();
  if (user?.role !== 'ADMIN') redirect('/admin/moderation');

  const sp = await searchParams;
  const filters = {
    faculty: sp.faculty,
    courseCode: sp.courseCode,
    meetingPointId: sp.meetingPointId,
    utmSource: sp.utmSource,
    dateFrom: sp.dateFrom,
    dateTo: sp.dateTo,
  };
  const data = await getAnalytics(filters);

  const groups = [
    {
      name: 'faculty',
      label: 'Khoa',
      items: data.options.faculties.map((f) => [f, f]),
    },
    {
      name: 'courseCode',
      label: 'Học phần',
      items: data.options.courses.map((c) => [c.code, c.name]),
    },
    {
      name: 'meetingPointId',
      label: 'Điểm hẹn',
      items: data.options.points.map((p) => [p.id, p.name]),
    },
    {
      name: 'utmSource',
      label: 'Nguồn UTM',
      items: data.options.sources.map((s) => [s, s]),
    },
  ];

  return (
    <>
      <PageHeading
        title="Phân tích hoạt động"
        description="Theo dõi nhu cầu giáo trình, luồng trao đổi liên khoa và hiệu quả tiếp thị số theo thời gian thực."
      />
      <form className="panel mb-4 grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_150px_150px_auto]">
        {groups.map((g) => (
          <label
            key={g.name}
            className="min-w-0 text-xs font-medium text-ink-secondary"
          >
            {g.label}
            <select
              name={g.name}
              defaultValue={sp[g.name] ?? ''}
              className="mt-2 w-full rounded-xl border border-brand-border bg-[#0e1118] px-3 text-sm text-foreground"
            >
              <option value="">Tất cả</option>
              {g.items.map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className="min-w-0 text-xs font-medium text-ink-secondary">
          Từ ngày
          <input
            type="date"
            name="dateFrom"
            defaultValue={sp.dateFrom ?? ''}
            className="mt-2 w-full rounded-xl border border-brand-border bg-[#0e1118] px-3 text-sm text-foreground"
          />
        </label>
        <label className="min-w-0 text-xs font-medium text-ink-secondary">
          Đến ngày
          <input
            type="date"
            name="dateTo"
            defaultValue={sp.dateTo ?? ''}
            className="mt-2 w-full rounded-xl border border-brand-border bg-[#0e1118] px-3 text-sm text-foreground"
          />
        </label>
        <button className="admin-cta self-end rounded-xl px-5 py-2.5 text-sm font-semibold">
          Áp dụng
        </button>
      </form>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-xs text-brand-muted">
        <p>
          Dữ liệu được tổng hợp trực tiếp từ máy chủ · UTM lọc sự kiện, điểm hẹn lọc giao dịch.
        </p>
        <Link href="/admin/bi" className="font-semibold text-brand hover:underline">
          Xóa bộ lọc
        </Link>
      </div>
      <AnalyticsPanels data={data} />
    </>
  );
}
