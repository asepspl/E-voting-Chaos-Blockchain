import { NextRequest } from 'next/server';
import { proxyToBooth } from '@/utils/boothProxy';

/**
 * Proxy GET /api/admin/relayer-status to CredentialSystem.
 * Returns the active relayer wallet address and its live balance from Monad testnet.
 */
export async function GET(request: NextRequest) {
  return proxyToBooth('/api/admin/relayer-status', request);
}
