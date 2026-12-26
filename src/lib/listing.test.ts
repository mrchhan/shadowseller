import { describe, expect, it } from 'vitest';
import { checkListing, hasKeyword, splitKeywords } from './listing';

const good = {
  title: 'Anker Wireless Earbuds Bluetooth 5.3, 40h Battery, Black, Noise Cancelling',
  brand: 'Anker',
  keywords: ['wireless earbuds', 'bluetooth', 'noise cancelling'],
  highlights: ['Bluetooth 5.3', '40 hours battery', 'Charging case included'],
  description: 'x'.repeat(320),
  imageCount: 6,
};

describe('checkListing', () => {
  it('scores a clean listing as strong', () => {
    const r = checkListing(good);
    expect(r.score).toBe(100);
    expect(r.grade).toBe('Strong');
    expect(r.missingKeywords).toEqual([]);
  });

  it('catches stuffing, capitals, sales words and missing parts', () => {
    const r = checkListing({
      title: 'BEST EARBUDS EARBUDS EARBUDS CHEAPEST!!!',
      brand: 'Anker',
      keywords: ['wireless earbuds', 'bluetooth'],
      highlights: [],
      description: '',
      imageCount: 1,
    });
    const state = Object.fromEntries(r.checks.map((c) => [c.id, c.state]));
    expect(state.stuffing).toBe('fail');
    expect(state.caps).toBe('warn');
    expect(state.promo).toBe('warn');
    expect(state.brand).toBe('fail');
    expect(state.highlights).toBe('fail');
    expect(state.images).toBe('fail');
    expect(r.grade).toBe('Weak');
    expect(r.missingKeywords).toEqual(['wireless earbuds', 'bluetooth']);
  });

  it('warns when the main keyword is late in the title', () => {
    const r = checkListing({ ...good, title: 'Anker Black 40h Battery Bluetooth 5.3 Charging Case Included Noise Cancelling Wireless Earbuds' });
    expect(r.checks.find((c) => c.id === 'main-keyword')?.state).toBe('warn');
  });
});

describe('helpers', () => {
  it('splits keywords on commas and lines', () => {
    expect(splitKeywords('Earbuds, bluetooth\n headphones ,')).toEqual(['earbuds', 'bluetooth', 'headphones']);
  });
  it('matches whole words in any order', () => {
    expect(hasKeyword('Earbuds wireless black', 'wireless earbuds')).toBe(true);
    expect(hasKeyword('Earbudsx', 'earbuds')).toBe(false);
  });
});
