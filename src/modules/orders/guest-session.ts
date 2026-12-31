import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { Prisma } from '@prisma/client';
import { shouldUseSecureCookie } from '@/lib/auth/session';

export const GUEST_SESSION_COOKIE_NAME = 'campus_guest_id';

export async function getGuestSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(GUEST_SESSION_COOKIE_NAME)?.value?.trim();
  return value && value.length >= 16 ? value : null;
}

export async function getOrCreateGuestSessionId(): Promise<string> {
  const existing = await getGuestSessionId();
  if (existing) return existing;

  const created = crypto.randomUUID();
  const cookieStore = await cookies();
  cookieStore.set(GUEST_SESSION_COOKIE_NAME, created, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
    secure: await shouldUseSecureCookie(),
  });
  return created;
}

export async function clearGuestSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(GUEST_SESSION_COOKIE_NAME);
}

/**
 * Merges guest orders created on this browser into the authenticated student user.
 * Skips any order where the authenticated user is the seller to block self-purchase.
 */
export async function mergeGuestOrdersToUser(
  tx: Prisma.TransactionClient,
  guestSessionId: string,
  userId: string,
): Promise<number> {
  const result = await tx.order.updateMany({
    where: {
      guestSessionId,
      buyerId: null,
      sellerId: { not: userId },
    },
    data: {
      buyerId: userId,
      guestSessionId: null,
    },
  });
  return result.count;
}
