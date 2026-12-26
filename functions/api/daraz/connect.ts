import { authorizeUrl } from '../../../src/server/daraz';
import { darazConfig, STATE_COOKIE, type Env } from '../../../src/server/env';
import { cookie } from '../../../src/server/session';

/** Sends the seller to Daraz to allow ShadowSeller to read their own store. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const cfg = darazConfig(env);
  if (!cfg) return new Response('Daraz connection is not set up on this site yet.', { status: 503 });
  const state = crypto.randomUUID();
  const redirect = new URL('/api/daraz/callback', request.url).toString();
  return new Response(null, {
    status: 302,
    headers: { location: authorizeUrl(cfg, redirect, state), 'set-cookie': cookie(STATE_COOKIE, state, 600) },
  });
};
