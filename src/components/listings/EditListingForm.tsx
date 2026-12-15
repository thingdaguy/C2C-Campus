'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ImagePlus, Trash2, ArrowLeft } from 'lucide-react';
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
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>(listing.images);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function handleAddImageUrl() {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (
      !trimmed.startsWith('/') &&
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('http://')
    ) {
      setError('Link ảnh phải bắt đầu bằng https://, http:// hoặc /');
      return;
    }
    if (imageUrls.length >= 5) {
      setError('Tối đa 5 ảnh cho mỗi tin đăng.');
      return;
    }
    if (!imageUrls.includes(trimmed)) {
      setImageUrls((prev) => [...prev, trimmed]);
    }
    setImageUrlInput('');
    setError(null);
  }

  function handleRemoveImageUrl(target: string) {
    setImageUrls((prev) => prev.filter((u) => u !== target));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
                <option value="ACTIVE">ACTIVE (Đang mở)</option>
                <option value="HIDDEN">HIDDEN (Tạm ẩn)</option>
                <option value="RESERVED">RESERVED (Đang giữ)</option>
                <option value="SOLD">SOLD (Đã bán)</option>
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

          <div className="space-y-3 border border-brand-border/80 bg-canvas p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="edit-image-url-input"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
              >
                <ImagePlus
                  className="h-3.5 w-3.5 text-brand"
                  aria-hidden="true"
                />
                Ảnh sản phẩm (URL Link — tối đa 5 ảnh)
              </label>
              <span className="font-mono text-[11px] text-brand-muted">
                {imageUrls.length}/5 ảnh
              </span>
            </div>
            <p className="text-[11px] text-ink-secondary">
              Hỗ trợ dán URL ảnh trực tiếp; sẽ nâng cấp lên AWS S3 Upload ở giai
              đoạn mở rộng.
            </p>
            <div className="flex gap-2">
              <Input
                id="edit-image-url-input"
                type="text"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="https://images.unsplash.com/... hoặc /images/listings/lst-01.jpg"
                className="flex-1 font-mono text-xs"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleAddImageUrl}
                disabled={imageUrls.length >= 5}
              >
                Thêm ảnh
              </Button>
            </div>
            {imageUrls.length > 0 && (
              <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-5">
                {imageUrls.map((url, idx) => (
                  <div
                    key={url}
                    className="rounded-xl border border-brand-border bg-surface p-1.5"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-surface-subtle">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`Ảnh ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveImageUrl(url)}
                      className="mt-1 inline-flex w-full items-center justify-center gap-1 py-0.5 text-[11px] text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Xóa
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && <p className="text-xs font-medium text-danger">{error}</p>}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              type="submit"
              variant="nocturne"
              size="lg"
              disabled={loading}
            >
              {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
            <Link
              href={`/listings/${listing.slug}`}
              className="inline-flex items-center gap-1.5 border border-brand-border px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:text-foreground"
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
