import { useStored } from '../lib/storage';
import { calculateProfit, priceForMargin, EXAMPLE_INPUT, type ProfitInput } from '../lib/profit';
import { pct, pkr } from '../lib/format';
import type { Product } from '../lib/types';

type Field = { key: keyof ProfitInput; label: string; unit: 'Rs' | '%'; hint?: string };

const GROUPS: { title: string; fields: Field[] }[] = [
  { title: 'Price and cost', fields: [
    { key: 'sellingPrice', label: 'Selling price', unit: 'Rs' },
    { key: 'costPrice', label: 'Your cost per unit', unit: 'Rs', hint: 'What you pay the supplier' },
  ] },
  { title: 'Daraz fees', fields: [
    { key: 'commissionPct', label: 'Commission', unit: '%', hint: 'From your category in the Seller Center rate card' },
    { key: 'paymentFeePct', label: 'Payment fee', unit: '%' },
    { key: 'fixedFee', label: 'Other fee per order', unit: 'Rs' },
    { key: 'taxPct', label: 'Tax taken at source', unit: '%' },
  ] },
  { title: 'Your other costs', fields: [
    { key: 'shippingCost', label: 'Shipping you pay', unit: 'Rs' },
    { key: 'packagingCost', label: 'Packaging', unit: 'Rs' },
    { key: 'adCostPerUnit', label: 'Ads per unit sold', unit: 'Rs', hint: 'Ad spend divided by units sold' },
    { key: 'discount', label: 'Voucher or discount you fund', unit: 'Rs' },
  ] },
  { title: 'Returns', fields: [
    { key: 'returnRatePct', label: 'Orders returned', unit: '%' },
    { key: 'returnCost', label: 'Cost of one return', unit: 'Rs', hint: 'Return shipping and damage' },
  ] },
];

export function ProfitCalculator({ products }: { products: Product[] }) {
  const [input, setInput] = useStored<ProfitInput>('profit', EXAMPLE_INPUT);
  const [target, setTarget] = useStored<number>('targetMargin', 25);
  const r = calculateProfit(input);
  const targetPrice = priceForMargin(input, target);
  const set = (k: keyof ProfitInput, v: number) => setInput((p) => ({ ...p, [k]: Number.isFinite(v) ? v : 0 }));

  const loadProduct = (sku: string) => {
    const p = products.find((x) => x.sku === sku);
    if (p) setInput((prev) => ({ ...prev, sellingPrice: p.price, costPrice: p.cost ?? prev.costPrice }));
  };

  const parts = [
    { label: 'Your cost', value: input.costPrice, cls: 'c1' },
    { label: 'Daraz fees and tax', value: r.marketplaceFees + r.tax, cls: 'c2' },
    { label: 'Shipping, packing, ads, discount', value: r.otherCosts, cls: 'c3' },
    { label: 'Returns', value: r.expectedReturnCost, cls: 'c4' },
    { label: 'Profit', value: Math.max(0, r.profit), cls: 'c5' },
  ];
  const whole = Math.max(1, parts.reduce((s, p) => s + p.value, 0));

  return (
    <section className="two-col">
      <div className="card">
        <div className="row between wrap">
          <h1>Profit calculator</h1>
          {products.length > 0 && (
            <select aria-label="Load a product" defaultValue="" onChange={(e) => loadProduct(e.target.value)}>
              <option value="" disabled>Load a product…</option>
              {products.map((p) => <option key={p.sku} value={p.sku}>{p.name}</option>)}
            </select>
          )}
        </div>
        <p className="muted small">Daraz fees differ by category and change over time. The starting numbers are only an example, so copy your own rates from the Seller Center.</p>
        {GROUPS.map((g) => (
          <fieldset key={g.title}>
            <legend>{g.title}</legend>
            <div className="fields">
              {g.fields.map((f) => (
                <label key={f.key} className="field">
                  <span>{f.label}</span>
                  <span className="input-unit">
                    {f.unit === 'Rs' && <em>Rs</em>}
                    <input type="number" inputMode="decimal" min={0} step="any" value={input[f.key]} onChange={(e) => set(f.key, parseFloat(e.target.value))} />
                    {f.unit === '%' && <em>%</em>}
                  </span>
                  {f.hint && <small className="muted">{f.hint}</small>}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <button className="ghost" onClick={() => setInput(EXAMPLE_INPUT)}>Reset to example</button>
      </div>

      <div className="stack">
        <div className={`card result ${r.profit >= 0 ? 'win' : 'loss'}`}>
          <div className="tile-label">Profit per unit</div>
          <div className="big">{pkr(r.profit)}</div>
          <div className="row gap wrap">
            <span>Margin <strong>{pct(r.marginPct)}</strong></span>
            <span>Return on cost <strong>{pct(r.roiPct)}</strong></span>
          </div>
          <div className="split" aria-hidden>
            {parts.map((p) => <span key={p.label} className={p.cls} style={{ width: `${(p.value / whole) * 100}%` }} />)}
          </div>
          <ul className="legend">
            {parts.map((p) => <li key={p.label}><i className={p.cls} />{p.label}: {pkr(p.value)}</li>)}
          </ul>
        </div>
        <div className="card">
          <dl className="facts">
            <dt>Lowest price with no loss</dt><dd>{pkr(r.breakEvenPrice)}</dd>
            <dt>Most you can spend on ads per unit</dt><dd>{pkr(r.maxAdCostPerUnit)}</dd>
            <dt>Total cost per unit</dt><dd>{pkr(r.totalCost)}</dd>
          </dl>
        </div>
        <div className="card">
          <h2>Price for a target margin</h2>
          <label className="field inline">
            <span>Margin I want</span>
            <span className="input-unit"><input type="number" min={0} max={95} value={target} onChange={(e) => setTarget(parseFloat(e.target.value) || 0)} /><em>%</em></span>
          </label>
          <p>Sell at <strong className="accent">{pkr(targetPrice)}</strong>{Number.isFinite(targetPrice) ? '' : ': fees and margin add up to 100% or more'}.</p>
        </div>
      </div>
    </section>
  );
}
