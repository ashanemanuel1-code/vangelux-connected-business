import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HandHeart, Plus, Download, CheckCircle2, Trash2, Info } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { money, fmtDate, today, num } from '../lib/format';
import { exportRows } from '../lib/excel';
import { useLiveRefresh } from '../lib/useRealtime';
import { saleTithe, tithesByProduct, countsForTithe, TITHE_RATE, type SaleWithItems } from '../lib/tithe';
import { Badge, Button, Card, Empty, Field, Modal, PageHeader, Spinner, useToast, errMsg, confirmDialog } from '../components/ui';

type Given = { id: string; given_on: string; amount: number; given_to: string | null; note: string | null };
type Tab = 'sales' | 'products' | 'months' | 'given';

export default function Tithe() {
  const toast = useToast();
  const [sales, setSales] = useState<SaleWithItems[]>([]);
  const [given, setGiven] = useState<Given[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('sales');
  const [form, setForm] = useState<{ amount: number; given_on: string; given_to: string; note: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [noAccess, setNoAccess] = useState(false);

  const load = useCallback(async () => {
    const [s, g] = await Promise.all([
      supabase.from('sales').select('*, sale_items(*)').order('sale_date', { ascending: false }),
      supabase.from('tithe_payments').select('*').order('given_on', { ascending: false }),
    ]);
    if (g.error) { if (/permission|tithe_payments/.test(g.error.message)) setNoAccess(true); }
    setSales(((s.data ?? []) as SaleWithItems[]).filter(countsForTithe));
    setGiven((g.data ?? []) as Given[]);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(['sales', 'sale_items', 'tithe_payments'], load);

  const rows = useMemo(() => sales.map(saleTithe), [sales]);
  const products = useMemo(() => tithesByProduct(rows), [rows]);
  const earned = rows.reduce((a, r) => a + r.titheDue, 0);
  const pending = rows.reduce((a, r) => a + r.tithePending, 0);
  const totalGiven = given.reduce((a, g) => a + num(g.amount), 0);
  const balance = Math.round((earned - totalGiven) * 100) / 100;
  const missingCost = rows.filter((r) => r.missingCost).length;

  const months = useMemo(() => {
    const m = new Map<string, { profit: number; due: number; given: number }>();
    rows.forEach((r) => { const k = r.sale.sale_date.slice(0, 7); const x = m.get(k) ?? { profit: 0, due: 0, given: 0 }; x.profit += r.profit; x.due += r.titheDue; m.set(k, x); });
    given.forEach((g) => { const k = g.given_on.slice(0, 7); const x = m.get(k) ?? { profit: 0, due: 0, given: 0 }; x.given += num(g.amount); m.set(k, x); });
    let running = 0;
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => { running += v.due - v.given; return { month: k, ...v, balance: running }; }).reverse();
  }, [rows, given]);

  async function markReceived(r: (typeof rows)[number]) {
    if (!confirmDialog(`Mark ${r.sale.invoice_number} as fully paid (${money(r.total)} received)?`)) return;
    setBusyId(r.sale.id);
    const { error } = await supabase.from('sales').update({ payment_status: 'paid', amount_paid: r.total }).eq('id', r.sale.id);
    setBusyId('');
    if (error) return toast('error', errMsg(error));
    toast('ok', `Received — tithe of ${money(r.tithe)} added to “to give”`); load();
  }

  async function saveGiven() {
    if (!form) return;
    if (!(num(form.amount) > 0)) return toast('error', 'Enter the amount you gave');
    setSaving(true);
    const { error } = await supabase.from('tithe_payments').insert({ amount: num(form.amount), given_on: form.given_on, given_to: form.given_to.trim() || null, note: form.note.trim() || null });
    setSaving(false);
    if (error) return toast('error', /tithe_payments/.test(error.message) ? 'Run the latest database update (SQL) in Supabase first.' : errMsg(error));
    try { localStorage.setItem('vgx-tithe-to', form.given_to.trim()); } catch { /* ignore */ }
    toast('ok', 'Tithe recorded. God bless!'); setForm(null); load();
  }

  async function removeGiven(g: Given) {
    if (!confirmDialog(`Delete the tithe record of ${money(g.amount)} on ${fmtDate(g.given_on)}?`)) return;
    const { error } = await supabase.from('tithe_payments').delete().eq('id', g.id);
    if (error) return toast('error', errMsg(error));
    load();
  }

  const exportAll = () => exportRows(rows.map((r) => ({
    Date: r.sale.sale_date, Invoice: r.sale.invoice_number, Customer: r.sale.customer_name ?? '', 'Sale (items, after discounts)': r.revenue, 'Product cost': r.cost,
    Profit: r.profit, 'Tithe 10%': r.tithe, 'Received %': Math.round(r.receivedShare * 100), 'Tithe due now': r.titheDue, 'Waiting for payment': r.tithePending,
  })), 'vangelux-tithe.xlsx', 'Tithe');

  if (loading) return <Spinner />;

  return (
    <div>
      <PageHeader title="Tithe" subtitle={`${TITHE_RATE * 100}% of the profit on every sale you've been paid for. Record each time you give, and see what is still to give.`}
        actions={<>
          <Button variant="outline" onClick={exportAll} disabled={!rows.length}><Download className="h-4 w-4" /> Excel</Button>
          <Button variant="gold" onClick={() => setForm({ amount: Math.max(0, balance), given_on: today(), given_to: (() => { try { return localStorage.getItem('vgx-tithe-to') ?? ''; } catch { return ''; } })(), note: '' })} disabled={noAccess}><Plus className="h-4 w-4" /> Record tithe given</Button></>} />

      {noAccess && <Card className="mb-4 border-amber-300 bg-amber-50"><p className="text-sm text-amber-900">Run the latest database update (SQL) in Supabase to record tithes. Only the owner or an admin can see tithe records.</p></Card>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="!border-gold/50 !bg-ink !text-ivory"><p className="text-xs uppercase tracking-wider text-gold">Still to give</p><p className="mt-1 text-2xl font-semibold text-ivory">{money(Math.max(0, balance))}</p>{balance < 0 && <p className="text-[11px] text-emerald-300">You've given {money(-balance)} ahead</p>}</Card>
        <Card><p className="text-xs uppercase tracking-wider text-neutral-500">Tithe from money received</p><p className="mt-1 text-2xl font-semibold">{money(earned)}</p></Card>
        <Card><p className="text-xs uppercase tracking-wider text-neutral-500">Given so far</p><p className="mt-1 text-2xl font-semibold text-emerald-700">{money(totalGiven)}</p></Card>
        <Card><p className="text-xs uppercase tracking-wider text-neutral-500">Waiting for customer payments</p><p className="mt-1 text-2xl font-semibold text-amber-700">{money(pending)}</p><p className="text-[11px] text-neutral-500">becomes due when you're paid</p></Card>
      </div>

      {missingCost > 0 && (
        <p className="mb-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{missingCost} sale{missingCost === 1 ? ' has' : 's have'} products without a cost entered, so the whole price is counted as profit (a higher tithe). Add the costs in <Link to="/admin/products" className="font-semibold underline">Products</Link> for an exact figure.</span>
        </p>
      )}

      <div className="mb-3 flex gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1 text-sm">
        {([['sales', 'By sale'], ['products', 'By product'], ['months', 'Monthly plan'], ['given', `Given (${given.length})`]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`whitespace-nowrap rounded-lg px-4 py-2 ${tab === k ? 'bg-white font-semibold shadow-sm' : 'text-neutral-600'}`}>{l}</button>
        ))}
      </div>

      {tab === 'sales' && (rows.length === 0 ? <Empty icon={<HandHeart className="h-10 w-10" />} title="No sales yet" text="Tithe is worked out automatically from your sales." /> : (
        <Card className="divide-y divide-neutral-100 p-0 sm:p-0">
          {rows.map((r) => {
            const st = r.receivedShare >= 1 ? ['paid', 'Received'] : r.receivedShare > 0 ? ['partial', `${Math.round(r.receivedShare * 100)}% received`] : ['unpaid', 'Awaiting payment'];
            return (
              <div key={r.sale.id} className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
                <div className="min-w-44 flex-1">
                  <p className="font-medium">{r.sale.customer_name || 'Customer'} <span className="text-xs text-neutral-400">{r.sale.invoice_number}</span></p>
                  <p className="text-xs text-neutral-500">{fmtDate(r.sale.sale_date)} · sale {money(r.revenue)} · cost {money(r.cost)} · profit <b className={r.profit < 0 ? 'text-red-700' : ''}>{money(r.profit)}</b></p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">Tithe {money(r.tithe)}</p>
                  {r.receivedShare > 0 && r.receivedShare < 1 && <p className="text-[11px] text-neutral-500">{money(r.titheDue)} due now</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={st[0]}>{st[1]}</Badge>
                  {r.receivedShare < 1 && <Button variant="outline" className="py-1 text-xs" loading={busyId === r.sale.id} onClick={() => markReceived(r)}><CheckCircle2 className="h-4 w-4" /> Mark received</Button>}
                </div>
              </div>
            );
          })}
        </Card>
      ))}

      {tab === 'products' && (products.length === 0 ? <Empty title="No products sold yet" /> : (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500"><tr><th className="p-3">Product</th><th className="p-3 text-right">Sold</th><th className="p-3 text-right">Profit</th><th className="p-3 text-right">Tithe (10%)</th><th className="p-3 text-right">Due now</th></tr></thead>
            <tbody className="divide-y divide-neutral-100">
              {products.map((p) => <tr key={p.key}><td className="p-3 font-medium">{p.name}</td><td className="p-3 text-right">{p.qty}</td><td className="p-3 text-right">{money(p.profit)}</td><td className="p-3 text-right font-semibold">{money(p.tithe)}</td><td className="p-3 text-right">{money(p.titheDue)}</td></tr>)}
            </tbody>
          </table>
        </Card>
      ))}

      {tab === 'months' && (months.length === 0 ? <Empty title="Nothing yet" /> : (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500"><tr><th className="p-3">Month</th><th className="p-3 text-right">Profit</th><th className="p-3 text-right">Tithe due</th><th className="p-3 text-right">Given</th><th className="p-3 text-right">Still to give (running)</th></tr></thead>
            <tbody className="divide-y divide-neutral-100">
              {months.map((m) => (
                <tr key={m.month}>
                  <td className="p-3 font-medium">{new Date(m.month + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</td>
                  <td className="p-3 text-right">{money(m.profit)}</td><td className="p-3 text-right">{money(m.due)}</td>
                  <td className="p-3 text-right text-emerald-700">{m.given ? money(m.given) : '—'}</td>
                  <td className={`p-3 text-right font-semibold ${m.balance > 0.5 ? 'text-amber-700' : 'text-emerald-700'}`}>{m.balance > 0.5 ? money(m.balance) : 'Up to date ✓'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ))}

      {tab === 'given' && (given.length === 0 ? <Empty icon={<HandHeart className="h-10 w-10" />} title="No tithe recorded yet" text="Tap “Record tithe given” each time you give." /> : (
        <Card className="divide-y divide-neutral-100 p-0 sm:p-0">
          {given.map((g) => (
            <div key={g.id} className="flex items-center gap-3 p-3 sm:p-4">
              <HandHeart className="h-5 w-5 text-gold-dark" />
              <div className="flex-1"><p className="font-medium">{money(g.amount)}{g.given_to ? <span className="font-normal text-neutral-500"> · {g.given_to}</span> : ''}</p><p className="text-xs text-neutral-500">{fmtDate(g.given_on)}{g.note ? ` · ${g.note}` : ''}</p></div>
              <button onClick={() => removeGiven(g)} className="p-2 text-neutral-400 hover:text-red-700" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </Card>
      ))}

      <p className="mt-6 text-xs text-neutral-500">
        How it's worked out: profit = sale price after discounts − product cost (delivery fees aren't profit). Tithe is {TITHE_RATE * 100}% of that, due once the customer has paid (part payments count proportionally). Cancelled and returned orders are left out.
      </p>

      <Modal open={!!form} onClose={() => setForm(null)} title="Record tithe given"
        footer={<><Button variant="ghost" onClick={() => setForm(null)}>Cancel</Button><Button variant="gold" loading={saving} onClick={saveGiven}>Save</Button></>}>
        {form && <div className="space-y-4">
          <p className="rounded-xl bg-neutral-50 p-3 text-sm">Still to give: <b>{money(Math.max(0, balance))}</b></p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount given (LKR) *"><input className="field" type="number" min={0} inputMode="decimal" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></Field>
            <Field label="Date"><input className="field" type="date" value={form.given_on} onChange={(e) => setForm({ ...form, given_on: e.target.value })} /></Field>
          </div>
          <Field label="Given to (optional)"><input className="field" value={form.given_to} onChange={(e) => setForm({ ...form, given_to: e.target.value })} placeholder="e.g. House of Salem Church" /></Field>
          <Field label="Note (optional)"><input className="field" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. November tithe" /></Field>
        </div>}
      </Modal>
    </div>
  );
}
