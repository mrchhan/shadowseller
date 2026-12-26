import { json, SESSION_COOKIE, type Env } from '../../../src/server/env';
import { cookie } from '../../../src/server/session';

/** Forgets the Daraz connection in this browser. */
export const onRequestPost: PagesFunction<Env> = async () =>
  json({ connected: false }, 200, { 'set-cookie': cookie(SESSION_COOKIE, '', 0) });
