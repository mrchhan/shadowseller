import { DarazError, freshSession, type StoredSession } from '../../../src/server/daraz';
import { darazConfig, json, SESSION_COOKIE, type Env } from '../../../src/server/env';
import { cookie, readCookie, seal, unseal } from '../../../src/server/session';
import { syncStore } from '../../../src/server/sync';

/** Reads the connected seller's own products and last 60 days of orders. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const cfg = darazConfig(env);
  if (!cfg) return json({ error: 'Daraz connection is not set up on this site yet.' }, 503);
  const raw = readCookie(request.headers.get('cookie'), SESSION_COOKIE);
  const stored = raw ? await unseal<StoredSession>(raw, env.SESSION_SECRET!) : null;
  if (!stored) return json({ error: 'Connect your Daraz store first.' }, 401);
  try {
    const session = await freshSession(cfg, stored);
    const data = await syncStore(cfg, session.accessToken, session.account);
    const headers: Record<string, string> = {};
    if (session !== stored) {
      const maxAge = Math.max(60, Math.floor((session.refreshExpires - Date.now()) / 1000));
      headers['set-cookie'] = cookie(SESSION_COOKIE, await seal(session, env.SESSION_SECRET!), maxAge);
    }
    return json(data, 200, headers);
  } catch (e) {
    const msg = e instanceof DarazError ? e.message : 'Daraz could not be reached. Try again in a minute.';
    return json({ error: msg }, 502);
  }
};
