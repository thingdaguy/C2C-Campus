'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Loader2, MapPin, Navigation, Search, Sparkles } from 'lucide-react';
import type { PlaceSuggestion } from '@/app/api/places/suggest/route';
import { MeetupMapBox } from '@/components/detail/MeetupMapBox';
import Navbar from '@/components/layout/Navbar';
import { ListingImagesInput } from '@/components/listings/ListingImagesInput';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import {
  HCMUTE_CAMPUS_ADDRESS,
  HCMUTE_CAMPUS_COORDS,
  LISTING_QUOTA_PRICE_VND,
} from '@/config/campus.config';
import type { CampusZone, LocationScope, MeetingPoint } from '@/types';

interface NewListingScreenProps {
  points: MeetingPoint[];
  courses: Array<{ courseCode: string; courseName: string; faculty: string }>;
  initialQuota?: number;
  initialWalletBalance?: number;
}

export default function NewListingPage({
  points,
  courses,
  initialQuota = 3,
  initialWalletBalance = 0,
}: NewListingScreenProps) {
  const router = useRouter();

  const [quota, setQuota] = useState(initialQuota);
  const [walletBalance, setWalletBalance] = useState(initialWalletBalance);
  const [quotaSlots, setQuotaSlots] = useState(1);
  const [quotaQr, setQuotaQr] = useState<{
    vietqrUrl: string;
    transferContent: string;
    amount: number;
  } | null>(null);
  const [buyingQuota, setBuyingQuota] = useState(false);

  const [selectedPoints, setSelectedPoints] = useState<string[]>(
    points[0] ? [points[0].id] : [],
  );
  const [locationScope, setLocationScope] =
    useState<LocationScope>('CAMPUS_PRESET');
  const [customLocationLabel, setCustomLocationLabel] = useState('');
  const [customCoords, setCustomCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);

  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState(
    courses[0]?.courseCode ?? 'ECOM430984',
  );
  const [category, setCategory] = useState<
    'TEXTBOOK' | 'STUDY_DEVICE' | 'LAB_KIT'
  >('TEXTBOOK');
  const [listingType, setListingType] = useState<
    'SELL' | 'SWAP' | 'FREE_SHARE'
  >('SELL');
  const [allowVietqr, setAllowVietqr] = useState(true);
  const [allowDirectPay, setAllowDirectPay] = useState(true);
  const [condition, setCondition] = useState<
    'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR'
  >('GOOD');
  const [campusZone, setCampusZone] = useState<CampusZone>('LIBRARY');
  const [price, setPrice] = useState(65000);
  const [description, setDescription] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (locationScope !== 'OUTSIDE_CAMPUS') return;
    const q = customLocationLabel.trim();
    if (q.length < 2 || customCoords) return;

    const timer = setTimeout(async () => {
      setIsSearchingPlaces(true);
      try {
        const res = await fetch(
          `/api/places/suggest?q=${encodeURIComponent(q)}`,
        );
        if (res.ok) {
          const data = (await res.json()) as {
            suggestions?: PlaceSuggestion[];
          };
          setSuggestions(data.suggestions ?? []);
        }
      } catch {
        setSuggestions([]);
      } finally {
        setIsSearchingPlaces(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [customLocationLabel, locationScope, customCoords]);

  // Poll quota purchase status when VietQR is active
  useEffect(() => {
    if (!quotaQr) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch('/api/listings/quota');
        if (!res.ok) return;
        const json = await res.json();
        const nextQuota = json.data?.freeListingQuota;
        if (typeof nextQuota === 'number' && nextQuota > quota) {
          setQuota(nextQuota);
          setQuotaQr(null);
          setNotice('Thanh toán thành công! Đã cộng lượt đăng tin vào tài khoản.');
        }
      } catch {
        // ignore transient error
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [quotaQr, quota]);

  async function handleBuyQuota(method: 'WALLET' | 'VIETQR') {
    setError(null);
    setNotice(null);
    setBuyingQuota(true);
    try {
      const res = await fetch('/api/listings/quota', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slots: quotaSlots, paymentMethod: method }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể mua thêm lượt đăng.');
        return;
      }
      if (method === 'WALLET') {
        setQuota(json.data.freeListingQuota);
        setWalletBalance(json.data.walletBalance);
        setNotice(`Đã mua thành công ${quotaSlots} lượt đăng bài từ số dư ví.`);
      } else {
        setQuotaQr({
          vietqrUrl: json.data.vietqrUrl,
          transferContent: json.data.transferContent,
          amount: quotaSlots * LISTING_QUOTA_PRICE_VND,
        });
      }
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setBuyingQuota(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          courseCode,
          category,
          listingType,
          allowVietqr: listingType === 'SELL' ? allowVietqr : false,
          allowDirectPay: listingType === 'SELL' ? allowDirectPay : true,
          condition,
          campusZone,
          locationScope,
          customLocationLabel:
            locationScope === 'CAMPUS_PRESET'
              ? null
              : customLocationLabel.trim() || null,
          customLocationLat:
            locationScope === 'OUTSIDE_CAMPUS' ? customCoords?.lat ?? null : null,
          customLocationLng:
            locationScope === 'OUTSIDE_CAMPUS' ? customCoords?.lng ?? null : null,
          price: listingType === 'FREE_SHARE' ? 0 : Number(price),
          description,
          meetingPointIds:
            locationScope === 'OUTSIDE_CAMPUS' ? [] : selectedPoints,
          images: imageUrls,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể đăng tin.');
        return;
      }
      router.push(`/listings/${json.data.listing.slug}`);
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  const locationInvalid =
    (locationScope === 'CAMPUS_PRESET' && selectedPoints.length === 0) ||
    ((locationScope === 'CAMPUS_CUSTOM' ||
      locationScope === 'OUTSIDE_CAMPUS') &&
      customLocationLabel.trim().length < 3);

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="new" />
      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-5 py-10 sm:px-8"
      >
        <div className="border-b border-brand-border pb-6">
          <h1 className="font-sans text-3xl font-semibold tracking-[-0.03em] text-foreground">
            Đăng tin mới
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Lượt đăng còn lại:{' '}
            <strong className="font-medium text-foreground">{quota}</strong>{' '}
            lượt · Phí thêm lượt:{' '}
            {LISTING_QUOTA_PRICE_VND.toLocaleString('vi-VN')} ₫ / tin
          </p>
        </div>

        {notice && (
          <div className="rounded-xl border border-success-border bg-success-soft px-4 py-3 text-xs font-medium text-success">
            {notice}
          </div>
        )}

        {quota <= 0 && (
          <section className="space-y-4 rounded-2xl border border-warning-border bg-warning-soft/40 p-5">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Bạn đã dùng hết lượt đăng miễn phí
                </h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  Mua thêm lượt đăng ({LISTING_QUOTA_PRICE_VND.toLocaleString('vi-VN')}{' '}
                  ₫/lượt) để tiếp tục đăng tin. Số dư ví hiện tại:{' '}
                  {walletBalance.toLocaleString('vi-VN')} ₫.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Select
                value={quotaSlots}
                onChange={(e) => setQuotaSlots(Number(e.target.value))}
                className="w-40"
              >
                <option value={1}>1 lượt (5.000 ₫)</option>
                <option value={3}>3 lượt (15.000 ₫)</option>
                <option value={5}>5 lượt (25.000 ₫)</option>
              </Select>
              <Button
                type="button"
                variant="nocturne"
                disabled={
                  buyingQuota ||
                  walletBalance < quotaSlots * LISTING_QUOTA_PRICE_VND
                }
                onClick={() => handleBuyQuota('WALLET')}
              >
                Trừ ví ngay
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={buyingQuota}
                onClick={() => handleBuyQuota('VIETQR')}
              >
                Lấy mã VietQR
              </Button>
            </div>

            {quotaQr && (
              <div className="flex flex-wrap items-center gap-4 border-t border-warning-border/60 pt-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={quotaQr.vietqrUrl}
                  alt="QR mua lượt đăng tin"
                  className="h-36 w-36 rounded-lg border border-brand-border object-contain"
                />
                <div className="space-y-1.5 text-xs text-ink-secondary">
                  <p className="font-semibold text-foreground">
                    Quét mã để mua {quotaSlots} lượt đăng
                  </p>
                  <p>
                    Số tiền:{' '}
                    <strong className="font-medium text-foreground">
                      {quotaQr.amount.toLocaleString('vi-VN')} ₫
                    </strong>
                  </p>
                  <p>
                    Nội dung CK:{' '}
                    <code className="bg-surface-subtle px-1.5 py-0.5 font-medium text-foreground">
                      {quotaQr.transferContent}
                    </code>
                  </p>
                  <p className="text-[11px] text-brand">
                    Đang chờ SePay xác nhận tự động…
                  </p>
                </div>
              </div>
            )}
          </section>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          <section className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                1. Thông tin sản phẩm
              </h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Mô tả rõ môn học và tình trạng để sinh viên cùng khoa tìm thấy nhanh hơn.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground">
                Tiêu đề
              </label>
              <Input
                type="text"
                required
                minLength={4}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Giáo trình Thương mại điện tử 2025"
                className="mt-1.5"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-foreground">
                  Học phần
                </label>
                <Select
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  className="mt-1.5 font-sans"
                >
                  {courses.map((c) => (
                    <option key={c.courseCode} value={c.courseCode}>
                      {c.courseCode} — {c.courseName}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground">
                  Danh mục
                </label>
                <Select
                  value={category}
                  onChange={(e) =>
                    setCategory(
                      e.target.value as
                        | 'TEXTBOOK'
                        | 'STUDY_DEVICE'
                        | 'LAB_KIT',
                    )
                  }
                  className="mt-1.5"
                >
                  <option value="TEXTBOOK">Giáo trình</option>
                  <option value="STUDY_DEVICE">Thiết bị học tập</option>
                  <option value="LAB_KIT">Kit thực hành</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground">
                  Hình thức
                </label>
                <Select
                  value={listingType}
                  onChange={(e) =>
                    setListingType(
                      e.target.value as 'SELL' | 'SWAP' | 'FREE_SHARE',
                    )
                  }
                  className="mt-1.5"
                >
                  <option value="SELL">Bán</option>
                  <option value="SWAP">Đổi chéo</option>
                  <option value="FREE_SHARE">Tặng miễn phí</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-foreground">
                  Giá (VND)
                </label>
                <Input
                  type="number"
                  min={0}
                  disabled={listingType === 'FREE_SHARE'}
                  value={listingType === 'FREE_SHARE' ? 0 : price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="mt-1.5 font-sans tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground">
                  Tình trạng
                </label>
                <Select
                  value={condition}
                  onChange={(e) =>
                    setCondition(
                      e.target.value as 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR',
                    )
                  }
                  className="mt-1.5"
                >
                  <option value="NEW">Mới 100%</option>
                  <option value="LIKE_NEW">Như mới</option>
                  <option value="GOOD">Tốt</option>
                  <option value="FAIR">Khá</option>
                </Select>
              </div>
            </div>
            {listingType === 'SELL' && (
              <div className="space-y-2 rounded-xl border border-brand-border bg-surface-subtle/60 p-4">
                <p className="text-xs font-semibold text-foreground">
                  Hình thức thanh toán chấp nhận (chọn 1 hoặc cả 2)
                </p>
                <div className="flex flex-wrap gap-5 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-foreground">
                    <input
                      type="checkbox"
                      checked={allowDirectPay}
                      onChange={(e) => {
                        if (!e.target.checked && !allowVietqr) return;
                        setAllowDirectPay(e.target.checked);
                      }}
                      className="h-4 w-4 accent-brand"
                    />
                    Thanh toán trực tiếp khi gặp mặt (tiền mặt)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-foreground">
                    <input
                      type="checkbox"
                      checked={allowVietqr}
                      onChange={(e) => {
                        if (!e.target.checked && !allowDirectPay) return;
                        setAllowVietqr(e.target.checked);
                      }}
                      className="h-4 w-4 accent-brand"
                    />
                    Chuyển khoản VietQR qua sàn (giữ tiền 3 ngày)
                  </label>
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-foreground">
                Mô tả chi tiết
              </label>
              <Textarea
                required
                minLength={10}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ghi rõ năm xuất bản, tình trạng ghi chú, phụ kiện đi kèm..."
                className="mt-1.5"
              />
            </div>
          </section>

          {/* Location Selection */}
          <section className="space-y-4 border-t border-brand-border pt-8">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                2. Địa điểm giao nhận
              </h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Chọn điểm hẹn trong khuôn viên ĐH SPKT hoặc nhập địa chỉ gặp mặt bên ngoài.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                {
                  value: 'CAMPUS_PRESET' as const,
                  label: 'Điểm gợi ý trong trường',
                  icon: Building2,
                },
                {
                  value: 'CAMPUS_CUSTOM' as const,
                  label: 'Vị trí khác trong UTE',
                  icon: MapPin,
                },
                {
                  value: 'OUTSIDE_CAMPUS' as const,
                  label: 'Địa điểm ngoài trường',
                  icon: Navigation,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = locationScope === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setLocationScope(opt.value);
                      setCustomCoords(null);
                    }}
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left text-xs font-medium transition-colors ${
                      active
                        ? 'border-foreground bg-surface-subtle font-semibold text-foreground'
                        : 'border-brand-border bg-surface text-ink-secondary hover:border-foreground/40 hover:text-foreground'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {locationScope !== 'OUTSIDE_CAMPUS' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    Khu vực ưu tiên
                  </label>
                  <Select
                    value={campusZone}
                    onChange={(e) =>
                      setCampusZone(e.target.value as CampusZone)
                    }
                    className="mt-1.5"
                  >
                    <option value="LIBRARY">Thư viện</option>
                    <option value="MAIN_CAMPUS">Cơ sở chính</option>
                    <option value="DORM_A">KTX Khu A</option>
                    <option value="DORM_B">KTX Khu B</option>
                    <option value="LAB_AREA">Khu Lab</option>
                  </Select>
                </div>

                <div className="flex flex-wrap gap-2">
                  {points.map((p) => {
                    const checked = selectedPoints.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setSelectedPoints((prev) =>
                            checked
                              ? prev.filter((id) => id !== p.id)
                              : [...prev, p.id],
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                          checked
                            ? 'border-foreground bg-foreground text-surface'
                            : 'border-brand-border bg-surface text-ink-secondary hover:border-foreground/40 hover:text-foreground'
                        }`}
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        {p.buildingName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {locationScope === 'CAMPUS_CUSTOM' && (
              <div>
                <label
                  htmlFor="campus-custom-label"
                  className="block text-xs font-medium text-foreground"
                >
                  Ghi chú vị trí cụ thể trong trường UTE
                </label>
                <Input
                  id="campus-custom-label"
                  type="text"
                  required
                  value={customLocationLabel}
                  onChange={(e) => setCustomLocationLabel(e.target.value)}
                  placeholder="VD: Căng tin khu B, Trước phòng A2-201..."
                  className="mt-1.5"
                />
              </div>
            )}

            {locationScope === 'OUTSIDE_CAMPUS' && (
              <div className="space-y-2">
                <label
                  htmlFor="outside-location-input"
                  className="block text-xs font-medium text-foreground"
                >
                  Nhập địa chỉ hẹn ngoài trường (có gợi ý địa chỉ thật)
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted"
                    aria-hidden="true"
                  />
                  <Input
                    id="outside-location-input"
                    type="text"
                    required
                    value={customLocationLabel}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomLocationLabel(val);
                      setCustomCoords(null);
                      if (val.trim().length < 2) setSuggestions([]);
                    }}
                    placeholder="VD: Vincom Thủ Đức, Highlands Võ Văn Ngân..."
                    className="pl-9 pr-9"
                  />
                  {isSearchingPlaces && (
                    <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-brand-muted" />
                  )}
                </div>
                {suggestions.length > 0 && (
                  <ul className="divide-y divide-brand-border overflow-hidden rounded-xl border border-brand-border bg-surface">
                    {suggestions.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomLocationLabel(item.label);
                            setCustomCoords({
                              lat: item.lat,
                              lng: item.lng,
                            });
                            setSuggestions([]);
                          }}
                          className="flex w-full items-start gap-2 px-3.5 py-2.5 text-left text-xs hover:bg-surface-subtle"
                        >
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                          <span className="line-clamp-2">{item.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <MeetupMapBox
              meetingPoints={points.filter((p) =>
                selectedPoints.includes(p.id),
              )}
              heightClass="h-56"
              hidePointGrid
              title={
                locationScope === 'OUTSIDE_CAMPUS'
                  ? customLocationLabel || 'Địa điểm ngoài trường'
                  : 'Khuôn viên ĐH SPKT TP.HCM (HCMUTE)'
              }
              subtitle={
                locationScope === 'OUTSIDE_CAMPUS'
                  ? 'Vị trí hẹn ngoài trường hiển thị trên Google Maps'
                  : customLocationLabel || HCMUTE_CAMPUS_ADDRESS
              }
              customQuery={
                locationScope === 'OUTSIDE_CAMPUS'
                  ? customLocationLabel || HCMUTE_CAMPUS_ADDRESS
                  : undefined
              }
              customCoords={
                locationScope === 'OUTSIDE_CAMPUS'
                  ? customCoords
                  : HCMUTE_CAMPUS_COORDS
              }
            />
          </section>

          <section className="space-y-3 border-t border-brand-border pt-8">
            <h2 className="text-base font-semibold text-foreground">
              3. Hình ảnh sản phẩm
            </h2>
            <ListingImagesInput
              id="image-url-input"
              imageUrls={imageUrls}
              onChange={setImageUrls}
              onError={setError}
            />
          </section>

          {error && (
            <p className="text-xs font-medium text-danger">{error}</p>
          )}
          <div className="border-t border-brand-border pt-6">
            <Button
              type="submit"
              variant="nocturne"
              size="lg"
              disabled={loading || quota <= 0 || locationInvalid}
            >
              {loading ? 'Đang đăng…' : 'Đăng tin ngay'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
