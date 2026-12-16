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
} from 'lucide-react';
const items = [
  { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/admin/bi', label: 'Phân tích', icon: ChartNoAxesCombined },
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
  return (
    <div className="admin-workspace min-h-screen bg-canvas lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="border-r border-brand-border bg-surface lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center justify-between px-6 py-6">
          <Link
            href="/admin"
            className="font-display text-3xl font-semibold text-brand"
          >
            campus.
          </Link>
          <button
            className="p-2 lg:hidden"
            aria-expanded={open}
            aria-label="Menu quản trị"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <div className={`${open ? 'block' : 'hidden'} px-3 pb-5 lg:block`}>
          <p className="px-3 pb-3 text-xs text-brand-muted">
            Không gian quản trị
          </p>
          <nav aria-label="Quản trị" className="space-y-1">
            {visible.map(({ href, label, icon: Icon }) => {
              const active =
                href === '/admin' ? path === href : path.startsWith(href);
              return (
                <Link
                  href={href}
                  key={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm ${active ? 'bg-brand-soft font-semibold text-brand' : 'text-ink-secondary hover:bg-canvas'}`}
                >
                  <Icon size={19} />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 border-t border-brand-border px-3 pt-5">
            <Link
              href="/"
              className="flex items-center justify-between text-sm text-ink-secondary"
            >
              Về sàn giao dịch
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <div className="absolute bottom-6 left-6 right-6 hidden lg:block">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand">
              {name.split(' ').at(-1)?.[0]}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="mt-1 text-xs text-brand-muted">
                {role === 'ADMIN' ? 'Quản trị viên' : 'Kiểm duyệt viên'}
              </p>
            </div>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="hidden items-center justify-between border-b border-brand-border bg-surface px-8 py-4 text-xs text-brand-muted lg:flex">
          <span>
            Campus C2C /{' '}
            {items.find((i) => i.href === path)?.label ?? 'Chi tiết'}
          </span>
          <span>HCMUTE · Sàn trao đổi sinh viên</span>
        </div>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 lg:py-9"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
