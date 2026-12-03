import { NextRequest } from 'next/server';
import { proxyToBooth } from '@/utils/boothProxy';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return proxyToBooth('/api/admin/vote-queue-status', request);
}
