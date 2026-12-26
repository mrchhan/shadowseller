/**
 * Profit calculator for one unit sold on a marketplace such as Daraz.
 * Every rate is an input: Daraz rates differ by category and change over time,
 * so the seller copies them from their own Seller Center rate card.
 */
export interface ProfitInput {
  /** Price the buyer pays, PKR. */
  sellingPrice: number;
  /** What the seller paid for one unit, PKR. */
  costPrice: number;
  /** Marketplace commission, percent of selling price. */
  commissionPct: number;
  /** Payment handling fee, percent of selling price. */
  paymentFeePct: number;
  /** Any fixed fee per order the marketplace charges, PKR. */
  fixedFee: number;
  /** Shipping the seller pays per unit, PKR. */
  shippingCost: number;
  /** Packaging per unit, PKR. */
  packagingCost: number;
  /** Ad spend per unit sold, PKR. */
  adCostPerUnit: number;
  /** Seller-funded discount or voucher per unit, PKR. */
  discount: number;
  /** Tax withheld, percent of selling price. */
  taxPct: number;
  /** Share of orders that come back, percent. */
  returnRatePct: number;
  /** Extra cost of one return (return shipping, damage), PKR. */
  returnCost: number;
}

export interface ProfitResult {
  revenue: number;
  marketplaceFees: number;
  tax: number;
  otherCosts: number;
  expectedReturnCost: number;
  totalCost: number;
  profit: number;
  /** Profit as percent of selling price. */
  marginPct: number;
  /** Profit as percent of cost price. */
  roiPct: number;
  /** Lowest selling price that makes zero profit. */
  breakEvenPrice: number;
  /** Ad spend per unit at which profit becomes zero. */
  maxAdCostPerUnit: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Percent rates that scale with the selling price, as a fraction. */
function variableRate(i: ProfitInput): number {
  return (i.commissionPct + i.paymentFeePct + i.taxPct) / 100;
}

/** Costs that do not depend on the selling price, per unit. */
function fixedCosts(i: ProfitInput): number {
  const returns = (i.returnRatePct / 100) * i.returnCost;
  return i.costPrice + i.fixedFee + i.shippingCost + i.packagingCost + i.adCostPerUnit + i.discount + returns;
}

export function calculateProfit(i: ProfitInput): ProfitResult {
  const revenue = i.sellingPrice;
  const marketplaceFees = (revenue * (i.commissionPct + i.paymentFeePct)) / 100 + i.fixedFee;
  const tax = (revenue * i.taxPct) / 100;
  const expectedReturnCost = (i.returnRatePct / 100) * i.returnCost;
  const otherCosts = i.shippingCost + i.packagingCost + i.adCostPerUnit + i.discount;
  const totalCost = i.costPrice + marketplaceFees + tax + otherCosts + expectedReturnCost;
  const profit = revenue - totalCost;
  const rate = variableRate(i);
  const breakEvenPrice = rate < 1 ? fixedCosts(i) / (1 - rate) : Infinity;
  return {
    revenue: round2(revenue),
    marketplaceFees: round2(marketplaceFees),
    tax: round2(tax),
    otherCosts: round2(otherCosts),
    expectedReturnCost: round2(expectedReturnCost),
    totalCost: round2(totalCost),
    profit: round2(profit),
    marginPct: revenue > 0 ? round2((profit / revenue) * 100) : 0,
    roiPct: i.costPrice > 0 ? round2((profit / i.costPrice) * 100) : 0,
    breakEvenPrice: round2(breakEvenPrice),
    maxAdCostPerUnit: round2(Math.max(0, i.adCostPerUnit + profit)),
  };
}

/** Selling price needed for a target margin (percent of selling price). */
export function priceForMargin(i: ProfitInput, targetMarginPct: number): number {
  const rate = variableRate(i) + targetMarginPct / 100;
  if (rate >= 1) return Infinity;
  return round2(fixedCosts(i) / (1 - rate));
}

/** Example rates only. Sellers must replace them with their own rate card. */
export const EXAMPLE_INPUT: ProfitInput = {
  sellingPrice: 2499,
  costPrice: 1200,
  commissionPct: 10,
  paymentFeePct: 2,
  fixedFee: 0,
  shippingCost: 150,
  packagingCost: 40,
  adCostPerUnit: 100,
  discount: 0,
  taxPct: 0,
  returnRatePct: 5,
  returnCost: 200,
};
