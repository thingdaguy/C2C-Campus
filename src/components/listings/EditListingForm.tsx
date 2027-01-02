'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ListingImagesInput } from '@/components/listings/ListingImagesInput';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';

interface EditListingFormProps {
  listing: {
    id: string;
    slug: string;
    title: string;
    description: string;
    price: number;
    listingType: 'SELL' | 'SWAP' | 'FREE_SHARE';
    allowVietqr: boolean;
    allowDirectPay: boolean;
    status: 'ACTIVE' | 'RESERVED' | 'SOLD' | 'HIDDEN';
    images: string[];
  };
}

export function EditListingForm({ listing }: EditListingFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(listing.title);
  const [description, setDescription] = useState(listing.description);
  const [price, setPrice] = useState(listing.price);
  const [allowVietqr, setAllowVietqr] = useState(listing.allowVietqr);
  const [allowDirectPay, setAllowDirectPay] = useState(listing.allowDirectPay);
  const [status, setStatus] = useState<
    'ACTIVE' | 'RESERVED' | 'SOLD' | 'HIDDEN'
  >(listing.status);
  const [imageUrls, setImageUrls] = useState<string[]>(listing.images);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isLocked = listing.status === 'RESERVED' || listing.status === 'SOLD';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLocked) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/listings/${listing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          price: Number(price),
          ...(listing.listingType === 'SELL'
            ? { allowVietqr, allowDirectPay }
            : {}),
          status,
          images: imageUrls,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Không thể cập nhật tin đăng.');
        return;
      }
      router.push(`/listings/${listing.slug}`);
      router.refresh();
    } catch {
      setError('Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="border-t border-brand-border pt-6">
      {isLocked && (
        <div className="mb-5 rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-xs font-medium text-warning">
          Tin đăng đang ở trạng thái <strong>{listing.status}</strong> (đang có
          đơn hàng hoặc đã bán), không thể chỉnh sửa nội dung hay mở bán lại.
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-foreground">
              Tiêu đề tin đăng
            </label>
            <Input
              type="text"
              required
              minLength={4}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-foreground">
                Giá bán (VND)
              </label>
              <Input
                type="number"
                min={0}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="mt-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground">
                Trạng thái
              </label>
              <Select
                value={status}
                onChange={(e) =>
                  setStatus(
                    e.target.value as 'ACTIVE' | 'RESERVED' | 'SOLD' | 'HIDDEN',
                  )
                }
                className="mt-1.5"
              >
                <option value="ACTIVE">Đang mở</option>
                <option value="HIDDEN">Tạm ẩn</option>
              </Select>
            </div>
          </div>

          {listing.listingType === 'SELL' && (
            <div className="space-y-2 rounded-xl border border-brand-border bg-surface-subtle/60 p-4">
              <p className="text-xs font-semibold text-foreground">
                Hình thức thanh toán chấp nhận
              </p>
              <div className="flex flex-wrap gap-4 text-xs">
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
                  Tiền mặt trực tiếp khi gặp mặt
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
            <label className="block text-xs font-semibold text-foreground">
              Mô tả chi tiết
            </label>
            <Textarea
              required
              minLength={10}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <ListingImagesInput
            id="edit-image-url-input"
            imageUrls={imageUrls}
            onChange={setImageUrls}
            onError={setError}
          />

          {error && <p className="text-xs font-medium text-danger">{error}</p>}

          <div className="flex flex-wrap items-center gap-3 border-t border-brand-border pt-5">
            <Button
              type="submit"
              variant="nocturne"
              size="lg"
              disabled={loading || isLocked}
            >
              {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
            <Link
              href={`/listings/${listing.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-border px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:border-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Quay lại tin đăng
            </Link>
          </div>
        </form>
    </div>
  );
}
