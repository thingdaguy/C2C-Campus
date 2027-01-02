'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Menu,
  X,
  ShoppingBag,
  Plus,
  Search,
  MapPin,
  UserRound,
  ArrowUpRight,
  ChevronDown,
  ClipboardList,
  FileText,
  LogOut,
  MessageCircle,
  ShieldCheck,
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
  const router = useRouter();
  const { items, setIsOpen } = useCart();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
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

  useEffect(() => {
    if (!menuOpen) return;
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setMenuOpen(false);
    setOpen(false);
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/login');
    router.refresh();
  }

  const adminUser = isAdminRole(user?.role);
  const canTrade = canTradeOnMarketplace(user?.role);
  const links: Array<[string, string, string]> = adminUser
    ? [
        ['/', 'Khám phá', 'home'],
        ['/admin', 'Quản trị', 'admin'],
        ['/admin/messages', 'Tin nhắn hỗ trợ', 'messages'],
      ]
    : [
        ['/', 'Khám phá', 'home'],
        ...(canModerateListings(user?.role)
          ? [['/admin/moderation', 'Kiểm duyệt', 'moderation'] as [string, string, string]]
          : []),
      ];
  const mobileLinks: Array<[string, string]> = adminUser
    ? [
        ['/', 'Khám phá'],
        ['/admin', 'Quản trị'],
        ['/admin/messages', 'Tin nhắn hỗ trợ'],
        ['/account', 'Tài khoản'],
      ]
    : [
        ['/', 'Khám phá'],
        ...(user
          ? [
              ['/account?tab=listings', 'Tin đăng của tôi'] as [string, string],
              ['/account?tab=orders', 'Đơn mua & Đơn bán'] as [string, string],
              ['/messages', 'Tin nhắn'] as [string, string],
              ['/account', 'Hồ sơ & Ví'] as [string, string],
            ]
          : []),
        ...(canModerateListings(user?.role)
          ? [['/admin/moderation', 'Kiểm duyệt'] as [string, string]]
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
          {user ? (
            <div ref={menuRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label={`Menu tài khoản (${user.fullName.split(' ').at(-1)})`}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-canvas"
              >
                <UserRound size={18} />
                <span>{user.fullName.split(' ').at(-1)}</span>
                <ChevronDown
                  size={14}
                  className={`text-brand-muted transition-transform ${menuOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Menu tài khoản"
                  className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-brand-border bg-surface p-1.5 shadow-lg"
                >
                  <div className="border-b border-brand-border/70 px-3 py-2">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {user.fullName}
                    </p>
                    <p className="text-[11px] text-brand-muted">
                      {adminUser ? 'Quản trị viên' : 'Tài khoản sinh viên'}
                    </p>
                  </div>
                  <div className="py-1">
                    {adminUser ? (
                      <>
                        <Link
                          role="menuitem"
                          href="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-canvas"
                        >
                          <ShieldCheck size={15} className="text-brand" />
                          Trang Quản trị
                        </Link>
                        <Link
                          role="menuitem"
                          href="/admin/messages"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-canvas"
                        >
                          <MessageCircle size={15} className="text-brand" />
                          Tin nhắn hỗ trợ
                        </Link>
                        <Link
                          role="menuitem"
                          href="/account"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-canvas"
                        >
                          <UserRound size={15} className="text-brand" />
                          Tài khoản điều hành
                        </Link>
                      </>
                    ) : (
                      <>
                        <Link
                          role="menuitem"
                          href="/account?tab=listings"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-canvas"
                        >
                          <FileText size={15} className="text-brand" />
                          Tin đăng của tôi
                        </Link>
                        <Link
                          role="menuitem"
                          href="/account?tab=orders"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-canvas"
                        >
                          <ClipboardList size={15} className="text-brand" />
                          Đơn mua &amp; Đơn bán
                        </Link>
                        <Link
                          role="menuitem"
                          href="/messages"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-canvas"
                        >
                          <MessageCircle size={15} className="text-brand" />
                          Tin nhắn
                        </Link>
                        <Link
                          role="menuitem"
                          href="/account?tab=profile"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-canvas"
                        >
                          <UserRound size={15} className="text-brand" />
                          Hồ sơ &amp; Ví
                        </Link>
                      </>
                    )}
                  </div>
                  <div className="border-t border-brand-border/70 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger-soft/60"
                    >
                      <LogOut size={15} />
                      Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden items-center gap-2 text-sm sm:flex"
            >
              <UserRound size={19} />
              Đăng nhập
            </Link>
          )}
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
          {mobileLinks.map(([href, label]) => (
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
          {user ? (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex min-h-11 items-center justify-between rounded-lg px-3 text-left text-danger hover:bg-danger-soft/50"
            >
              Đăng xuất
              <LogOut size={16} />
            </button>
          ) : (
            <Link href="/login" onClick={() => setOpen(false)} className="p-3">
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
