import { useMemo } from 'react';
import { useStored } from '../lib/storage';
import { productStats, salesByDay, summarise, type StockStatus } from '../lib/tracker';
import { days, pct, pkr } from '../lib/format';
import type { StoreData } from '../lib/types';
import { BarChart } from './BarChart';

const STATUS_LABEL: Record<StockStatus, string> = { out: 'Out of stock', reorder: 'Reorder now', ok: 'Healthy', 'no-sales': 'Not selling' };

export function Overview({ store }: { store: StoreData }) {
  const [period, setPeriod] = useStored<number>('period', 30);
  const [lead, setLead] = useStored<number>('leadTime', 7);
  const [cover, setCover] = useStored<number>('coverDays', 21);
  const today = useMemo(() => {
    const last = store.orders.reduce((m, o) => (o.date > m ? o.date : m), '');
    const now = new Date().toISOString().slice(0, 10);
    return store.source === 'example' || !last ? now : last > now ? last : now;
  }, [store]);

  const sum = summarise(store.orders, period, today);
  const prev = summarise(store.orders, period, shift(today, -period));
  const chart = salesByDay(store.orders, period, today);
  const stats = productStats(store.products, store.orders, period, today, { leadTimeDays: lead, coverDays: cover });
  const alerts = stats.filter((s) => s.status === 'out' || s.status === 'reorder');
  const change = prev.revenue > 0 ? ((sum.revenue - prev.revenue) / prev.revenue) * 100 : NaN;

  return (
    <section>
      <div className="row between">
        <h1>{store.storeName}</h1>
        <div className="seg" role="group" aria-label="Period">
          {[7, 30, 60].map((d) => (
            <button key={d} className={period === d ? 'on' : ''} onClick={() => setPeriod(d)}>{d} days</button>
          ))}
        </div>
      </div>

      <div className="tiles">
        <Tile label="Sales" value={pkr(sum.revenue)} note={Number.isFinite(change) ? `${change >= 0 ? '+' : ''}${change.toFixed(0)}% on the ${period} days before` : undefined} good={change >= 0} />
        <Tile label="Orders" value={sum.orders.toLocaleString()} />
        <Tile label="Units sold" value={sum.units.toLocaleString()} />
        <Tile label="Average order" value={pkr(sum.avgOrderValue)} />
        <Tile label="Cancelled" value={pct(sum.cancelRatePct)} />
        <Tile label="Returned" value={pct(sum.returnRatePct)} />
      </div>

      <div className="card">
        <h2>Sales per day</h2>
        <BarChart points={chart} />
      </div>

      {alerts.length > 0 && (
        <div className="card alert">
          <h2>{alerts.length} product{alerts.length > 1 ? 's' : ''} need stock</h2>
          <ul className="plain">
            {alerts.map((s) => (
              <li key={s.product.sku}>
                <strong>{s.product.name}</strong>:{' '}
                {s.status === 'out' ? 'out of stock' : `${days(s.daysOfStock)} left`}
                {s.suggestedReorder > 0 && `, order about ${s.suggestedReorder} units`}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <div className="row between wrap">
          <h2>Stock</h2>
          <div className="row gap small">
            <label>Supplier delivery <input type="number" min={1} value={lead} onChange={(e) => setLead(Math.max(1, +e.target.value || 1))} /> days</label>
            <label>Keep <input type="number" min={1} value={cover} onChange={(e) => setCover(Math.max(1, +e.target.value || 1))} /> days of stock</label>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Product</th><th>Sold</th><th>Sales</th><th>In stock</th><th>Lasts</th><th>Status</th><th>Order</th></tr>
            </thead>
            <tbody>
              {stats.map((s) => (
                <tr key={s.product.sku}>
                  <td><div className="pname">{s.product.name}</div><div className="muted">{s.product.sku}</div></td>
                  <td>{s.unitsSold}</td>
                  <td>{pkr(s.revenue)}</td>
                  <td>{s.product.stock}</td>
                  <td>{s.status === 'out' ? '–' : days(s.daysOfStock)}</td>
                  <td><span className={`pill ${s.status}`}>{STATUS_LABEL[s.status]}</span></td>
                  <td>{s.suggestedReorder || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">"Lasts" uses the average daily sales over the chosen period. "Order" covers the delivery time plus the days of stock you want to keep.</p>
      </div>
    </section>
  );
}

function shift(iso: string, n: number) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function Tile({ label, value, note, good }: { label: string; value: string; note?: string; good?: boolean }) {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{value}</div>
      {note && <div className={good ? 'tile-note up' : 'tile-note down'}>{note}</div>}
    </div>
  );
}
