import { useMemo, useState } from 'react';
import { exampleStore } from './data/example';
import { useStored } from './lib/storage';
import type { StoreData } from './lib/types';
import { Overview } from './components/Overview';
import { ProfitCalculator } from './components/ProfitCalculator';
import { ListingChecker } from './components/ListingChecker';
import { DataSources } from './components/DataSources';

type Tab = 'overview' | 'profit' | 'listing' | 'data';
const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Sales & stock' },
  { id: 'profit', label: 'Profit calculator' },
  { id: 'listing', label: 'Listing checker' },
  { id: 'data', label: 'Your store' },
];

export function App() {
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).has('daraz') ? 'data' : 'overview'));
  const [saved, setSaved] = useStored<StoreData | null>('store', null);
  const store = useMemo(() => saved ?? exampleStore(), [saved]);

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="wordmark">S<span className="h">H</span>ADOW</span>
          <span className="product">Seller</span>
        </div>
        <nav className="tabs" aria-label="Sections">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {store.source === 'example' && tab !== 'data' && (
        <div className="banner">
          You're looking at an example store.{' '}
          <button className="link" onClick={() => setTab('data')}>Import your files or connect Daraz</button> to see your own.
        </div>
      )}

      <main>
        {tab === 'overview' && <Overview store={store} />}
        {tab === 'profit' && <ProfitCalculator products={store.products} />}
        {tab === 'listing' && <ListingChecker products={store.products} />}
        {tab === 'data' && <DataSources store={store} onData={setSaved} />}
      </main>

      <footer className="foot">
        ShadowSeller by Shadow Creative Studio · Your data stays in your browser · thecreativeshadow.com
      </footer>
    </div>
  );
}
