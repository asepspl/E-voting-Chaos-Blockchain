import { NextRequest } from 'next/server';
import { proxyToBooth } from '@/utils/boothProxy';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  return proxyToBooth('/api/admin/import-voters-batch', request);
}
