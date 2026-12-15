'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, Trash2 } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';

export default function NewListingPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [courseCode, setCourseCode] = useState('ECOM430984');
  const [category, setCategory] = useState<'TEXTBOOK' | 'STUDY_DEVICE' | 'LAB_KIT'>('TEXTBOOK');
  const [listingType, setListingType] = useState<'SELL' | 'SWAP' | 'FREE_SHARE'>('SELL');
  const [condition, setCondition] = useState<'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR'>('GOOD');
  const [campusZone, setCampusZone] = useState<'MAIN_CAMPUS' | 'DORM_A' | 'DORM_B' | 'LIBRARY' | 'LAB_AREA'>('LIBRARY');
  const [price, setPrice] = useState(65000);
  const [pointValue, setPointValue] = useState(65);
  const [description, setDescription] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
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
      const res = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          courseCode,
          category,
          listingType,
          condition,
          campusZone,
          price: Number(price),
          pointValue: Number(pointValue),
          description,
          images: imageUrls.length > 0 ? imageUrls : undefined,
          meetingPointIds: ['mp-01'],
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

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="new" />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-5 py-10 sm:px-8">
        <div className="border-b border-brand-border/80 pb-5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">
            Giao dịch C2C HCMUTE
          </p>
          <h1 className="mt-1 font-display text-4xl font-normal tracking-[-0.035em] text-foreground sm:text-5xl">
            Đăng tin <span className="italic text-brand">giáo trình &amp; thiết bị.</span>
          </h1>
        </div>

        <Card>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground">Tiêu đề</label>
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground">Mã học phần</label>
                  <Input
                    type="text"
                    required
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    className="mt-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">Danh mục</label>
                  <Select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as 'TEXTBOOK' | 'STUDY_DEVICE' | 'LAB_KIT')}
                    className="mt-1.5"
                  >
                    <option value="TEXTBOOK">Giáo trình</option>
                    <option value="STUDY_DEVICE">Thiết bị học tập</option>
                    <option value="LAB_KIT">Kit thực hành</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">Hình thức</label>
                  <Select
                    value={listingType}
                    onChange={(e) => setListingType(e.target.value as 'SELL' | 'SWAP' | 'FREE_SHARE')}
                    className="mt-1.5"
                  >
                    <option value="SELL">Bán</option>
                    <option value="SWAP">Đổi chéo</option>
                    <option value="FREE_SHARE">Tặng miễn phí</option>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground">Giá (VND)</label>
                  <Input
                    type="number"
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="mt-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">Điểm tín nhiệm</label>
                  <Input
                    type="number"
                    min={0}
                    value={pointValue}
                    onChange={(e) => setPointValue(Number(e.target.value))}
                    className="mt-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">Tình trạng</label>
                  <Select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR')}
                    className="mt-1.5"
                  >
                    <option value="NEW">Mới 100%</option>
                    <option value="LIKE_NEW">Như mới</option>
                    <option value="GOOD">Tốt</option>
                    <option value="FAIR">Khá</option>
                  </Select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground">Khu vực ưu tiên</label>
                <Select
                  value={campusZone}
                  onChange={(e) => setCampusZone(e.target.value as 'MAIN_CAMPUS' | 'DORM_A' | 'DORM_B' | 'LIBRARY' | 'LAB_AREA')}
                  className="mt-1.5"
                >
                  <option value="LIBRARY">Thư viện</option>
                  <option value="MAIN_CAMPUS">Cơ sở chính</option>
                  <option value="DORM_A">KTX Khu A</option>
                  <option value="DORM_B">KTX Khu B</option>
                  <option value="LAB_AREA">Khu Lab</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground">Mô tả chi tiết</label>
                <Textarea
                  required
                  minLength={10}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1.5"
                />
              </div>
              <div className="space-y-3 border border-brand-border/80 bg-canvas p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="image-url-input" className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <ImagePlus className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    Ảnh sản phẩm (URL Link — tối đa 5 ảnh)
                  </label>
                  <span className="font-mono text-[11px] text-brand-muted">
                    {imageUrls.length}/5 ảnh
                  </span>
                </div>
                <p className="text-[11px] text-ink-secondary">
                  Hỗ trợ dán URL ảnh trực tiếp (https://...); sẽ nâng cấp lên AWS S3 Upload ở giai đoạn mở rộng.
                </p>
                <div className="flex gap-2">
                  <Input
                    id="image-url-input"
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
                      <div key={url} className="group relative border border-foreground/15 bg-surface p-1.5">
                        <div className="aspect-[4/3] overflow-hidden bg-surface-subtle">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt={`Xem trước ${idx + 1}`} className="h-full w-full object-cover" />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveImageUrl(url)}
                          aria-label={`Xóa ảnh ${idx + 1}`}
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
              <Button type="submit" variant="nocturne" size="lg" disabled={loading}>
                {loading ? 'Đang đăng...' : 'Đăng tin ngay'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
