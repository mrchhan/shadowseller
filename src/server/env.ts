import type { DarazConfig } from './daraz';

/** Settings the seller adds in Cloudflare Pages > Settings > Variables and Secrets. */
export interface Env {
  DARAZ_APP_KEY?: string;
  DARAZ_APP_SECRET?: string;
  /** Any long random text. Used to lock the Daraz connection cookie. */
  SESSION_SECRET?: string;
  /** Defaults to Pakistan. */
  DARAZ_API_BASE?: string;
  DARAZ_AUTH_BASE?: string;
}

export const SESSION_COOKIE = 'ss_daraz';
export const STATE_COOKIE = 'ss_state';

export function darazConfig(env: Env): DarazConfig | null {
  if (!env.DARAZ_APP_KEY || !env.DARAZ_APP_SECRET || !env.SESSION_SECRET) return null;
  return {
    appKey: env.DARAZ_APP_KEY,
    appSecret: env.DARAZ_APP_SECRET,
    apiBase: env.DARAZ_API_BASE ?? 'https://api.daraz.pk/rest',
    authBase: env.DARAZ_AUTH_BASE ?? 'https://api.daraz.pk/oauth',
  };
}

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
