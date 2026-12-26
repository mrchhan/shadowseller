import type { OrderLine, OrderStatus, Product } from './types';

/** Parse CSV text (RFC 4180 style: quotes, doubled quotes, commas and newlines inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== '')) rows.push(row);
  return rows;
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Header names we accept for each field. Our own template names come first. */
const PRODUCT_COLUMNS: Record<keyof Product, string[]> = {
  sku: ['sku', 'sellersku', 'shopsku', 'skuid'],
  name: ['name', 'productname', 'itemname', 'title'],
  price: ['price', 'saleprice', 'specialprice', 'sellingprice'],
  stock: ['stock', 'quantity', 'qty', 'available', 'sellablestock'],
  cost: ['cost', 'costprice', 'unitcost'],
  category: ['category', 'primarycategory'],
  imageCount: ['images', 'imagecount'],
};

const ORDER_COLUMNS: Record<keyof OrderLine, string[]> = {
  orderId: ['orderid', 'ordernumber', 'orderno'],
  date: ['date', 'createdat', 'orderdate', 'createtime'],
  sku: ['sku', 'sellersku', 'shopsku'],
  name: ['name', 'itemname', 'productname', 'title'],
  qty: ['qty', 'quantity', 'units'],
  unitPrice: ['unitprice', 'price', 'itemprice', 'paidprice'],
  status: ['status', 'orderstatus', 'orderitemstatus', 'itemstatus'],
};

function columnIndex<K extends string>(header: string[], spec: Record<K, string[]>): Partial<Record<K, number>> {
  const h = header.map(norm);
  const out: Partial<Record<K, number>> = {};
  for (const key of Object.keys(spec) as K[]) {
    const idx = h.findIndex((name) => spec[key].includes(name));
    if (idx >= 0) out[key] = idx;
  }
  return out;
}

/** First number in a cell: "Rs. 1,250" -> 1250, "PKR 99.5" -> 99.5. */
const num = (s: string | undefined) => {
  const m = String(s ?? '').replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : 0;
};

export function mapStatus(raw: string): OrderStatus {
  const s = raw.toLowerCase();
  if (/cancel/.test(s)) return 'cancelled';
  if (/return|failed|refund/.test(s)) return 'returned';
  if (/deliver/.test(s)) return 'delivered';
  if (/ship|transit/.test(s)) return 'shipped';
  return 'pending';
}

/** Accepts 2026-12-26, 26/12/2026, 26-12-2026 and "2026-12-26 10:00:00". */
export function toIsoDate(raw: string): string {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

export interface ImportResult<T> {
  rows: T[];
  skipped: number;
  missingColumns: string[];
}

export function importProducts(text: string): ImportResult<Product> {
  const [header = [], ...body] = parseCsv(text);
  const col = columnIndex(header, PRODUCT_COLUMNS);
  const missingColumns = (['sku', 'price', 'stock'] as const).filter((k) => col[k] === undefined);
  if (missingColumns.length) return { rows: [], skipped: body.length, missingColumns };
  const rows: Product[] = [];
  let skipped = 0;
  for (const r of body) {
    const sku = r[col.sku!]?.trim();
    if (!sku) { skipped++; continue; }
    rows.push({
      sku,
      name: (col.name !== undefined ? r[col.name] : sku)?.trim() || sku,
      price: num(r[col.price!]),
      stock: num(r[col.stock!]),
      cost: col.cost !== undefined && r[col.cost]?.trim() ? num(r[col.cost]) : undefined,
      category: col.category !== undefined ? r[col.category]?.trim() || undefined : undefined,
      imageCount: col.imageCount !== undefined ? num(r[col.imageCount]) : undefined,
    });
  }
  return { rows, skipped, missingColumns };
}

export function importOrders(text: string): ImportResult<OrderLine> {
  const [header = [], ...body] = parseCsv(text);
  const col = columnIndex(header, ORDER_COLUMNS);
  const missingColumns = (['orderId', 'date', 'sku', 'unitPrice'] as const).filter((k) => col[k] === undefined);
  if (missingColumns.length) return { rows: [], skipped: body.length, missingColumns };
  const rows: OrderLine[] = [];
  let skipped = 0;
  for (const r of body) {
    const date = toIsoDate(r[col.date!] ?? '');
    const sku = r[col.sku!]?.trim();
    if (!date || !sku) { skipped++; continue; }
    rows.push({
      orderId: r[col.orderId!].trim(),
      date,
      sku,
      name: (col.name !== undefined ? r[col.name] : sku)?.trim() || sku,
      qty: col.qty !== undefined ? num(r[col.qty]) || 1 : 1,
      unitPrice: num(r[col.unitPrice!]),
      status: col.status !== undefined ? mapStatus(r[col.status] ?? '') : 'delivered',
    });
  }
  return { rows, skipped, missingColumns };
}

export const PRODUCT_TEMPLATE = 'sku,name,price,stock,cost,category,images\nEB-001,Wireless Earbuds Black,2499,35,1200,Audio,6\n';
export const ORDER_TEMPLATE = 'order_id,date,sku,name,qty,unit_price,status\n100001,2026-12-26,EB-001,Wireless Earbuds Black,1,2499,delivered\n';
