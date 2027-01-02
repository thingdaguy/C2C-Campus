'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Menu,
  X,
  ShoppingBag,
  Plus,
  Search,
  MapPin,
  UserRound,
  ArrowUpRight,
} from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import {
  canModerateListings,
  canTradeOnMarketplace,
  isAdminRole,
} from '@/lib/auth/rbac';
import type { UserRole } from '@/types/enums';
export interface NavbarProps {
  initialQuery?: string;
  initialZone?: string;
  activeRoute?: string;
}
export default function Navbar({
  initialQuery = '',
  initialZone,
  activeRoute,
}: NavbarProps) {
  const { items, setIsOpen } = useCart();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<{ fullName: string; role: UserRole } | null>(
    null,
  );
  useEffect(() => {
    let live = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (live) setUser(j.data?.user ?? null);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const adminUser = isAdminRole(user?.role);
  const canTrade = canTradeOnMarketplace(user?.role);
  const links: Array<[string, string, string]> = adminUser
    ? [
        ['/', 'Khám phá', 'home'],
        ['/admin', 'Quản trị', 'admin'],
        ['/admin/messages', 'Tin nhắn hỗ trợ', 'messages'],
        ['/account', 'Tài khoản', 'account'],
      ]
    : [
        ['/', 'Khám phá', 'home'],
        ...(user ? [['/messages', 'Tin nhắn', 'messages'] as [string, string, string]] : []),
        ['/account', 'Tài khoản', 'account'],
        ...(canModerateListings(user?.role)
          ? [['/admin/moderation', 'Kiểm duyệt', 'moderation'] as [string, string, string]]
          : []),
      ];
  return (
    <header className="sticky top-0 z-40 border-b border-brand-border bg-surface">
      <div className="mx-auto flex max-w-[1440px] items-center gap-5 px-5 py-4 sm:px-8 lg:px-12">
        <Link
          href="/"
          translate="no"
          className="font-display text-3xl font-semibold tracking-tight text-brand"
        >
          campus<span className="text-foreground">.</span>
        </Link>
        <nav
          aria-label="Điều hướng chính"
          className="ml-6 hidden items-center gap-6 lg:flex"
        >
          {links.map(([href, label, key]) => (
            <Link
              key={href}
              href={href}
              aria-current={activeRoute === key ? 'page' : undefined}
              className={`text-sm ${activeRoute === key ? 'font-semibold text-brand' : 'text-ink-secondary hover:text-brand'}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          {canTrade && (
            <button
              onClick={() => setIsOpen(true)}
              aria-label={`Giỏ hàng, ${items.length} sản phẩm`}
              className="relative rounded-full p-3 hover:bg-canvas"
            >
              <ShoppingBag size={20} />
              {items.length > 0 && (
                <span className="absolute right-0 top-0 rounded-full bg-brand px-1.5 text-xs text-surface">
                  {items.length}
                </span>
              )}
            </button>
          )}
          <Link
            href={user ? '/account' : '/login'}
            className="hidden items-center gap-2 text-sm sm:flex"
          >
            <UserRound size={19} />
            {user ? user.fullName.split(' ').at(-1) : 'Đăng nhập'}
          </Link>
          {canTrade && (
            <Link
              href="/listings/new"
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-brand px-3.5 text-sm font-semibold text-surface hover:bg-brand-hover sm:gap-2 sm:px-4"
            >
              <Plus size={18} />
              <span>Đăng tin</span>
            </Link>
          )}
          <button
            className="rounded-xl p-3 lg:hidden"
            aria-label={open ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      {open && (
        <nav
          id="mobile-nav"
          aria-label="Điều hướng di động"
          className="grid gap-1 border-t border-brand-border px-5 py-3 lg:hidden"
        >
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center justify-between rounded-lg px-3 hover:bg-canvas"
            >
              {label}
              <ArrowUpRight size={16} />
            </Link>
          ))}
          {!user && (
            <Link href="/login" className="p-3">
              Đăng nhập
            </Link>
          )}
        </nav>
      )}
      {activeRoute === 'home' && (
        <div className="border-t border-brand-border/60">
          <form
            action="/"
            method="GET"
            className="mx-auto flex max-w-4xl items-center gap-3 px-5 py-3"
          >
            <Search size={20} className="shrink-0 text-brand-muted" />
            <label htmlFor="catalog-search" className="sr-only">
              Tìm giáo trình hoặc thiết bị
            </label>
            <input
              id="catalog-search"
              name="q"
              defaultValue={initialQuery}
              placeholder="Tìm giáo trình, thiết bị hoặc mã học phần…"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm"
            />
            <MapPin size={17} className="hidden text-brand-muted sm:block" />
            <label htmlFor="campus-zone" className="sr-only">
              Khu vực
            </label>
            <select
              id="campus-zone"
              name="campusZone"
              defaultValue={initialZone ?? ''}
              className="hidden max-w-40 border-l border-brand-border bg-transparent px-3 py-2 text-sm sm:block"
            >
              <option value="">Toàn trường</option>
              <option value="MAIN_CAMPUS">Cơ sở chính</option>
              <option value="LIBRARY">Thư viện</option>
              <option value="DORM_A">KTX Khu A</option>
              <option value="DORM_B">KTX Khu B</option>
              <option value="LAB_AREA">Khu thực hành</option>
            </select>
            <button className="min-h-10 rounded-lg bg-brand-soft px-4 text-sm font-semibold text-brand">
              Tìm kiếm
            </button>
          </form>
        </div>
      )}
    </header>
  );
}
