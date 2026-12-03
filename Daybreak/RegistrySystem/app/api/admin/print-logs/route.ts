import { NextRequest } from 'next/server';
import { proxyToBooth } from '@/utils/boothProxy';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return proxyToBooth('/api/admin/print-logs', request);
}

export async function POST(request: NextRequest) {
  return proxyToBooth('/api/admin/print-logs', request);
}

export async function DELETE(request: NextRequest) {
  return proxyToBooth('/api/admin/print-logs', request);
}
