/**
 * Daraz Open Platform client (seller's own store only, with their permission).
 *
 * Daraz runs on the same open platform as Lazada. The signing method below
 * follows that platform's published method: HMAC-SHA256 of the API path
 * followed by every parameter as key+value, sorted by key, hex in capitals.
 * Check it against the Daraz Open Platform docs once the developer app is
 * approved; nothing here has been run against the live Daraz API yet.
 */

export interface DarazConfig {
  appKey: string;
  appSecret: string;
  /** REST base, e.g. https://api.daraz.pk/rest for Pakistan. */
  apiBase: string;
  /** OAuth base, e.g. https://api.daraz.pk/oauth for Pakistan. */
  authBase: string;
}

const enc = new TextEncoder();

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** The string that gets signed: path + sorted key/value pairs. */
export function stringToSign(apiPath: string, params: Record<string, string>): string {
  return apiPath + Object.keys(params).sort().map((k) => k + params[k]).join('');
}

export async function signRequest(apiPath: string, params: Record<string, string>, secret: string): Promise<string> {
  return hmacSha256Hex(secret, stringToSign(apiPath, params));
}

export class DarazError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

/** Call one Daraz API. `accessToken` is left out for the token APIs. */
export async function darazCall<T = unknown>(
  cfg: DarazConfig,
  apiPath: string,
  params: Record<string, string | number | undefined>,
  accessToken?: string,
  now = Date.now(),
): Promise<T> {
  const all: Record<string, string> = {
    app_key: cfg.appKey,
    timestamp: String(now),
    sign_method: 'sha256',
  };
  if (accessToken) all.access_token = accessToken;
  for (const [k, v] of Object.entries(params)) if (v !== undefined) all[k] = String(v);
  all.sign = await signRequest(apiPath, all, cfg.appSecret);
  const url = `${cfg.apiBase}${apiPath}?${new URLSearchParams(all)}`;
  const res = await fetch(url, { method: 'GET' });
  const body = (await res.json()) as { code?: string; message?: string } & T;
  if (!res.ok || (body.code !== undefined && body.code !== '0')) {
    throw new DarazError(String(body.code ?? res.status), body.message ?? `Daraz answered ${res.status}`);
  }
  return body;
}

export function authorizeUrl(cfg: DarazConfig, redirectUri: string, state: string): string {
  const q = new URLSearchParams({ response_type: 'code', force_auth: 'true', redirect_uri: redirectUri, client_id: cfg.appKey, state });
  return `${cfg.authBase}/authorize?${q}`;
}

export interface TokenSet {
  access_token: string;
  refresh_token: string;
  /** Seconds the access token lasts. */
  expires_in: number;
  refresh_expires_in: number;
  account?: string;
  country?: string;
}

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms. */
  accessExpires: number;
  refreshExpires: number;
  account: string;
}

export function sessionFromTokens(t: TokenSet, now = Date.now()): StoredSession {
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    accessExpires: now + t.expires_in * 1000,
    refreshExpires: now + t.refresh_expires_in * 1000,
    account: t.account ?? 'Daraz store',
  };
}

export async function createToken(cfg: DarazConfig, code: string): Promise<StoredSession> {
  return sessionFromTokens(await darazCall<TokenSet>(cfg, '/auth/token/create', { code }));
}

/** Refresh when the access token has less than an hour left. */
export async function freshSession(cfg: DarazConfig, s: StoredSession, now = Date.now()): Promise<StoredSession> {
  if (s.accessExpires - now > 3600_000) return s;
  if (s.refreshExpires <= now) throw new DarazError('expired', 'The Daraz connection has expired. Connect the store again.');
  return sessionFromTokens(await darazCall<TokenSet>(cfg, '/auth/token/refresh', { refresh_token: s.refreshToken }), now);
}
