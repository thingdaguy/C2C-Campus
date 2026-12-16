/**
 * MediaStorageAdapter — lớp trừu tượng quản lý ảnh/tài liệu đính kèm cho tin đăng.
 *
 * Hiện tại sử dụng `UrlLinkStorageAdapter` để người bán dán trực tiếp URL ảnh
 * (hoặc chọn link ảnh nội bộ `/images/listings/...`).
 *
 * TODO(AWS-S3): Khi chuyển sang upload file trực tiếp lên AWS S3:
 * 1. Cài đặt `@aws-sdk/client-s3` và `@aws-sdk/s3-request-presigner`.
 * 2. Tạo route `POST /api/uploads/presign` gọi `S3PresignedStorageAdapter.createPresignedPutUrl()`.
 * 3. Trên client (`/listings/new` và `/listings/[slug]/edit`), upload file qua PUT lên presigned URL
 *    rồi truyền public CDN/S3 URL trả về vào mảng `images[]` như hiện tại — không cần đổi schema DB.
 */

export interface MediaStorageAdapter {
  readonly mode: 'URL_LINK' | 'AWS_S3';
  validateUrl(rawUrl: string): boolean;
  normalizeAssetUrls(urls: string[], maxItems?: number): string[];
  getUploadStrategyNote(): string;
}

export class UrlLinkStorageAdapter implements MediaStorageAdapter {
  readonly mode = 'URL_LINK' as const;

  validateUrl(rawUrl: string): boolean {
    const trimmed = rawUrl.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('/')) return true;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  normalizeAssetUrls(urls: string[], maxItems = 5): string[] {
    const unique = new Set<string>();
    for (const raw of urls) {
      const trimmed = raw.trim();
      if (!this.validateUrl(trimmed)) continue;
      unique.add(trimmed);
      if (unique.size >= maxItems) break;
    }
    return Array.from(unique);
  }

  getUploadStrategyNote(): string {
    return 'Hỗ trợ dán URL ảnh trực tiếp (tối đa 5 ảnh); sẽ nâng cấp lên AWS S3 Upload ở giai đoạn mở rộng.';
  }
}

/**
 * TODO(AWS-S3): Stub cấu hình cho AWS S3 Presigned Upload trong giai đoạn mở rộng.
 * Yêu cầu biến môi trường: AWS_REGION, AWS_S3_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY.
 */
export class S3PresignedStorageAdapter extends UrlLinkStorageAdapter {
  getS3EnvChecklist(): string[] {
    return [
      'AWS_REGION',
      'AWS_S3_BUCKET',
      'AWS_ACCESS_KEY_ID',
      'AWS_SECRET_ACCESS_KEY',
    ];
  }
}

export const mediaStorage: MediaStorageAdapter = new UrlLinkStorageAdapter();
