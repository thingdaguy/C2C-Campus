import { createHash } from 'node:crypto';
import { MAX_LISTING_IMAGES } from './upload-constants';

/**
 * MediaStorageAdapter — lớp trừu tượng quản lý ảnh/tài liệu đính kèm cho tin đăng.
 * Hiện hỗ trợ `UrlLinkStorageAdapter` (dán URL trực tiếp) và
 * `CloudinarySignedStorageAdapter` (upload tệp ảnh có chữ ký SHA-1 lên Cloudinary CDN).
 */

export interface MediaStorageAdapter {
  readonly mode: 'URL_LINK' | 'AWS_S3' | 'CLOUDINARY';
  validateUrl(rawUrl: string): boolean;
  normalizeAssetUrls(urls: string[], maxItems?: number): string[];
  getUploadStrategyNote(): string;
}

export class UrlLinkStorageAdapter implements MediaStorageAdapter {
  readonly mode: MediaStorageAdapter['mode'] = 'URL_LINK';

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

  normalizeAssetUrls(urls: string[], maxItems = MAX_LISTING_IMAGES): string[] {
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

export interface CloudinarySignedUploadPayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  uploadUrl: string;
}

export interface CloudinarySignedDestroyPayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  publicId: string;
  signature: string;
  destroyUrl: string;
}

interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/**
 * CloudinarySignedStorageAdapter — ký tham số upload/destroy phía server bằng SHA-1
 * để client tải ảnh trực tiếp lên Cloudinary CDN và nhận về URL public (`secure_url`).
 */
export class CloudinarySignedStorageAdapter extends UrlLinkStorageAdapter {
  override readonly mode: MediaStorageAdapter['mode'] = 'CLOUDINARY';

  private readCredentials(): CloudinaryCredentials | null {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
    if (!cloudName || !apiKey || !apiSecret) {
      return null;
    }
    return { cloudName, apiKey, apiSecret };
  }

  isConfigured(): boolean {
    return this.readCredentials() !== null;
  }

  private signParams(
    params: Record<string, string | number>,
    apiSecret: string,
  ): string {
    const serialized = Object.keys(params)
      .filter((key) => params[key] !== '' && params[key] !== undefined)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join('&');
    return createHash('sha1').update(`${serialized}${apiSecret}`).digest('hex');
  }

  signUpload(options?: {
    folder?: string;
    timestamp?: number;
  }): CloudinarySignedUploadPayload {
    const creds = this.readCredentials();
    if (!creds) {
      throw new Error('Dịch vụ lưu trữ ảnh Cloudinary chưa được cấu hình.');
    }
    const folder = options?.folder?.trim() || 'campus-c2c/listings';
    const timestamp = options?.timestamp ?? Math.floor(Date.now() / 1000);
    const signature = this.signParams({ folder, timestamp }, creds.apiSecret);

    return {
      cloudName: creds.cloudName,
      apiKey: creds.apiKey,
      timestamp,
      folder,
      signature,
      uploadUrl: `https://api.cloudinary.com/v1_1/${creds.cloudName}/image/upload`,
    };
  }

  signDestroy(
    publicId: string,
    timestamp?: number,
  ): CloudinarySignedDestroyPayload {
    const creds = this.readCredentials();
    if (!creds) {
      throw new Error('Dịch vụ lưu trữ ảnh Cloudinary chưa được cấu hình.');
    }
    const ts = timestamp ?? Math.floor(Date.now() / 1000);
    const signature = this.signParams(
      { public_id: publicId, timestamp: ts },
      creds.apiSecret,
    );

    return {
      cloudName: creds.cloudName,
      apiKey: creds.apiKey,
      timestamp: ts,
      publicId,
      signature,
      destroyUrl: `https://api.cloudinary.com/v1_1/${creds.cloudName}/image/destroy`,
    };
  }

  override getUploadStrategyNote(): string {
    return 'Hỗ trợ tải tệp ảnh trực tiếp lên Cloudinary CDN hoặc dán URL ảnh (tối đa 5 ảnh).';
  }
}

export const mediaStorage: MediaStorageAdapter = new UrlLinkStorageAdapter();
export const cloudinaryStorage = new CloudinarySignedStorageAdapter();
