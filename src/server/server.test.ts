import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authorizeUrl, darazCall, freshSession, signRequest, stringToSign, type DarazConfig } from './daraz';
import { cookie, readCookie, seal, unseal } from './session';
import { mapDarazStatus, normaliseItems, normaliseProducts, syncStore } from './sync';

const cfg: DarazConfig = { appKey: '123', appSecret: 'secret', apiBase: 'https://api.example.test/rest', authBase: 'https://api.example.test/oauth' };

describe('signing', () => {
  it('signs path + sorted key/value pairs with HMAC-SHA256, hex in capitals', async () => {
    const params = { timestamp: '1', app_key: '123', sign_method: 'sha256' };
    expect(stringToSign('/orders/get', params)).toBe('/orders/getapp_key123sign_methodsha256timestamp1');
    const expected = createHmac('sha256', 'secret').update('/orders/getapp_key123sign_methodsha256timestamp1').digest('hex').toUpperCase();
    expect(await signRequest('/orders/get', params, 'secret')).toBe(expected);
  });
});

describe('darazCall', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('sends app key, token, timestamp and sign, and returns the body', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ code: '0', data: { ok: 1 } })));
    vi.stubGlobal('fetch', fetchMock);
    const r = await darazCall<{ data: { ok: number } }>(cfg, '/orders/get', { limit: 10 }, 'tok', 1000);
    expect(r.data.ok).toBe(1);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/rest/orders/get');
    expect(url.searchParams.get('access_token')).toBe('tok');
    expect(url.searchParams.get('timestamp')).toBe('1000');
    expect(url.searchParams.get('sign')).toMatch(/^[0-9A-F]{64}$/);
  });
  it('throws on a Daraz error code', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ code: 'IllegalAccessToken', message: 'bad token' })));
    await expect(darazCall(cfg, '/orders/get', {}, 'x')).rejects.toThrow('bad token');
  });
});

describe('auth', () => {
  it('builds the authorize link', () => {
    const u = new URL(authorizeUrl(cfg, 'https://shop.test/api/daraz/callback', 'st'));
    expect(u.searchParams.get('client_id')).toBe('123');
    expect(u.searchParams.get('state')).toBe('st');
  });
  it('keeps a token with time left and refuses an expired refresh token', async () => {
    const s = { accessToken: 'a', refreshToken: 'r', accessExpires: 10_000_000, refreshExpires: 20_000_000, account: 'x' };
    expect(await freshSession(cfg, s, 0)).toBe(s);
    await expect(freshSession(cfg, { ...s, accessExpires: 0, refreshExpires: 0 }, 5)).rejects.toThrow('expired');
  });
});

describe('session cookie', () => {
  it('round-trips and rejects the wrong secret', async () => {
    const sealed = await seal({ a: 1 }, 's1');
    expect(await unseal(sealed, 's1')).toEqual({ a: 1 });
    expect(await unseal(sealed, 's2')).toBeNull();
    expect(readCookie(`x=1; ss=${sealed}`, 'ss')).toBe(sealed);
    expect(cookie('ss', 'v', 60)).toContain('HttpOnly; Secure');
  });
});

describe('normalising Daraz answers', () => {
  it('turns products with several SKUs into rows', () => {
    const rows = normaliseProducts([{ item_id: 1, attributes: { name: 'Mug' }, skus: [
      { SellerSku: 'M-W', price: '900', special_price: '799', quantity: 5, Images: ['a', 'b', ''] },
      { SellerSku: 'M-B', price: 900, sellableStock: 2 },
    ] }]);
    expect(rows).toEqual([
      { sku: 'M-W', name: 'Mug', price: 799, stock: 5, category: undefined, imageCount: 2 },
      { sku: 'M-B', name: 'Mug', price: 900, stock: 2, category: undefined, imageCount: 0 },
    ]);
  });
  it('turns order items into lines', () => {
    const [l] = normaliseItems([{ order_id: 7, sku: 'M-W', name: 'Mug', paid_price: '799.00', status: 'ready_to_ship', created_at: '2026-12-20 10:00:00 +0500' }]);
    expect(l).toEqual({ orderId: '7', date: '2026-12-20', sku: 'M-W', name: 'Mug', qty: 1, unitPrice: 799, status: 'shipped' });
    expect(mapDarazStatus('canceled')).toBe('cancelled');
    expect(mapDarazStatus('failed')).toBe('returned');
  });
});

describe('syncStore', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('reads products, orders and items in pages', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      const path = new URL(url).pathname;
      if (path.endsWith('/products/get')) return new Response(JSON.stringify({ code: '0', data: { products: [{ attributes: { name: 'Mug' }, skus: [{ SellerSku: 'M', price: 1, quantity: 3 }] }] } }));
      if (path.endsWith('/orders/get')) return new Response(JSON.stringify({ code: '0', data: { orders: [{ order_id: 1 }, { order_id: 2 }] } }));
      if (path.endsWith('/orders/items/get')) return new Response(JSON.stringify({ code: '0', data: [
        { order_items: [{ order_id: 1, sku: 'M', paid_price: 1, status: 'delivered', created_at: '2026-12-25' }] },
        { order_items: [{ order_id: 2, sku: 'M', paid_price: 1, status: 'pending', created_at: '2026-12-26' }] },
      ] }));
      return new Response('{}', { status: 404 });
    });
    const data = await syncStore(cfg, 'tok', 'My shop', new Date('2026-12-26T00:00:00Z'));
    expect(data.source).toBe('daraz');
    expect(data.products).toHaveLength(1);
    expect(data.orders.map((o) => o.status)).toEqual(['delivered', 'pending']);
  });
});
