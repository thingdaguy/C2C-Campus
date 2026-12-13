import { ok } from '@/lib/http/api-response';

export async function GET() {
  return ok({
    service: 'campus-c2c',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
}
