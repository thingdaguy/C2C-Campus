'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function getStoredUtm() {
  if (typeof window === 'undefined') {
    return { utmSource: 'direct', utmCampaign: 'organic', sessionId: 'ssr' };
  }
  const utmSource = sessionStorage.getItem('campus_utm_source') || 'direct';
  const utmCampaign =
    sessionStorage.getItem('campus_utm_campaign') || 'organic';
  let sessionId = sessionStorage.getItem('campus_session_id');
  if (!sessionId) {
    sessionId = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    sessionStorage.setItem('campus_session_id', sessionId);
  }
  return { utmSource, utmCampaign, sessionId };
}

export async function trackBehaviorEvent(
  eventType:
    | 'page_view'
    | 'product_view'
    | 'add_to_cart'
    | 'begin_checkout'
    | 'purchase',
  courseCode = 'GENERAL',
) {
  try {
    const { utmSource, utmCampaign, sessionId } = getStoredUtm();
    const deviceType =
      typeof window !== 'undefined' && window.innerWidth < 768
        ? 'mobile'
        : 'desktop';
    await fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType,
        courseCode,
        utmSource,
        utmCampaign,
        deviceType,
        sessionId,
      }),
    });
  } catch {
    // Non-blocking analytics
  }
}

export function UtmTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const src = searchParams.get('utm_source');
    const camp = searchParams.get('utm_campaign');
    if (src) sessionStorage.setItem('campus_utm_source', src);
    if (camp) sessionStorage.setItem('campus_utm_campaign', camp);

    const courseMatch = /^\/courses\/([^/]+)/.exec(pathname);
    const courseCode = courseMatch
      ? decodeURIComponent(courseMatch[1])
      : 'GENERAL';
    void trackBehaviorEvent('page_view', courseCode);
  }, [pathname, searchParams]);

  return null;
}
