import Link from 'next/link';
import { CAMPUS_ZONE_LABELS } from '@/config/campus.config';
import type { MeetingPoint } from '@/types';

interface CampusTrustBandProps {
  meetingPoints: MeetingPoint[];
}

export function CampusTrustBand({ meetingPoints }: CampusTrustBandProps) {
  return (
    <section
      aria-labelledby="campus-trust-heading"
      className="border-t border-brand-border bg-mineral py-16"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <h2
              id="campus-trust-heading"
              className="font-sans text-3xl font-semibold leading-[1.04] tracking-[-0.03em] text-foreground [text-wrap:balance]"
            >
              Gặp nhận tại trường.
              <br />
              Rõ ràng tọa độ.
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary">
              Mỗi đơn hàng đều gắn với điểm hẹn cụ thể và chữ ký xác thực{' '}
              <span
                className="font-mono text-xs font-semibold text-foreground"
                translate="no"
              >
                HMAC-SHA256
              </span>{' '}
              nhằm bảo vệ cả người bán lẫn người mua trong khuôn viên HCMUTE.
            </p>
            <div className="pt-2">
              <Link
                href="/map"
                className="inline-flex items-center border-b border-foreground py-1 text-[13px] font-semibold text-foreground transition-colors hover:border-brand hover:text-brand"
              >
                Mở bản đồ điểm hẹn tương tác →
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-brand-border bg-surface p-6 lg:col-span-7">
            <div className="flex items-baseline justify-between border-b border-brand-border pb-3">
              <h3 className="font-display text-lg font-semibold text-foreground">
                5 điểm giao nhận chính thức
              </h3>
              <span className="font-mono text-xs text-brand-muted">
                07:00 – 19:30
              </span>
            </div>

            <ul className="divide-y divide-brand-border/75">
              {meetingPoints.map((mp, idx) => (
                <li
                  key={mp.id}
                  className="flex flex-wrap items-baseline justify-between gap-3 py-3.5 text-sm"
                >
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs font-semibold text-brand tabular-nums">
                      0{idx + 1}
                    </span>
                    <div>
                      <span className="font-semibold text-foreground">
                        {mp.buildingName}
                      </span>
                      <span className="ml-2.5 text-xs text-ink-secondary">
                        {CAMPUS_ZONE_LABELS[mp.campusZone]}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-brand-muted tabular-nums">
                    {mp.latitude.toFixed(4)}, {mp.longitude.toFixed(4)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
