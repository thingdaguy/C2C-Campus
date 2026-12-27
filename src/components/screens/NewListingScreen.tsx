'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { ListingImagesInput } from '@/components/listings/ListingImagesInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';

interface NewListingScreenProps {
  points: Array<{ id: string; buildingName: string; campusZone: string }>;
  courses: Array<{ courseCode: string; courseName: string; faculty: string }>;
}

export default function NewListingPage({
  points,
  courses,
}: NewListingScreenProps) {
  const [selectedPoints, setSelectedPoints] = useState<string[]>(
    points[0] ? [points[0].id] : [],
  );
  const router = useRouter();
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
  const [condition, setCondition] = useState<
    'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR'
  >('GOOD');
  const [campusZone, setCampusZone] = useState<
    'MAIN_CAMPUS' | 'DORM_A' | 'DORM_B' | 'LIBRARY' | 'LAB_AREA'
  >('LIBRARY');
  const [price, setPrice] = useState(65000);
  const [pointValue, setPointValue] = useState(65);
  const [description, setDescription] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
          price: listingType === 'FREE_SHARE' ? 0 : Number(price),
          pointValue: Number(pointValue),
          description,
          meetingPointIds: selectedPoints,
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

  return (
    <div className="flex flex-1 flex-col bg-canvas">
      <Navbar activeRoute="new" />
      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-5 py-10 sm:px-8"
      >
        <div className="border-b border-brand-border/80 pb-5">
          <h1 className="mt-1 font-sans text-3xl font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
            Đăng tin mới
          </h1>
        </div>

        <Card>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <h2 className="text-lg font-semibold">Thông tin món đồ</h2>
              <div>
                <label className="block text-xs font-semibold text-foreground">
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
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
                  <label className="block text-xs font-semibold text-foreground">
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
                  <label className="block text-xs font-semibold text-foreground">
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Giá (VND)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="mt-1.5 font-sans"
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
                    className="mt-1.5 font-sans"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">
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
              <div>
                <label className="block text-xs font-semibold text-foreground">
                  Khu vực ưu tiên
                </label>
                <Select
                  value={campusZone}
                  onChange={(e) =>
                    setCampusZone(
                      e.target.value as
                        | 'MAIN_CAMPUS'
                        | 'DORM_A'
                        | 'DORM_B'
                        | 'LIBRARY'
                        | 'LAB_AREA',
                    )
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
              <div>
                <label className="block text-xs font-semibold text-foreground">
                  Mô tả chi tiết
                </label>
                <Textarea
                  required
                  minLength={10}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1.5"
                />
              </div>
              <fieldset className="space-y-3 border-t border-brand-border pt-5">
                <legend className="text-sm font-semibold">
                  Điểm hẹn giao nhận
                </legend>
                {points.map((p) => (
                  <label
                    key={p.id}
                    className="flex min-h-11 items-center gap-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPoints.includes(p.id)}
                      onChange={(e) =>
                        setSelectedPoints((prev) =>
                          e.target.checked
                            ? [...prev, p.id]
                            : prev.filter((id) => id !== p.id),
                        )
                      }
                    />
                    {p.buildingName}
                  </label>
                ))}
                {!selectedPoints.length && (
                  <p className="text-xs text-danger">
                    Chọn ít nhất một điểm hẹn.
                  </p>
                )}
              </fieldset>

              <ListingImagesInput
                id="image-url-input"
                imageUrls={imageUrls}
                onChange={setImageUrls}
                onError={setError}
              />

              {error && (
                <p className="text-xs font-medium text-danger">{error}</p>
              )}
              <Button
                type="submit"
                variant="nocturne"
                size="lg"
                disabled={loading || !selectedPoints.length}
              >
                {loading ? 'Đang đăng…' : 'Đăng tin ngay'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
