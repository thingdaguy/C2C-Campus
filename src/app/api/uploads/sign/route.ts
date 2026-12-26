import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { AppError, handleApiError, ok } from '@/lib/http/api-response';
import { cloudinaryStorage } from '@/lib/storage/media-storage';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_FILE_SIZE_BYTES,
} from '@/lib/storage/upload-constants';

const signUploadSchema = z.object({
  fileType: z.enum(ALLOWED_IMAGE_MIME_TYPES, {
    message: 'Chỉ hỗ trợ ảnh JPG, PNG, WebP hoặc GIF.',
  }),
  fileSize: z
    .number()
    .int()
    .positive('Kích thước tệp ảnh không hợp lệ.')
    .max(
      MAX_IMAGE_FILE_SIZE_BYTES,
      'Dung lượng mỗi ảnh tối đa là 5 MB.',
    ),
});

export async function POST(request: NextRequest) {
  try {
    await requireAuth();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'Dữ liệu gửi lên không hợp lệ.', 'INVALID_JSON');
    }

    signUploadSchema.parse(body);

    if (!cloudinaryStorage.isConfigured()) {
      throw new AppError(
        503,
        'Hệ thống lưu trữ ảnh chưa sẵn sàng.',
        'STORAGE_NOT_CONFIGURED',
      );
    }

    const signedPayload = cloudinaryStorage.signUpload({
      folder: 'campus-c2c/listings',
    });

    return ok(signedPayload);
  } catch (error) {
    return handleApiError(error);
  }
}
