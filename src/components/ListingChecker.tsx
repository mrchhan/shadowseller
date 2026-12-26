import { useStored } from '../lib/storage';
import { checkListing, splitKeywords } from '../lib/listing';
import type { Product } from '../lib/types';

interface Draft {
  title: string;
  brand: string;
  keywords: string;
  highlights: string;
  description: string;
  imageCount: number;
}

const EXAMPLE: Draft = {
  title: 'BEST Wireless Earbuds EARBUDS Bluetooth!!! Cheapest',
  brand: 'Soundly',
  keywords: 'wireless earbuds, bluetooth earbuds, noise cancelling',
  highlights: 'Bluetooth 5.3\n30 hours with case',
  description: 'Good earbuds for daily use.',
  imageCount: 2,
};

export function ListingChecker({ products }: { products: Product[] }) {
  const [d, setD] = useStored<Draft>('listing', EXAMPLE);
  const report = checkListing({
    title: d.title,
    brand: d.brand,
    keywords: splitKeywords(d.keywords),
    highlights: d.highlights.split('\n'),
    description: d.description,
    imageCount: d.imageCount,
  });
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));
  const load = (sku: string) => {
    const p = products.find((x) => x.sku === sku);
    if (p) setD((prev) => ({ ...prev, title: p.name, imageCount: p.imageCount ?? prev.imageCount }));
  };
  const deg = (report.score / 100) * 360;

  return (
    <section className="two-col">
      <div className="card">
        <div className="row between wrap">
          <h1>Listing checker</h1>
          {products.length > 0 && (
            <select aria-label="Load a product" defaultValue="" onChange={(e) => load(e.target.value)}>
              <option value="" disabled>Load a product title…</option>
              {products.map((p) => <option key={p.sku} value={p.sku}>{p.name}</option>)}
            </select>
          )}
        </div>
        <label className="field"><span>Title</span><textarea rows={2} value={d.title} onChange={(e) => set('title', e.target.value)} /></label>
        <div className="fields">
          <label className="field"><span>Brand</span><input value={d.brand} onChange={(e) => set('brand', e.target.value)} /></label>
          <label className="field"><span>Number of pictures</span><input type="number" min={0} value={d.imageCount} onChange={(e) => set('imageCount', Math.max(0, parseInt(e.target.value) || 0))} /></label>
        </div>
        <label className="field"><span>Search words buyers use</span><small className="muted">Most important first, separated by commas</small><input value={d.keywords} onChange={(e) => set('keywords', e.target.value)} /></label>
        <label className="field"><span>Highlights</span><small className="muted">One per line</small><textarea rows={4} value={d.highlights} onChange={(e) => set('highlights', e.target.value)} /></label>
        <label className="field"><span>Description</span><textarea rows={5} value={d.description} onChange={(e) => set('description', e.target.value)} /></label>
      </div>

      <div className="stack">
        <div className="card score-card">
          <div className="ring" style={{ background: `conic-gradient(var(--accent) ${deg}deg, var(--line) ${deg}deg)` }}>
            <div className="ring-inner"><strong>{report.score}</strong><span>/100</span></div>
          </div>
          <div>
            <div className="big">{report.grade}</div>
            <p className="muted small">These are Shadow's guidelines for clear, searchable listings, not Daraz's official rules.</p>
          </div>
        </div>
        <div className="card">
          <ul className="checks">
            {report.checks.map((c) => (
              <li key={c.id} className={c.state}>
                <span className="dot" aria-label={c.state} />
                <div><strong>{c.label}</strong><div className="muted small">{c.advice}</div></div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
