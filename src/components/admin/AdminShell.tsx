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
  MessageSquare,
  ArrowUpRight,
  Menu,
  X,
  Sparkles,
  Bot,
} from 'lucide-react';

import {
  getRoleLabel,
  hasPermission,
  isAdminRole,
  type Permission,
} from '@/lib/auth/rbac';
import type { UserRole } from '@/types/enums';

const items: Array<{
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission: Permission;
}> = [
  { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard, permission: 'admin:operations' },
  { href: '/admin/bi', label: 'Phân tích BI', icon: ChartNoAxesCombined, permission: 'admin:operations' },
  { href: '/admin/assistant', label: 'Trợ lý BI', icon: Bot, permission: 'admin:operations' },
  { href: '/admin/orders', label: 'Đơn hàng', icon: ShoppingBag, permission: 'admin:operations' },
  { href: '/admin/moderation', label: 'Kiểm duyệt', icon: ShieldCheck, permission: 'admin:moderate' },
  { href: '/admin/withdrawals', label: 'Giải ngân', icon: Wallet, permission: 'admin:operations' },
  { href: '/admin/messages', label: 'Tin nhắn', icon: MessageSquare, permission: 'admin:operations' },
  { href: '/admin/audit', label: 'Nhật ký', icon: History, permission: 'admin:operations' },
];

export function AdminShell({
  children,
  name,
  role,
}: {
  children: React.ReactNode;
  name: string;
  role: UserRole;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const visible = items.filter((i) => hasPermission(role, i.permission));
  const currentLabel =
    items.find((i) =>
      i.href === '/admin' ? path === i.href : path.startsWith(i.href),
    )?.label ?? 'Chi tiết';

  return (
    <div className="admin-workspace min-h-screen bg-canvas text-foreground lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      <aside className="relative border-b border-brand-border bg-surface lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-6 py-6">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#111318] text-sm font-semibold text-white shadow-xs">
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
          <p className="px-3 pb-2.5 text-[11px] font-medium text-brand-muted">
            Điều hành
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
                  className={`group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13.5px] transition-colors ${
                    active
                      ? 'bg-[#111318] font-medium text-white shadow-xs'
                      : 'text-ink-secondary hover:bg-[#f4f5f8] hover:text-foreground'
                  }`}
                >
                  <Icon
                    size={17}
                    className={
                      active
                        ? 'text-white'
                        : 'text-brand-muted group-hover:text-foreground'
                    }
                  />
                  <span className="flex-1">{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-8 border-t border-brand-border px-1 pt-5">
            <Link
              href="/"
              className="flex items-center justify-between rounded-xl border border-brand-border bg-[#fafbfc] px-3.5 py-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-[#cfd5e2] hover:text-foreground"
            >
              Về sàn giao dịch
              <ArrowUpRight size={15} className="text-brand" />
            </Link>
          </div>
        </div>

        <div className="hidden border-t border-brand-border p-4 lg:block">
          <div className="flex items-center gap-3 rounded-xl border border-brand-border bg-[#fafbfc] p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#111318] text-xs font-medium text-white">
              {name.split(' ').at(-1)?.[0]}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-foreground">
                {name}
              </p>
              <p className="mt-0.5 text-[11px] text-brand-muted">
                {getRoleLabel(role)}
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="hidden items-center justify-between border-b border-brand-border bg-surface/85 px-8 py-4 backdrop-blur lg:flex">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="text-brand-muted">Campus C2C</span>
            <span className="text-[#cfd4df]">/</span>
            <span className="font-medium text-foreground">{currentLabel}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-[#fafbfc] px-3 py-1.5 text-[11.5px] font-medium text-ink-secondary">
              <span className="size-1.5 rounded-full bg-[#16a34a]" />
              HCMUTE · Đề tài B5
            </span>
            {isAdminRole(role) && path !== '/admin/assistant' && (
              <Link
                href="/admin/assistant"
                className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-surface px-3.5 py-1.5 text-xs font-medium text-foreground shadow-xs transition-colors hover:border-[#cfd5e2] hover:bg-[#fafbfc]"
              >
                <Bot size={13} className="text-brand" />
                Trợ lý BI
              </Link>
            )}
            {isAdminRole(role) && path !== '/admin/bi' && (
              <Link
                href="/admin/bi"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#5b46f6] px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#4c38e0]"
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
