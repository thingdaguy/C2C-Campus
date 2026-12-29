'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ListingImagesInput } from '@/components/listings/ListingImagesInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';

interface EditListingFormProps {
  listing: {
    id: string;
    slug: string;
    title: string;
    description: string;
    price: number;
    pointValue: number;
    status: 'ACTIVE' | 'RESERVED' | 'SOLD' | 'HIDDEN';
    images: string[];
  };
}

export function EditListingForm({ listing }: EditListingFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(listing.title);
  const [description, setDescription] = useState(listing.description);
  const [price, setPrice] = useState(listing.price);
  const [pointValue, setPointValue] = useState(listing.pointValue);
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
          pointValue: Number(pointValue),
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
    <Card>
      <CardContent className="pt-6">
        {isLocked && (
          <div className="mb-4 rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-xs font-medium text-warning">
            Tin đăng đang ở trạng thái <strong>{listing.status}</strong> (đang có
            đơn hàng hoặc đã bán), không thể chỉnh sửa nội dung hay mở bán lại.
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                Điểm tín nhiệm
              </label>
              <Input
                type="number"
                min={0}
                value={pointValue}
                onChange={(e) => setPointValue(Number(e.target.value))}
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

          <div className="flex flex-wrap items-center gap-3 pt-2">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Quay lại tin đăng
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
