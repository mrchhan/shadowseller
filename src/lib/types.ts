/** One product in the seller's own store. */
export interface Product {
  sku: string;
  name: string;
  /** Current selling price in PKR. */
  price: number;
  /** Units in stock right now. */
  stock: number;
  /** Cost to the seller per unit in PKR, if known. */
  cost?: number;
  category?: string;
  imageCount?: number;
}

export type OrderStatus = 'delivered' | 'shipped' | 'pending' | 'cancelled' | 'returned';

/** One line of one order (one SKU). */
export interface OrderLine {
  orderId: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  sku: string;
  name: string;
  qty: number;
  /** Price paid per unit in PKR. */
  unitPrice: number;
  status: OrderStatus;
}

export interface StoreData {
  source: 'example' | 'csv' | 'daraz';
  storeName: string;
  products: Product[];
  orders: OrderLine[];
  /** ISO time the data was read. */
  readAt: string;
}
