export const pkr = (n: number) =>
  Number.isFinite(n) ? `Rs ${Math.round(n).toLocaleString('en-PK')}` : 'Not possible';
export const pct = (n: number) => (Number.isFinite(n) ? `${n.toFixed(1)}%` : '–');
export const days = (n: number) => (Number.isFinite(n) ? `${n.toFixed(n < 10 ? 1 : 0)} days` : 'No recent sales');
