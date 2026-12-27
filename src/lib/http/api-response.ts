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
  if (err instanceof ZodError)
    return fail(
      400,
      err.issues[0]?.message ?? 'Dữ liệu không hợp lệ.',
      'VALIDATION_ERROR',
    );
  if (err instanceof AppError) {
    return fail(err.statusCode, err.message, err.code);
  }
  const message = err instanceof Error ? err.message : 'Internal server error';
  return fail(500, message, 'INTERNAL_ERROR');
}
