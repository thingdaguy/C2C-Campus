'use client';

import { useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ListingImagesInputProps {
  id?: string;
  imageUrls: string[];
  onChange: (urls: string[]) => void;
  onError?: (msg: string | null) => void;
  helperText?: string;
}

export function ListingImagesInput({
  id = 'listing-image-url-input',
  imageUrls,
  onChange,
  onError,
  helperText = 'Dán liên kết ảnh rõ nét, chụp đầy đủ tình trạng sản phẩm. Ảnh đầu tiên sẽ làm ảnh bìa.',
}: ListingImagesInputProps) {
  const [input, setInput] = useState('');

  function handleAdd() {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (
      !trimmed.startsWith('/') &&
      !trimmed.startsWith('https://') &&
      !trimmed.startsWith('http://')
    ) {
      onError?.('Link ảnh phải bắt đầu bằng https://, http:// hoặc /');
      return;
    }
    if (imageUrls.length >= 5) {
      onError?.('Tối đa 5 ảnh cho mỗi tin đăng.');
      return;
    }
    if (!imageUrls.includes(trimmed)) {
      onChange([...imageUrls, trimmed]);
    }
    setInput('');
    onError?.(null);
  }

  function handleRemove(target: string) {
    onChange(imageUrls.filter((u) => u !== target));
  }

  return (
    <div className="space-y-3 rounded-2xl border border-brand-border/80 bg-canvas p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
        >
          <ImagePlus className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          Ảnh sản phẩm (Liên kết URL — tối đa 5 ảnh)
        </label>
        <span className="font-mono text-[11px] text-brand-muted">
          {imageUrls.length}/5 ảnh
        </span>
      </div>
      <p className="text-[11px] text-ink-secondary">{helperText}</p>
      <div className="flex gap-2">
        <Input
          id={id}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="https://images.unsplash.com/... hoặc /images/listings/lst-01.jpg"
          className="flex-1 font-mono text-xs"
        />
        <Button
          type="button"
          variant="outline"
          onClick={handleAdd}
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
              className="group relative rounded-xl border border-brand-border bg-surface p-1.5"
            >
              <div className="aspect-[4/3] overflow-hidden rounded-lg bg-surface-subtle">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Xem trước ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </div>
              <button
                type="button"
                onClick={() => handleRemove(url)}
                aria-label={`Xóa ảnh ${idx + 1}`}
                className="mt-1 inline-flex w-full items-center justify-center gap-1 rounded-md py-0.5 text-[11px] text-danger hover:bg-danger/10"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Xóa
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
