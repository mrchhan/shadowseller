import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { exampleStore } from '../data/example';
import { DataSources } from './DataSources';
import { ListingChecker } from './ListingChecker';
import { Overview } from './Overview';
import { ProfitCalculator } from './ProfitCalculator';

// The components read browser storage and the address bar; give them simple stand-ins.
const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v) },
  location: { search: '' },
});

const store = exampleStore(new Date('2026-12-26T12:00:00Z'));

describe('screens render with the example store', () => {
  it('example store has products and 60 days of orders', () => {
    expect(store.products).toHaveLength(10);
    expect(store.orders.length).toBeGreaterThan(500);
    expect(store.orders[0].date).toBe('2026-10-28');
  });
  it('sales and stock', () => {
    const html = renderToString(<Overview store={store} />);
    expect(html).toContain('Sales per day');
    expect(html).toContain('Reorder now');
    expect(html).toContain('Out of stock');
    expect(html).toContain('Not selling');
  });
  it('profit calculator', () => {
    const html = renderToString(<ProfitCalculator products={store.products} />);
    expect(html).toContain('Profit per unit');
    expect(html).toContain('Rs 699');
  });
  it('listing checker', () => {
    const html = renderToString(<ListingChecker products={store.products} />);
    expect(html).toMatch(/>(Weak|Needs work)</);
    expect(html).toContain('Some words used twice');
    expect(html).toContain('Too many words in capitals');
  });
  it('your store', () => {
    expect(renderToString(<DataSources store={store} onData={() => undefined} />)).toContain('Connect Daraz');
  });
});
