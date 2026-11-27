import type { VerifiedAuthClaims } from '../types.ts';
import { normalizeTenantSlug } from '../types.ts';

const GOOGLE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

interface CachedJwks {
  keys: JsonWebKey[];
  expiresAt: number;
}

let cachedJwks: CachedJwks | null = null;
let customJwksProvider: (() => Promise<JsonWebKey[]>) | null = null;

export function setCustomJwksProvider(provider: (() => Promise<JsonWebKey[]>) | null): void {
  customJwksProvider = provider;
}

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJwtSegment<T>(segment: string): T {
  const bytes = base64UrlToUint8Array(segment);
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

async function getGooglePublicJwks(): Promise<JsonWebKey[]> {
  if (customJwksProvider) {
    return await customJwksProvider();
  }
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAt > now) {
    return cachedJwks.keys;
  }
  const res = await fetch(GOOGLE_JWK_URL);
  if (!res.ok) {
    throw new Error(`No fue posible obtener las llaves públicas JWK de Firebase Auth (${res.status})`);
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3_600_000;
  const body = (await res.json()) as { keys?: JsonWebKey[] };
  const keys = Array.isArray(body.keys) ? body.keys : [];
  cachedJwks = { keys, expiresAt: now + ttlMs };
  return keys;
}

export function extractClaimsFromJwtPayload(payload: Record<string, unknown>): VerifiedAuthClaims | null {
  const sub = String(payload.sub || payload.user_id || '');
  const exp = Number(payload.exp || 0);
  const nowSec = Math.floor(Date.now() / 1000);

  if (!sub || exp <= nowSec) return null;

  const isSuperAdmin =
    (payload.superadmin === true ||
      payload.isSuperAdmin === true ||
      payload.role === 'superadmin') &&
    payload.active !== false;
  const rawClaimInst = String(payload.institutionId || payload.tenantId || payload.clinicId || '').trim();

  return {
    uid: sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    isSuperAdmin,
    institutionId: rawClaimInst ? normalizeTenantSlug(rawClaimInst) : undefined,
  };
}

export function extractBearerOrQueryToken(req: Request): string {
  const authHeader = req.headers.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const url = new URL(req.url);
  return (url.searchParams.get('token') || '').trim();
}

export async function verifyFirebaseIdToken(
  token: string,
  allowedProjectIdsCsv: string,
): Promise<VerifiedAuthClaims | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = decodeJwtSegment<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeJwtSegment<Record<string, unknown>>(parts[1]);

    if (header.alg !== 'RS256' || !header.kid) return null;

    const allowedProjects = allowedProjectIdsCsv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const aud = String(payload.aud || '');
    const iss = String(payload.iss || '');

    if (!allowedProjects.includes(aud)) return null;
    if (iss !== `https://securetoken.google.com/${aud}`) return null;

    const claims = extractClaimsFromJwtPayload(payload);
    if (!claims) return null;

    const jwks = await getGooglePublicJwks();
    const matchingJwk = jwks.find((k) => (k as JsonWebKey & { kid?: string }).kid === header.kid);
    if (!matchingJwk) return null;

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      matchingJwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );

    const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlToUint8Array(parts[2]);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signature as BufferSource,
      signedData as BufferSource,
    );
    if (!valid) return null;

    return claims;
  } catch {
    return null;
  }
}
