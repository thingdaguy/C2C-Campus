'use client';

import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  ALLOWED_IMAGE_ACCEPT,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_FILE_SIZE_BYTES,
  MAX_LISTING_IMAGES,
} from '@/lib/storage/upload-constants';

export interface ListingImagesInputProps {
  id?: string;
  imageUrls: string[];
  onChange: (urls: string[]) => void;
  onError?: (msg: string | null) => void;
  helperText?: string;
}

interface SignUploadResponse {
  ok: boolean;
  data?: {
    cloudName: string;
    apiKey: string;
    timestamp: number;
    folder: string;
    signature: string;
    uploadUrl: string;
  };
  error?: {
    message?: string;
  };
}

function isValidImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ListingImagesInput({
  id,
  imageUrls,
  onChange,
  onError,
  helperText,
}: ListingImagesInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draftUrl, setDraftUrl] = useState('');
  const [uploadingCount, setUploadingCount] = useState(0);

  const isUploading = uploadingCount > 0;
  const isFull = imageUrls.length >= MAX_LISTING_IMAGES;

  const handleAddUrl = () => {
    const trimmed = draftUrl.trim();
    if (!trimmed) return;
    if (isFull) {
      onError?.(`Mỗi tin đăng chỉ hỗ trợ tối đa ${MAX_LISTING_IMAGES} ảnh.`);
      return;
    }
    if (!isValidImageUrl(trimmed)) {
      onError?.('Đường dẫn ảnh cần bắt đầu bằng http://, https:// hoặc /.');
      return;
    }
    if (imageUrls.includes(trimmed)) {
      onError?.('Ảnh này đã có trong danh sách.');
      return;
    }
    onError?.(null);
    onChange([...imageUrls, trimmed]);
    setDraftUrl('');
  };

  const handleUrlKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddUrl();
    }
  };

  const handleRemove = (index: number) => {
    onError?.(null);
    onChange(imageUrls.filter((_, idx) => idx !== index));
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = MAX_LISTING_IMAGES - imageUrls.length;
    if (remainingSlots <= 0) {
      onError?.(`Mỗi tin đăng chỉ hỗ trợ tối đa ${MAX_LISTING_IMAGES} ảnh.`);
      event.target.value = '';
      return;
    }

    const selectedFiles = Array.from(fileList).slice(0, remainingSlots);
    const ignoredByLimit = fileList.length > remainingSlots;

    for (const file of selectedFiles) {
      if (
        !ALLOWED_IMAGE_MIME_TYPES.includes(
          file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
        )
      ) {
        onError?.(
          `Tệp "${file.name}" không đúng định dạng (chỉ nhận JPG, PNG, WebP hoặc GIF).`,
        );
        event.target.value = '';
        return;
      }
      if (file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
        onError?.(`Ảnh "${file.name}" vượt quá giới hạn 5 MB mỗi ảnh.`);
        event.target.value = '';
        return;
      }
    }

    onError?.(null);
    setUploadingCount(selectedFiles.length);

    try {
      const uploadedUrls: string[] = [];

      for (const file of selectedFiles) {
        const signRes = await fetch('/api/uploads/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileType: file.type,
            fileSize: file.size,
          }),
        });

        const signJson = (await signRes.json()) as SignUploadResponse;
        if (!signRes.ok || !signJson.ok || !signJson.data) {
          throw new Error(
            signJson.error?.message || 'Không thể khởi tạo phiên tải ảnh.',
          );
        }

        const { apiKey, timestamp, folder, signature, uploadUrl } = signJson.data;
        const formData = new FormData();
        formData.append('file', file);
        formData.append('api_key', apiKey);
        formData.append('timestamp', String(timestamp));
        formData.append('folder', folder);
        formData.append('signature', signature);

        const uploadRes = await fetch(uploadUrl, {
          method: 'POST',
          body: formData,
        });

        const uploadJson = (await uploadRes.json()) as {
          secure_url?: string;
          error?: { message?: string };
        };

        if (!uploadRes.ok || !uploadJson.secure_url) {
          throw new Error(
            uploadJson.error?.message ||
              `Tải ảnh "${file.name}" lên thất bại, vui lòng thử lại.`,
          );
        }

        uploadedUrls.push(uploadJson.secure_url);
        setUploadingCount((prev) => Math.max(0, prev - 1));
      }

      const nextUrls = Array.from(new Set([...imageUrls, ...uploadedUrls])).slice(
        0,
        MAX_LISTING_IMAGES,
      );
      onChange(nextUrls);

      if (ignoredByLimit) {
        onError?.(
          `Đã tải ${uploadedUrls.length} ảnh. Mỗi tin đăng chỉ nhận tối đa ${MAX_LISTING_IMAGES} ảnh.`,
        );
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Không thể tải ảnh lên, vui lòng thử lại.';
      onError?.(message);
    } finally {
      setUploadingCount(0);
      event.target.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        id={id ? `${id}-file` : undefined}
        type="file"
        accept={ALLOWED_IMAGE_ACCEPT}
        multiple
        className="hidden"
        onChange={handleFileChange}
        disabled={isUploading || isFull}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <ImagePlus className="h-4 w-4 text-slate-500" />
          <span>
            Đã chọn{' '}
            <strong className="font-semibold text-slate-900">
              {imageUrls.length}/{MAX_LISTING_IMAGES}
            </strong>{' '}
            ảnh
          </span>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={isUploading || isFull}
          onClick={() => fileInputRef.current?.click()}
          className="gap-1.5"
        >
          {isUploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Đang tải ({uploadingCount})...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              Chọn ảnh từ máy
            </>
          )}
        </Button>
      </div>

      <div className="flex gap-2">
        <Input
          id={id}
          type="url"
          value={draftUrl}
          onChange={(e) => setDraftUrl(e.target.value)}
          onKeyDown={handleUrlKeyDown}
          placeholder="Hoặc dán đường dẫn ảnh (https://...)"
          disabled={isUploading || isFull}
        />
        <Button
          type="button"
          variant="outline"
          onClick={handleAddUrl}
          disabled={isUploading || isFull || !draftUrl.trim()}
        >
          Thêm ảnh
        </Button>
      </div>

      {imageUrls.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {imageUrls.map((url, index) => (
            <div
              key={`${url}-${index}`}
              className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`Ảnh sản phẩm ${index + 1}`}
                className="h-full w-full object-cover"
              />
              {index === 0 ? (
                <span className="absolute left-1.5 top-1.5 rounded bg-slate-900/75 px-1.5 py-0.5 text-[11px] font-medium text-white">
                  Ảnh bìa
                </span>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="danger"
                aria-label={`Xóa ảnh ${index + 1}`}
                onClick={() => handleRemove(index)}
                className="absolute right-1.5 top-1.5 h-7 w-7 p-0 opacity-90 shadow-sm transition-opacity group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}

      <p className="text-xs text-slate-500">
        {helperText ||
          `Hỗ trợ JPG, PNG, WebP, GIF tối đa 5 MB/ảnh hoặc dán đường dẫn ảnh (tối đa ${MAX_LISTING_IMAGES} ảnh).`}
      </p>
    </div>
  );
}
