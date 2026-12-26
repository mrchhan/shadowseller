import { useEffect, useState } from 'react';
import { importOrders, importProducts, ORDER_TEMPLATE, PRODUCT_TEMPLATE } from '../lib/csv';
import type { OrderLine, Product, StoreData } from '../lib/types';

interface DarazStatus {
  configured: boolean;
  connected: boolean;
  account?: string | null;
}

const RETURN_MESSAGES: Record<string, string> = {
  connected: 'Your Daraz store is connected. Tap "Read my store" to load it.',
  failed: 'Daraz did not finish connecting. Try again, and allow ShadowSeller when Daraz asks.',
  'not-set-up': 'The Daraz connection is not set up on this site yet.',
};

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export function DataSources({ store, onData }: { store: StoreData; onData: (d: StoreData | null) => void }) {
  const [status, setStatus] = useState<DarazStatus | null>(null);
  const [message, setMessage] = useState<string>(() => RETURN_MESSAGES[new URLSearchParams(location.search).get('daraz') ?? ''] ?? '');
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [orders, setOrders] = useState<OrderLine[] | null>(null);

  useEffect(() => {
    fetch('./api/daraz/status')
      .then((r) => (r.ok ? r.json() : { configured: false, connected: false }))
      .then(setStatus)
      .catch(() => setStatus({ configured: false, connected: false }));
  }, []);

  const readFile = async (file: File | undefined, kind: 'products' | 'orders') => {
    if (!file) return;
    const text = await file.text();
    const r = kind === 'products' ? importProducts(text) : importOrders(text);
    if (r.missingColumns.length) {
      setMessage(`That ${kind} file is missing these columns: ${r.missingColumns.join(', ')}. The template shows the layout.`);
      return;
    }
    if (kind === 'products') setProducts(r.rows as Product[]);
    else setOrders(r.rows as OrderLine[]);
    setMessage(`Read ${r.rows.length} ${kind}${r.skipped ? `, skipped ${r.skipped} empty or broken rows` : ''}.`);
  };

  const useFiles = () => {
    onData({
      source: 'csv',
      storeName: 'My store',
      products: products ?? [],
      orders: orders ?? [],
      readAt: new Date().toISOString(),
    });
    setMessage('Your files are loaded. Open Sales & stock to see them.');
  };

  const sync = async () => {
    setBusy(true);
    try {
      const r = await fetch('./api/daraz/sync');
      const body = await r.json();
      if (!r.ok) throw new Error(body.error ?? 'Daraz could not be read.');
      onData(body as StoreData);
      setMessage(`Read ${body.products.length} products and ${body.orders.length} order items from Daraz.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Daraz could not be read.');
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    await fetch('./api/daraz/disconnect', { method: 'POST' }).catch(() => undefined);
    setStatus((s) => (s ? { ...s, connected: false, account: null } : s));
    setMessage('Daraz is disconnected in this browser.');
  };

  return (
    <section>
      <h1>Your store</h1>
      <p className="muted">Showing: <strong>{store.source === 'example' ? 'the example store' : store.source === 'csv' ? 'your imported files' : `your Daraz store (${store.storeName})`}</strong>, read {new Date(store.readAt).toLocaleString()}.</p>
      {message && <div className="banner" role="status">{message}</div>}

      <div className="cards3">
        <div className="card">
          <h2>Connect Daraz</h2>
          <p className="small">Reads your own products, stock and orders from the last 60 days, with your permission. ShadowSeller never reads other sellers' shops.</p>
          {status === null && <p className="muted small">Checking…</p>}
          {status && !status.configured && <p className="muted small">Not switched on yet. Until it is, you can import your Seller Center files instead.</p>}
          {status?.configured && !status.connected && <a className="btn" href="./api/daraz/connect">Connect my Daraz store</a>}
          {status?.connected && (
            <div className="row gap wrap">
              <button className="btn" disabled={busy} onClick={sync}>{busy ? 'Reading…' : 'Read my store'}</button>
              <button className="ghost" onClick={disconnect}>Disconnect</button>
            </div>
          )}
        </div>

        <div className="card">
          <h2>Import files</h2>
          <p className="small">Export your products and orders from the Daraz Seller Center as CSV, or fill in our templates.</p>
          <label className="file">Products file <input type="file" accept=".csv,text/csv" onChange={(e) => readFile(e.target.files?.[0], 'products')} /></label>
          <label className="file">Orders file <input type="file" accept=".csv,text/csv" onChange={(e) => readFile(e.target.files?.[0], 'orders')} /></label>
          <div className="row gap wrap">
            <button className="btn" disabled={!products && !orders} onClick={useFiles}>Use these files</button>
            <button className="ghost" onClick={() => download('shadowseller-products.csv', PRODUCT_TEMPLATE)}>Products template</button>
            <button className="ghost" onClick={() => download('shadowseller-orders.csv', ORDER_TEMPLATE)}>Orders template</button>
          </div>
        </div>

        <div className="card">
          <h2>Example store</h2>
          <p className="small">A made-up store with 10 products and 60 days of orders, to try everything out.</p>
          <button className="ghost" disabled={store.source === 'example'} onClick={() => { onData(null); setMessage('Back to the example store.'); }}>Show the example</button>
        </div>
      </div>
      <p className="muted small">Files and readings are kept in this browser only. Clearing your browser data removes them.</p>
    </section>
  );
}
