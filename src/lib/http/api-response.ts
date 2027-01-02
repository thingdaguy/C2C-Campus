import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code = 'APP_ERROR',
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function fail(status: number, message: string, code = 'BAD_REQUEST') {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    return fail(
      400,
      err.issues[0]?.message ?? 'Dữ liệu không hợp lệ.',
      'VALIDATION_ERROR',
    );
  }
  if (err instanceof AppError) {
    return fail(err.statusCode, err.message, err.code);
  }

  // Log full technical/Prisma stack only on the server console
  console.error('[API Error]', err);

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return fail(409, 'Dữ liệu bị trùng lặp, vui lòng kiểm tra lại.', 'CONFLICT');
    }
    if (err.code === 'P2025') {
      return fail(404, 'Dữ liệu không tồn tại hoặc đã bị xóa.', 'NOT_FOUND');
    }
    if (err.code === 'P2003') {
      return fail(400, 'Dữ liệu tham chiếu không hợp lệ.', 'INVALID_REFERENCE');
    }
  }

  return fail(
    500,
    'Có lỗi hệ thống xảy ra, vui lòng thử lại sau.',
    'INTERNAL_ERROR',
  );
}
