'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShoppingBag, Plus, UserCheck, ShieldAlert, MapPin, ShieldCheck } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import type { CampusZone } from '@/types/enums';

export interface NavbarProps {
  initialQuery?: string;
  initialZone?: string;
  activeRoute?: 'home' | 'course' | 'map' | 'bi' | 'moderation' | 'detail' | 'checkout' | 'account' | 'new' | 'auth' | 'seller';
}

interface SessionUser {
  id: string;
  studentCode: string;
  fullName: string;
  role: 'STUDENT' | 'MODERATOR' | 'ADMIN';
  creditPoints: number;
}

const CAMPUS_ZONE_OPTIONS: { value: CampusZone; label: string }[] = [
  { value: 'MAIN_CAMPUS', label: 'Cơ sở chính' },
  { value: 'DORM_A', label: 'KTX Khu A' },
  { value: 'DORM_B', label: 'KTX Khu B' },
  { value: 'LIBRARY', label: 'Thư viện' },
  { value: 'LAB_AREA', label: 'Khu Lab' },
];

export default function Navbar({
  initialQuery,
  initialZone,
  activeRoute = 'home',
}: NavbarProps) {
  const { items, setIsOpen } = useCart();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        if (json?.ok && json.data?.user) {
          setUser(json.data.user as SessionUser);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-surface/15 bg-nocturne text-surface">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-10">
        <div className="flex items-center gap-3.5">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 transition-opacity duration-150 hover:opacity-85"
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 items-center justify-center border border-surface/40 font-display text-sm font-semibold italic text-brass"
            >
              C
            </span>
            <span translate="no" className="font-display text-xl font-semibold tracking-tight text-surface">
              campus.
            </span>
          </Link>
          <span className="hidden h-4 w-px bg-surface/20 sm:block" aria-hidden="true" />
          <span className="hidden text-xs text-surface/65 sm:inline">
            Sàn giáo trình &amp; thiết bị HCMUTE
          </span>
        </div>

        <div className="flex items-center gap-4 sm:gap-5">
          <nav className="hidden items-center gap-5 md:flex" aria-label="Điều hướng chính">
            <Link
              href="/"
              aria-current={activeRoute === 'home' ? 'page' : undefined}
              className={`border-b py-1 text-[13px] font-medium transition-colors duration-150 ${
                activeRoute === 'home'
                  ? 'border-brass text-brass'
                  : 'border-transparent text-surface/80 hover:text-surface'
              }`}
            >
              Sàn giao dịch
            </Link>
            <Link
              href="/courses/ECOM430984"
              aria-current={activeRoute === 'course' ? 'page' : undefined}
              className={`border-b py-1 text-[13px] font-medium transition-colors duration-150 ${
                activeRoute === 'course'
                  ? 'border-brass text-brass'
                  : 'border-transparent text-surface/80 hover:text-surface'
              }`}
            >
              Môn học
            </Link>
            <Link
              href="/map"
              aria-current={activeRoute === 'map' ? 'page' : undefined}
              className={`inline-flex items-center gap-1 border-b py-1 text-[13px] font-medium transition-colors duration-150 ${
                activeRoute === 'map'
                  ? 'border-brass text-brass'
                  : 'border-transparent text-surface/80 hover:text-surface'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Bản đồ
            </Link>
            <Link
              href="/listings/new"
              aria-current={activeRoute === 'new' ? 'page' : undefined}
              className={`inline-flex items-center gap-1 border-b py-1 text-[13px] font-medium transition-colors duration-150 ${
                activeRoute === 'new'
                  ? 'border-brass text-brass'
                  : 'border-transparent text-surface/80 hover:text-surface'
              }`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Đăng tin
            </Link>
            {(user?.role === 'MODERATOR' || user?.role === 'ADMIN' || activeRoute === 'moderation') && (
              <Link
                href="/admin/moderation"
                aria-current={activeRoute === 'moderation' ? 'page' : undefined}
                className={`inline-flex items-center gap-1 border-b py-1 text-[13px] font-medium transition-colors duration-150 ${
                  activeRoute === 'moderation'
                    ? 'border-brass text-brass'
                    : 'border-transparent text-surface/80 hover:text-surface'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Kiểm duyệt
              </Link>
            )}
            {(!loaded || user?.role === 'ADMIN' || activeRoute === 'bi') && (
              <Link
                href="/admin/bi"
                aria-current={activeRoute === 'bi' ? 'page' : undefined}
                className={`inline-flex items-center gap-1 border-b py-1 text-[13px] font-medium transition-colors duration-150 ${
                  activeRoute === 'bi'
                    ? 'border-brass text-brass'
                    : 'border-transparent text-surface/80 hover:text-surface'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Admin BI
              </Link>
            )}
          </nav>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={`Mở giỏ tài liệu (${items.length} mục)`}
            className="relative inline-flex cursor-pointer items-center gap-1.5 border border-surface/25 px-2.5 py-1.5 text-xs font-medium text-surface/90 transition-colors hover:border-brass hover:text-brass"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Giỏ</span>
            <span className="font-mono text-[11px] font-semibold text-brass tabular-nums">
              {items.length}
            </span>
          </button>

          {user ? (
            <Link
              href="/account"
              className="flex items-center gap-2 border border-surface/25 px-3 py-1.5 text-xs text-surface/90 transition-colors hover:border-brass"
              title="Trang cá nhân & Ví sinh viên"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
              <span className="font-mono text-[11px] font-medium tabular-nums" translate="no">
                {user.studentCode}
              </span>
              <span className="text-surface/25" aria-hidden="true">
                /
              </span>
              <span className="font-mono text-[11px] font-semibold text-brass tabular-nums">
                {user.creditPoints} điểm
              </span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 border border-brass/50 bg-brass/10 px-3 py-1.5 text-xs font-semibold text-brass transition-colors hover:bg-brass hover:text-nocturne"
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loaded ? 'Đăng nhập' : '…'}</span>
            </Link>
          )}
        </div>

        {activeRoute !== 'home' && activeRoute !== 'auth' && activeRoute !== 'bi' && activeRoute !== 'checkout' && (
          <form
            method="GET"
            action="/"
            role="search"
            aria-label="Tìm kiếm nhanh"
            className="flex w-full items-center border border-surface/20 bg-nocturne-soft md:w-auto md:min-w-[360px]"
          >
            <label htmlFor="nav-sub-q" className="sr-only">
              Từ khóa tìm kiếm
            </label>
            <input
              id="nav-sub-q"
              type="search"
              name="q"
              defaultValue={initialQuery ?? ''}
              placeholder="Tìm giáo trình, mã môn…"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-xs text-surface placeholder:text-surface/50 focus-visible:outline-none"
            />
            <select
              aria-label="Khu vực"
              name="campusZone"
              defaultValue={initialZone ?? ''}
              className="border-l border-surface/20 bg-nocturne-soft px-2.5 py-2 text-xs text-surface/85 focus-visible:outline-none"
            >
              <option value="">Tất cả khu vực</option>
              {CAMPUS_ZONE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="cursor-pointer bg-brass px-3.5 py-2 text-xs font-semibold text-nocturne transition-colors hover:bg-brass-hover"
            >
              Tìm
            </button>
          </form>
        )}
      </div>

      {/* Mobile compact navigation strip */}
      <nav
        aria-label="Điều hướng di động"
        className="flex items-center gap-4 overflow-x-auto border-t border-surface/10 px-5 py-2 text-xs md:hidden"
      >
        <Link
          href="/"
          className={activeRoute === 'home' ? 'font-semibold text-brass whitespace-nowrap' : 'text-surface/80 whitespace-nowrap'}
        >
          Sàn giao dịch
        </Link>
        <Link
          href="/courses/ECOM430984"
          className={activeRoute === 'course' ? 'font-semibold text-brass whitespace-nowrap' : 'text-surface/80 whitespace-nowrap'}
        >
          Môn học
        </Link>
        <Link
          href="/map"
          className={activeRoute === 'map' ? 'font-semibold text-brass whitespace-nowrap' : 'text-surface/80 whitespace-nowrap'}
        >
          Bản đồ
        </Link>
        <Link
          href="/listings/new"
          className={activeRoute === 'new' ? 'font-semibold text-brass whitespace-nowrap' : 'text-surface/80 whitespace-nowrap'}
        >
          + Đăng tin
        </Link>
        <Link
          href="/admin/bi"
          className={activeRoute === 'bi' ? 'font-semibold text-brass whitespace-nowrap' : 'text-surface/80 whitespace-nowrap'}
        >
          Admin BI
        </Link>
      </nav>
    </header>
  );
}
