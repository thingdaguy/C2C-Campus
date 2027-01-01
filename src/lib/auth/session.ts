import { SignJWT, jwtVerify } from 'jose';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AppError } from '@/lib/http/api-response';
import { prisma } from '@/lib/prisma';
import type { UserRole } from '@/types/enums';
import { hasPermission, isAdminRole, type Permission } from './rbac';

export const SESSION_COOKIE_NAME = 'campus_session';

export interface SessionPayload {
  userId: string;
  eduEmail: string;
  fullName: string;
  role: UserRole;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable must be configured.');
    }
    return new TextEncoder().encode('campus-c2c-jwt-dev-secret-2026-hcmute');
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionPayload,
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.userId !== 'string' ||
      typeof payload.eduEmail !== 'string' ||
      typeof payload.fullName !== 'string' ||
      typeof payload.role !== 'string'
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      eduEmail: payload.eduEmail,
      fullName: payload.fullName,
      role: payload.role as UserRole,
    };
  } catch {
    return null;
  }
}

export async function shouldUseSecureCookie(): Promise<boolean> {
  try {
    const h = await headers();
    const proto = h
      .get('x-forwarded-proto')
      ?.split(',')[0]
      ?.trim()
      .toLowerCase();
    if (proto) return proto === 'https';
    const origin = h.get('origin') ?? '';
    if (origin.startsWith('https://')) return true;
  } catch {
    // Fallback outside request context
  }
  return process.env.VERCEL === '1';
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
    secure: await shouldUseSecureCookie(),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireAuth(): Promise<SessionPayload> {
  const user = await getSessionUser();
  if (!user) {
    throw new AppError(
      401,
      'Vui lòng đăng nhập bằng tài khoản .edu.vn để tiếp tục.',
      'UNAUTHORIZED',
    );
  }
  return user;
}

export async function requireRole(
  allowedRoles: UserRole[],
  ipAddress = '127.0.0.1',
): Promise<SessionPayload> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.role)) {
    await prisma.securityAuditLog.create({
      data: {
        userId: user.userId,
        action: `UNAUTHORIZED_ROLE_ACCESS:${user.role}`,
        ipAddress,
        riskLevel: 'HIGH',
      },
    });
    throw new AppError(
      403,
      'Bạn không có quyền thực hiện thao tác này.',
      'FORBIDDEN',
    );
  }
  return user;
}

export async function requirePermission(
  permission: Permission,
  ipAddress = '127.0.0.1',
  errorMessage?: string,
): Promise<SessionPayload> {
  const user = await requireAuth();
  if (!hasPermission(user.role, permission)) {
    await prisma.securityAuditLog.create({
      data: {
        userId: user.userId,
        action: `FORBIDDEN_PERMISSION:${permission}:${user.role}`,
        ipAddress,
        riskLevel: permission.startsWith('admin:') ? 'HIGH' : 'LOW',
      },
    });
    throw new AppError(
      403,
      errorMessage ?? 'Bạn không có quyền thực hiện thao tác này.',
      'FORBIDDEN',
    );
  }
  return user;
}

export async function requireAdminPage(): Promise<SessionPayload> {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    redirect('/admin/moderation');
  }
  return user;
}
