import { readSetupStatus } from '@/features/auth/server/setup-status';

export function GET() {
  return Response.json(readSetupStatus(), { headers: { 'Cache-Control': 'no-store' } });
}
