import { num } from './format';
import type { Sale, SaleItem } from './types';

/**
 * Tithe = 10% of PROFIT.
 *
 * Profit on a sale = what the customer pays for the items (after product and order discounts)
 *                    − what those items cost you (the product's cost when it was sold).
 * Delivery fees are not profit (they pay for the delivery), so they are left out.
 *
 * You owe tithe only on money you have actually RECEIVED:
 *   fully paid sale  → full tithe is due
 *   part-paid sale   → the same share of the tithe is due (e.g. paid half → half the tithe)
 *   unpaid sale      → nothing yet ("waiting for payment")
 * Cancelled / returned orders are never counted.
 */
export const TITHE_RATE = 0.1;

export type SaleWithItems = Sale & { sale_items: SaleItem[] };

export interface SaleTithe {
  sale: SaleWithItems;
  revenue: number;      // items after all discounts (no delivery)
  cost: number;         // product cost
  profit: number;
  total: number;        // what the customer pays (incl. delivery)
  receivedShare: number; // 0…1
  tithe: number;        // 10% of profit (full)
  titheDue: number;     // tithe on the money received so far
  tithePending: number; // tithe on money not received yet
  missingCost: boolean; // some products had no cost entered
}

export const countsForTithe = (s: Sale) => !['cancelled', 'returned'].includes(s.order_status);

export function saleTithe(s: SaleWithItems): SaleTithe {
  const items = s.sale_items ?? [];
  const lines = items.reduce((a, i) => a + num(i.quantity) * num(i.unit_price) - num(i.discount_amount), 0);
  const revenue = lines - num(s.discount_amount);
  const cost = items.reduce((a, i) => a + num(i.quantity) * num(i.unit_cost), 0);
  const profit = revenue - cost;
  const total = revenue + num(s.delivery_fee);
  const receivedShare = s.payment_status === 'paid' ? 1 : total > 0 ? Math.min(1, Math.max(0, num(s.amount_paid) / total)) : 0;
  const tithe = round(Math.max(0, profit) * TITHE_RATE);
  const titheDue = round(tithe * receivedShare);
  return {
    sale: s, revenue, cost, profit, total, receivedShare, tithe, titheDue, tithePending: round(tithe - titheDue),
    missingCost: items.some((i) => i.product_id && !num(i.unit_cost)),
  };
}

export interface ProductTithe { key: string; name: string; qty: number; revenue: number; profit: number; tithe: number; titheDue: number }

/** Tithe per product (each sale's order discount is shared across its lines by value). */
export function tithesByProduct(rows: SaleTithe[]): ProductTithe[] {
  const m = new Map<string, ProductTithe>();
  for (const r of rows) {
    const items = r.sale.sale_items ?? [];
    const linesTotal = items.reduce((a, i) => a + num(i.quantity) * num(i.unit_price) - num(i.discount_amount), 0);
    for (const i of items) {
      const lineNet = num(i.quantity) * num(i.unit_price) - num(i.discount_amount);
      const share = linesTotal > 0 ? lineNet / linesTotal : 0;
      const revenue = lineNet - num(r.sale.discount_amount) * share;
      const profit = revenue - num(i.quantity) * num(i.unit_cost);
      const t = Math.max(0, profit) * TITHE_RATE;
      const key = i.product_id ?? `custom:${i.description.toLowerCase()}`;
      const p = m.get(key) ?? { key, name: i.description, qty: 0, revenue: 0, profit: 0, tithe: 0, titheDue: 0 };
      p.qty += num(i.quantity); p.revenue += revenue; p.profit += profit; p.tithe += t; p.titheDue += t * r.receivedShare;
      m.set(key, p);
    }
  }
  return [...m.values()].map((p) => ({ ...p, tithe: round(p.tithe), titheDue: round(p.titheDue) })).sort((a, b) => b.tithe - a.tithe);
}

const round = (n: number) => Math.round(n * 100) / 100;
