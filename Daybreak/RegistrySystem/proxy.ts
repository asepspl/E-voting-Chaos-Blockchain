import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  // Generate a cryptographically secure random nonce using standard Web Crypto APIs
  const randomBytes = new Uint8Array(16);
  crypto.getRandomValues(randomBytes);
  let binary = '';
  for (let i = 0; i < randomBytes.byteLength; i++) {
    binary += String.fromCharCode(randomBytes[i]);
  }
  const nonce = btoa(binary);

  const isActuallyHttps =
    request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';

  const cspHeader = [
    "default-src 'self'",

    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://fonts.googleapis.com https://*.thirdweb.com https://thirdweb.com https://*.walletconnect.com https://walletconnect.com",

    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
    "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net",

    "img-src 'self' data: blob: https://ipfs.io https://cloudflare-ipfs.com https://dweb.link https://*.pinata.cloud https://gateway.pinata.cloud https://*.thirdweb.com https://*.walletconnect.com https://placehold.co",

    [
      "connect-src 'self'",
      "https://*.monad.xyz",
      "https://testnet-rpc.monad.xyz",
      "https://www.emsifa.com",
      "https://*.thirdweb.com",
      "https://thirdweb.com",
      "https://c.thirdweb.com",
      "https://api.thirdweb.com",
      "https://embedded-wallet.thirdweb.com",
      "https://bundler.thirdweb.com",
      "https://social.thirdweb.com",
      "https://inapp-wallet.thirdweb.com",
      "https://*.walletconnect.com",
      "wss://*.walletconnect.com",
      "wss://*.thirdweb.com",
      "http://localhost:8545",
      "http://127.0.0.1:8545",
      "ws://localhost:8545",
      "ws://127.0.0.1:8545",
    ].join(' '),

    [
      "frame-src 'self'",
      "https://*.thirdweb.com",
      "https://thirdweb.com",
      "https://*.walletconnect.com",
      "https://walletconnect.com",
      "https://*.walletconnect.org",
      "https://walletconnect.org",
    ].join(' '),

    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(isActuallyHttps ? ["upgrade-insecure-requests"] : []),
  ].join('; ');

  const response = NextResponse.next();
  response.headers.set('x-nonce', nonce);
  response.headers.set('Content-Security-Policy', cspHeader);
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Strict-Transport-Security',
    isActuallyHttps && process.env.NODE_ENV === 'production'
      ? 'max-age=31536000; includeSubDomains; preload'
      : 'max-age=0'
  );
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=()'
  );
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
