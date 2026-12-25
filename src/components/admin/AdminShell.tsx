'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  ShoppingBag,
  ShieldCheck,
  Wallet,
  History,
  ArrowUpRight,
  Menu,
  X,
  Sparkles,
} from 'lucide-react';

const items = [
  { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/admin/bi', label: 'Phân tích BI', icon: ChartNoAxesCombined },
  { href: '/admin/orders', label: 'Đơn hàng', icon: ShoppingBag },
  { href: '/admin/moderation', label: 'Kiểm duyệt', icon: ShieldCheck },
  { href: '/admin/withdrawals', label: 'Giải ngân', icon: Wallet },
  { href: '/admin/audit', label: 'Nhật ký', icon: History },
];

export function AdminShell({
  children,
  name,
  role,
}: {
  children: React.ReactNode;
  name: string;
  role: string;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const visible = items.filter(
    (i) => role === 'ADMIN' || i.href === '/admin/moderation',
  );
  const currentLabel =
    items.find((i) =>
      i.href === '/admin' ? path === i.href : path.startsWith(i.href),
    )?.label ?? 'Chi tiết';

  return (
    <div className="admin-workspace min-h-screen bg-canvas text-foreground lg:grid lg:grid-cols-[244px_minmax(0,1fr)]">
      <aside className="relative border-b border-brand-border bg-[#0c0e15] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-6 py-6">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#6d5df6] to-[#9d8df8] text-sm font-bold text-white shadow-[0_4px_14px_rgba(109,93,246,0.45)]">
              C
            </span>
            <span className="font-display text-2xl font-semibold tracking-tight text-foreground">
              campus<span className="text-brand">.</span>
            </span>
          </Link>
          <button
            className="rounded-lg border border-brand-border bg-surface p-2 text-ink-secondary lg:hidden"
            aria-expanded={open}
            aria-label="Menu quản trị"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <div className={`${open ? 'block' : 'hidden'} flex-1 px-3 pb-5 lg:block`}>
          <p className="px-3 pb-3 text-[11px] font-medium tracking-wide text-brand-muted">
            Không gian điều hành
          </p>
          <nav aria-label="Quản trị" className="space-y-1.5">
            {visible.map(({ href, label, icon: Icon }) => {
              const active =
                href === '/admin' ? path === href : path.startsWith(href);
              return (
                <Link
                  href={href}
                  key={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`group flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-[13.5px] transition-colors ${
                    active
                      ? 'border border-[#2f364d] bg-[#171b27] font-semibold text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'border border-transparent text-ink-secondary hover:bg-[#131722] hover:text-foreground'
                  }`}
                >
                  <Icon
                    size={18}
                    className={
                      active
                        ? 'text-brand'
                        : 'text-brand-muted group-hover:text-ink-secondary'
                    }
                  />
                  <span className="flex-1">{label}</span>
                  {active && (
                    <span className="size-1.5 rounded-full bg-brand shadow-[0_0_8px_#9d8df8]" />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="mt-8 border-t border-brand-border px-2 pt-5">
            <Link
              href="/"
              className="flex items-center justify-between rounded-xl border border-brand-border bg-[#11141d] px-3.5 py-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-[#323a52] hover:text-foreground"
            >
              Về sàn giao dịch
              <ArrowUpRight size={15} className="text-brand" />
            </Link>
          </div>
        </div>

        <div className="hidden border-t border-brand-border p-4 lg:block">
          <div className="flex items-center gap-3 rounded-xl border border-brand-border bg-[#12151f] p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6d5df6]/30 to-[#38bdf8]/20 text-sm font-semibold text-brand ring-1 ring-brand/30">
              {name.split(' ').at(-1)?.[0]}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-foreground">
                {name}
              </p>
              <p className="mt-0.5 text-[11px] text-brand-muted">
                {role === 'ADMIN' ? 'Quản trị viên' : 'Kiểm duyệt viên'}
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="hidden items-center justify-between border-b border-brand-border bg-[#0c0e15]/90 px-8 py-4 backdrop-blur lg:flex">
          <div className="flex items-center gap-3 text-xs">
            <span className="text-brand-muted">Campus C2C</span>
            <span className="text-[#353d54]">/</span>
            <span className="font-medium text-foreground">{currentLabel}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-[#141824] px-3 py-1.5 text-[11.5px] font-medium text-ink-secondary">
              <span className="size-1.5 rounded-full bg-success shadow-[0_0_8px_#34d399]" />
              HCMUTE · Đề tài B5
            </span>
            {role === 'ADMIN' && path !== '/admin/bi' && (
              <Link
                href="/admin/bi"
                className="admin-cta inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
              >
                <Sparkles size={13} />
                Phân tích BI
              </Link>
            )}
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto max-w-[1520px] px-5 py-7 sm:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
