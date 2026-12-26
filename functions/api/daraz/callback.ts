import { createToken } from '../../../src/server/daraz';
import { darazConfig, SESSION_COOKIE, STATE_COOKIE, type Env } from '../../../src/server/env';
import { cookie, readCookie, seal } from '../../../src/server/session';

/** Daraz sends the seller back here with a one-time code, which we swap for tokens. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const cfg = darazConfig(env);
  const url = new URL(request.url);
  const back = (q: string, cookies: string[] = []) => {
    const h = new Headers({ location: `/?${q}` });
    for (const c of cookies) h.append('set-cookie', c);
    return new Response(null, { status: 302, headers: h });
  };
  if (!cfg) return back('daraz=not-set-up');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state || state !== readCookie(request.headers.get('cookie'), STATE_COOKIE)) return back('daraz=failed');
  try {
    const session = await createToken(cfg, code);
    const sealed = await seal(session, env.SESSION_SECRET!);
    const maxAge = Math.max(60, Math.floor((session.refreshExpires - Date.now()) / 1000));
    return back('daraz=connected', [cookie(SESSION_COOKIE, sealed, maxAge), cookie(STATE_COOKIE, '', 0)]);
  } catch {
    return back('daraz=failed', [cookie(STATE_COOKIE, '', 0)]);
  }
};
