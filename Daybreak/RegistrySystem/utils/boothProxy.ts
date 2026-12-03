import { NextResponse } from 'next/server';

export async function proxyToBooth(path: string, request: Request) {
  // Disable certificate validation globally for local dev self-signed HTTPS certificates
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

  const method = request.method;
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (key !== 'host' && key !== 'origin') {
      headers.set(key, value);
    }
  });

  let body: any = undefined;
  if (method !== 'GET' && method !== 'HEAD') {
    try {
      body = await request.text();
    } catch {}
  }

  // Forward query parameters from incoming request
  let pathWithSearch = path;
  try {
    const urlObj = new URL(request.url);
    if (urlObj.search) {
      pathWithSearch = `${path}${urlObj.search}`;
    }
  } catch {}

  // Try localhost and 127.0.0.1 with both HTTPS and HTTP
  const urls = [
    `https://127.0.0.1:3001${pathWithSearch}`,
    `http://127.0.0.1:3001${pathWithSearch}`,
    `https://localhost:3001${pathWithSearch}`,
    `http://localhost:3001${pathWithSearch}`
  ];

  const errors: string[] = [];
  for (const url of urls) {
    try {
      const response = await fetch(url, {
        method,
        headers,
        body,
      });

      const resText = await response.text();
      let resJson;
      try {
        resJson = JSON.parse(resText);
      } catch {
        resJson = null;
      }

      if (resJson) {
        return NextResponse.json(resJson, { status: response.status });
      } else {
        return new NextResponse(resText, { status: response.status });
      }
    } catch (err: any) {
      errors.push(`${url} (${err.message})`);
    }
  }

  // Only log to terminal if ALL fallbacks failed (meaning the booth is truly offline)
  console.error(`[Proxy Error] Failed to connect to CredentialSystem on all fallback routes:\n  ${errors.join('\n  ')}`);

  return NextResponse.json(
    { success: false, message: 'Gagal terhubung dengan server bilik suara (CredentialSystem).' },
    { status: 502 }
  );
}
