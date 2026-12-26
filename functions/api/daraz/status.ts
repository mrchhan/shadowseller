import { darazConfig, json, SESSION_COOKIE, type Env } from '../../../src/server/env';
import type { StoredSession } from '../../../src/server/daraz';
import { readCookie, unseal } from '../../../src/server/session';

/** Tells the app whether Daraz is set up on this site and whether this browser is connected. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const cfg = darazConfig(env);
  if (!cfg) return json({ configured: false, connected: false });
  const raw = readCookie(request.headers.get('cookie'), SESSION_COOKIE);
  const s = raw ? await unseal<StoredSession>(raw, env.SESSION_SECRET!) : null;
  return json({ configured: true, connected: !!s && s.refreshExpires > Date.now(), account: s?.account ?? null });
};
