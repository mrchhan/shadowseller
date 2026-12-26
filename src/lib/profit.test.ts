import { describe, expect, it } from 'vitest';
import { calculateProfit, priceForMargin, EXAMPLE_INPUT, type ProfitInput } from './profit';

const base: ProfitInput = { ...EXAMPLE_INPUT };

describe('calculateProfit', () => {
  it('adds up every cost', () => {
    const r = calculateProfit(base);
    // fees: 12% of 2499 = 299.88; other: 150+40+100 = 290; returns: 5% of 200 = 10
    expect(r.marketplaceFees).toBe(299.88);
    expect(r.otherCosts).toBe(290);
    expect(r.expectedReturnCost).toBe(10);
    expect(r.totalCost).toBe(1799.88);
    expect(r.profit).toBe(699.12);
    expect(r.marginPct).toBe(27.98);
    expect(r.roiPct).toBe(58.26);
  });

  it('break-even price gives zero profit', () => {
    const r = calculateProfit(base);
    const atBreakEven = calculateProfit({ ...base, sellingPrice: r.breakEvenPrice });
    expect(Math.abs(atBreakEven.profit)).toBeLessThan(0.02);
  });

  it('max ad cost per unit gives zero profit', () => {
    const r = calculateProfit(base);
    const atMax = calculateProfit({ ...base, adCostPerUnit: r.maxAdCostPerUnit });
    expect(Math.abs(atMax.profit)).toBeLessThan(0.02);
  });

  it('shows a loss when costs are higher than the price', () => {
    const r = calculateProfit({ ...base, sellingPrice: 1000 });
    expect(r.profit).toBeLessThan(0);
    expect(r.maxAdCostPerUnit).toBe(0);
  });

  it('handles a zero price without dividing by zero', () => {
    const r = calculateProfit({ ...base, sellingPrice: 0 });
    expect(r.marginPct).toBe(0);
  });
});

describe('priceForMargin', () => {
  it('gives the price that reaches the target margin', () => {
    const p = priceForMargin(base, 30);
    expect(calculateProfit({ ...base, sellingPrice: p }).marginPct).toBeCloseTo(30, 1);
  });
  it('is Infinity when fees plus margin reach 100%', () => {
    expect(priceForMargin(base, 90)).toBe(Infinity);
  });
});
