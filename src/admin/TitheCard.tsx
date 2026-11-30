import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HandHeart, ChevronRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { money0, num } from '../lib/format';
import { useLiveRefresh } from '../lib/useRealtime';
import { saleTithe, countsForTithe, type SaleWithItems } from '../lib/tithe';

/** Dashboard card: how much tithe is still to give. Hidden for staff who can't see tithe records. */
export function TitheCard() {
  const [state, setState] = useState<{ balance: number; pending: number } | null>(null);
  const load = useCallback(async () => {
    const [s, g] = await Promise.all([
      supabase.from('sales').select('*, sale_items(*)'),
      supabase.from('tithe_payments').select('amount'),
    ]);
    if (g.error) { setState(null); return; }
    const rows = ((s.data ?? []) as SaleWithItems[]).filter(countsForTithe).map(saleTithe);
    const due = rows.reduce((a, r) => a + r.titheDue, 0);
    const given = (g.data ?? []).reduce((a, x) => a + num(x.amount), 0);
    setState({ balance: due - given, pending: rows.reduce((a, r) => a + r.tithePending, 0) });
  }, []);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(['sales', 'sale_items', 'tithe_payments'], load);
  if (!state) return null;
  return (
    <Link to="/admin/tithe" className="mb-4 flex items-center gap-4 rounded-2xl border border-gold/40 bg-ink p-4 text-ivory transition hover:border-gold">
      <HandHeart className="h-8 w-8 shrink-0 text-gold" />
      <div className="flex-1">
        <p className="text-xs uppercase tracking-wider text-gold">Tithe to give (10% of profit)</p>
        <p className="text-xl font-semibold">{state.balance > 0.5 ? money0(state.balance) : 'All given ✓'}</p>
        {state.pending > 0.5 && <p className="text-[11px] text-neutral-400">+ {money0(state.pending)} when customers finish paying</p>}
      </div>
      <ChevronRight className="h-5 w-5 text-neutral-500" />
    </Link>
  );
}
