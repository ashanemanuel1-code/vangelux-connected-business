import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ticket, Plus, ScanLine, Search, Share2, Download, MessageCircle, Ban, Trash2, Undo2, Gift, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLiveRefresh } from '../lib/useRealtime';
import { money0, fmtDate } from '../lib/format';
import { useSite, whatsappLink } from '../lib/brand';
import { drawVoucher, canvasBlob, voucherUrl, type VoucherTheme } from '../lib/voucherImage';
import { shareOrDownload } from '../showroom/verseImage';
import { VoucherScanner } from '../components/VoucherScanner';
import type { GiftVoucher, VoucherRedemption } from '../lib/types';
import { Badge, Button, Card, Empty, Field, Modal, PageHeader, Spinner, useToast, errMsg, confirmDialog } from '../components/ui';
import { useAuth } from '../auth/AuthProvider';

const SQL_MSG = 'Run the latest database update (SQL) in Supabase to use gift vouchers.';
const needSql = (m: string) => /gift_vouchers|voucher|create_gift_vouchers/.test(m);
const PRESETS = [2500, 5000, 10000];
const MESSAGES = ['Merry Christmas! 🎄', 'Wear the Word this Christmas.', 'Happy Birthday! God bless you.', 'With love and prayers.'];
const THEMES: { k: VoucherTheme; label: string; sw: string }[] = [
  { k: 'christmas', label: 'Christmas', sw: 'linear-gradient(135deg,#0b0b0b 60%,#9e2a2b 60% 66%,#0b0b0b 66%)' },
  { k: 'classic', label: 'Classic black', sw: 'linear-gradient(135deg,#0b0b0b,#1b1b1b)' },
  { k: 'ivory', label: 'Ivory', sw: 'linear-gradient(135deg,#f4f1ea,#e9e2d2)' },
];
const in6m = () => { const d = new Date(); d.setMonth(d.getMonth() + 6); return d.toISOString().slice(0, 10); };

type VStatus = 'active' | 'used' | 'expired' | 'void';
export const voucherStatus = (v: GiftVoucher): VStatus =>
  v.status === 'void' ? 'void' : v.expires_on && v.expires_on < new Date().toISOString().slice(0, 10) ? 'expired' : Number(v.balance) <= 0 ? 'used' : 'active';
const TONE: Record<VStatus, string> = { active: 'bg-emerald-100 text-emerald-800', used: 'bg-neutral-200 text-neutral-600', expired: 'bg-amber-100 text-amber-800', void: 'bg-red-100 text-red-700' };
const LABEL: Record<VStatus, string> = { active: 'Active', used: 'Fully used', expired: 'Expired', void: 'Cancelled' };

type Draft = { amount: string; count: string; recipient: string; from: string; message: string; theme: VoucherTheme; expires: string; buyer: string; phone: string; price: string; note: string };

export default function Vouchers() {
  const toast = useToast();
  const site = useSite();
  const { staff } = useAuth();
  const canDelete = staff?.role === 'owner' || staff?.role === 'admin';
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState<GiftVoucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [show, setShow] = useState<'all' | VStatus>('all');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [preview, setPreview] = useState('');
  const [creating, setCreating] = useState(false);
  const [made, setMade] = useState<GiftVoucher[] | null>(null);
  const [open, setOpen] = useState<GiftVoucher | null>(null);
  const [scan, setScan] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('gift_vouchers').select('*').order('created_at', { ascending: false });
    if (error) toast('error', needSql(error.message) ? SQL_MSG : errMsg(error));
    setRows((data ?? []) as GiftVoucher[]); setLoading(false);
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(['gift_vouchers', 'voucher_redemptions'], load);

  // opened from a scanned QR (…/admin/vouchers?code=VGX-…)
  useEffect(() => {
    const code = params.get('code'); if (!code || loading) return;
    const v = rows.find((r) => r.code === code.toUpperCase());
    if (v) setOpen(v); else toast('error', `No voucher with code ${code}`);
    params.delete('code'); setParams(params, { replace: true });
  }, [params, rows, loading, setParams, toast]);

  // live preview while creating
  useEffect(() => {
    if (!draft) return;
    let gone = false;
    const t = setTimeout(async () => {
      const c = await drawVoucher({ code: 'VGX-XXXX-XXXX', amount: Number(draft.amount) || 0, recipient_name: draft.recipient, from_name: draft.from, message: draft.message, expires_on: draft.expires || null, theme: draft.theme }, { whatsapp: site.whatsappDisplay });
      if (!gone) setPreview(c.toDataURL('image/jpeg', 0.8));
    }, 250);
    return () => { gone = true; clearTimeout(t); };
  }, [draft, site.whatsappDisplay]);

  const stats = useMemo(() => {
    const act = rows.filter((v) => voucherStatus(v) === 'active');
    return {
      active: act.length, outstanding: act.reduce((a, v) => a + Number(v.balance), 0),
      used: rows.reduce((a, v) => a + (Number(v.amount) - Number(v.balance)), 0), sold: rows.filter((v) => v.status !== 'void').reduce((a, v) => a + Number(v.price_paid), 0),
    };
  }, [rows]);
  const shown = rows.filter((v) => (show === 'all' || voucherStatus(v) === show) &&
    (!q.trim() || `${v.code} ${v.recipient_name ?? ''} ${v.from_name ?? ''} ${v.buyer_name ?? ''} ${v.buyer_phone ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())));

  const newDraft = () => setDraft({ amount: '5000', count: '1', recipient: '', from: '', message: MESSAGES[0], theme: 'christmas', expires: in6m(), buyer: '', phone: '', price: '', note: '' });

  async function create() {
    if (!draft) return;
    const amount = Number(draft.amount), count = Math.floor(Number(draft.count) || 1);
    if (!(amount > 0)) return toast('error', 'Enter the voucher value');
    if (count < 1 || count > 100) return toast('error', 'Create between 1 and 100 at a time');
    setCreating(true);
    const { data, error } = await supabase.rpc('create_gift_vouchers', {
      p_count: count, p_amount: amount, p_recipient: draft.recipient, p_from: draft.from, p_message: draft.message,
      p_buyer_name: draft.buyer, p_buyer_phone: draft.phone, p_price_paid: draft.price === '' ? null : Number(draft.price),
      p_theme: draft.theme, p_expires_on: draft.expires || null, p_note: draft.note,
    });
    setCreating(false);
    if (error) return toast('error', needSql(error.message) ? SQL_MSG : errMsg(error));
    toast('ok', count > 1 ? `${count} vouchers created — each with its own code` : 'Voucher created');
    setDraft(null); setMade(data as GiftVoucher[]); load();
  }

  return (
    <div>
      <PageHeader title="Gift vouchers" subtitle="Virtual gift vouchers with their own code, QR code and barcode. Share them on WhatsApp, scan them when used."
        actions={<div className="flex gap-2"><Button variant="outline" onClick={() => setScan(true)}><ScanLine className="h-4 w-4" /> Scan</Button><Button variant="gold" onClick={newDraft}><Plus className="h-4 w-4" /> New voucher</Button></div>} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card><p className="text-xs text-neutral-500">Active vouchers</p><p className="mt-1 text-2xl font-semibold">{stats.active}</p></Card>
        <Card><p className="text-xs text-neutral-500">Still to be used</p><p className="mt-1 text-2xl font-semibold">{money0(stats.outstanding)}</p></Card>
        <Card><p className="text-xs text-neutral-500">Used so far</p><p className="mt-1 text-2xl font-semibold">{money0(stats.used)}</p></Card>
        <Card><p className="text-xs text-neutral-500">Money received for vouchers</p><p className="mt-1 text-2xl font-semibold">{money0(stats.sold)}</p></Card>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input className="field pl-9" placeholder="Search code, name or phone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {(['all', 'active', 'used', 'expired', 'void'] as const).map((s) => (
          <button key={s} onClick={() => setShow(s)} className={`rounded-full border px-3 py-1 text-sm ${show === s ? 'border-ink bg-ink text-ivory' : 'border-neutral-300 bg-white'}`}>
            {s === 'all' ? 'All' : LABEL[s]} ({s === 'all' ? rows.length : rows.filter((v) => voucherStatus(v) === s).length})
          </button>
        ))}
      </div>

      {loading ? <Spinner /> : rows.length === 0 ? (
        <Empty icon={<Ticket className="h-10 w-10" />} title="No gift vouchers yet" text="Create a voucher when someone buys one — it gets its own code, QR code and barcode, ready to send on WhatsApp."
          action={<Button variant="gold" onClick={newDraft}><Plus className="h-4 w-4" /> New voucher</Button>} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((v) => { const st = voucherStatus(v); const pct = Math.round((Number(v.balance) / Number(v.amount)) * 100); return (
            <button key={v.id} onClick={() => setOpen(v)} className="rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-gold">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-mono text-sm font-semibold tracking-wider">{v.code}</p><p className="mt-0.5 text-xs text-neutral-500">{v.recipient_name ? `For ${v.recipient_name}` : 'No name'}{v.from_name ? ` · from ${v.from_name}` : ''}</p></div>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[st]}`}>{LABEL[st]}</span>
              </div>
              <div className="mt-3 flex items-end justify-between"><p className="text-xl font-semibold">{money0(v.balance)}</p><p className="text-xs text-neutral-500">of {money0(v.amount)}</p></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} /></div>
              <p className="mt-2 text-[11px] text-neutral-400">Created {fmtDate(v.created_at)}{v.expires_on ? ` · valid until ${fmtDate(v.expires_on)}` : ''}</p>
            </button>
          ); })}
          {!shown.length && <p className="text-sm text-neutral-500">No vouchers match.</p>}
        </div>
      )}

      {/* create */}
      <Modal open={!!draft} onClose={() => setDraft(null)} title="New gift voucher"
        footer={<><Button variant="ghost" onClick={() => setDraft(null)}>Cancel</Button><Button variant="gold" loading={creating} onClick={create}><Gift className="h-4 w-4" /> Create {Number(draft?.count) > 1 ? `${draft?.count} vouchers` : 'voucher'}</Button></>}>
        {draft && <div className="space-y-4">
          {preview ? <img src={preview} alt="Voucher preview" className="w-full rounded-xl shadow ring-1 ring-black/10" /> : <div className="aspect-[9/5] rounded-xl bg-neutral-100" />}
          <p className="-mt-2 text-center text-[11px] text-neutral-400">Preview — the real code is created when you save</p>
          <div>
            <p className="field-label">Value *</p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => <button key={p} type="button" onClick={() => setDraft({ ...draft, amount: String(p) })} className={`rounded-full border px-4 py-1.5 text-sm ${Number(draft.amount) === p ? 'border-ink bg-ink text-ivory' : 'border-neutral-300'}`}>{money0(p)}</button>)}
              <input className="field w-36" inputMode="numeric" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value.replace(/[^\d.]/g, '') })} placeholder="Other amount" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="To (optional)"><input className="field" value={draft.recipient} onChange={(e) => setDraft({ ...draft, recipient: e.target.value })} placeholder="e.g. Amma" maxLength={40} /></Field>
            <Field label="From (optional)"><input className="field" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} placeholder="e.g. Kasun" maxLength={40} /></Field>
          </div>
          <Field label="Message (optional)">
            <textarea className="field min-h-16" value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} maxLength={120} />
            <div className="mt-1.5 flex flex-wrap gap-1.5">{MESSAGES.map((m) => <button key={m} type="button" onClick={() => setDraft({ ...draft, message: m })} className="rounded-full border border-dashed border-neutral-300 px-2.5 py-0.5 text-[11px] text-neutral-600 hover:border-gold">{m}</button>)}</div>
          </Field>
          <div>
            <p className="field-label">Design</p>
            <div className="flex flex-wrap gap-2">{THEMES.map((t) => (
              <button key={t.k} type="button" onClick={() => setDraft({ ...draft, theme: t.k })} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${draft.theme === t.k ? 'border-gold ring-2 ring-gold/30' : 'border-neutral-300'}`}>
                <span className="h-5 w-8 rounded ring-1 ring-black/10" style={{ background: t.sw }} />{t.label}</button>))}</div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Valid until" hint="Leave empty for no expiry"><input type="date" className="field" value={draft.expires} onChange={(e) => setDraft({ ...draft, expires: e.target.value })} /></Field>
            <Field label="How many?" hint="Each one gets a different code"><input className="field" inputMode="numeric" value={draft.count} onChange={(e) => setDraft({ ...draft, count: e.target.value.replace(/\D/g, '') })} /></Field>
          </div>
          <details className="rounded-xl border border-neutral-200 p-3 text-sm">
            <summary className="cursor-pointer font-semibold">Buyer details (optional)</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Bought by"><input className="field" value={draft.buyer} onChange={(e) => setDraft({ ...draft, buyer: e.target.value })} /></Field>
              <Field label="Buyer's WhatsApp"><input className="field" inputMode="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="07X…" /></Field>
              <Field label="Price paid (LKR)" hint="Leave empty if the same as the value"><input className="field" inputMode="numeric" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
              <Field label="Note"><input className="field" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="e.g. Paid by bank transfer" /></Field>
            </div>
          </details>
        </div>}
      </Modal>

      {/* just created */}
      <Modal open={!!made} onClose={() => setMade(null)} title={made && made.length > 1 ? `${made.length} vouchers created` : 'Voucher created 🎁'}
        footer={<Button variant="gold" onClick={() => setMade(null)}>Done</Button>}>
        {made && <div className="space-y-4">{made.map((v) => <VoucherShare key={v.id} v={v} compact={made.length > 1} />)}</div>}
      </Modal>

      {/* details / use */}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? open.code : ''}>
        {open && <VoucherDetail v={rows.find((r) => r.id === open.id) ?? open} canDelete={canDelete} onChanged={load} onClose={() => setOpen(null)} />}
      </Modal>

      {/* scan */}
      <Modal open={scan} onClose={() => setScan(false)} title="Scan a gift voucher">
        {scan && <VoucherScanner onCode={async (code) => {
          setScan(false);
          const local = rows.find((r) => r.code === code);
          if (local) return setOpen(local);
          const { data } = await supabase.from('gift_vouchers').select('*').eq('code', code).maybeSingle();
          if (data) setOpen(data as GiftVoucher); else toast('error', `No voucher with code ${code}`);
        }} />}
      </Modal>
    </div>
  );
}

/** Voucher picture with Share / Download / WhatsApp. */
function VoucherShare({ v, compact }: { v: GiftVoucher; compact?: boolean }) {
  const site = useSite();
  const [img, setImg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { let gone = false; drawVoucher(v, { whatsapp: site.whatsappDisplay }).then((c) => !gone && setImg(c.toDataURL('image/png'))); return () => { gone = true; }; }, [v, site.whatsappDisplay]);
  const text = `🎁 Your VANGELUX gift voucher${v.recipient_name ? ` for ${v.recipient_name}` : ''}: ${money0(v.amount)}\nCode: ${v.code}\nCheck your balance: ${voucherUrl(v.code)}`;
  async function share() {
    setBusy(true);
    try { const c = await drawVoucher(v, { whatsapp: site.whatsappDisplay }); await shareOrDownload(await canvasBlob(c), `VANGELUX-voucher-${v.code}.png`, text); } finally { setBusy(false); }
  }
  const phone = v.buyer_phone?.replace(/\D/g, '').replace(/^0/, '94');
  return (
    <div className={compact ? 'flex items-center gap-3 rounded-xl border border-neutral-200 p-2' : 'space-y-3'}>
      {img ? <img src={img} alt={`Voucher ${v.code}`} className={compact ? 'w-32 shrink-0 rounded-md' : 'w-full rounded-xl shadow ring-1 ring-black/10'} /> : <div className={compact ? 'h-[72px] w-32 rounded-md bg-neutral-100' : 'aspect-[9/5] rounded-xl bg-neutral-100'} />}
      <div className={compact ? 'min-w-0 flex-1' : ''}>
        {compact && <p className="font-mono text-sm font-semibold">{v.code}</p>}
        <div className="mt-1 flex flex-wrap gap-2">
          <Button variant="gold" onClick={share} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />} Share</Button>
          {img && <a href={img} download={`VANGELUX-voucher-${v.code}.png`} className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 px-3 py-2 text-sm font-semibold"><Download className="h-4 w-4" /> Download</a>}
          {phone && <a href={whatsappLink(text, phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 px-3 py-2 text-sm font-semibold text-green-700"><MessageCircle className="h-4 w-4" /> WhatsApp buyer</a>}
        </div>
      </div>
    </div>
  );
}

type SaleOpt = { id: string; invoice_number: string; customer_name: string | null; amount_paid: number; payment_status: string; due: number };

function VoucherDetail({ v, canDelete, onChanged, onClose }: { v: GiftVoucher; canDelete: boolean; onChanged: () => void; onClose: () => void }) {
  const toast = useToast();
  const st = voucherStatus(v);
  const [uses, setUses] = useState<VoucherRedemption[]>([]);
  const [sales, setSales] = useState<SaleOpt[]>([]);
  const [amount, setAmount] = useState('');
  const [saleId, setSaleId] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const loadUses = useCallback(async () => {
    const { data } = await supabase.from('voucher_redemptions').select('*').eq('voucher_id', v.id).order('created_at', { ascending: false });
    setUses((data ?? []) as VoucherRedemption[]);
  }, [v.id]);
  useEffect(() => { loadUses(); }, [loadUses, v.balance]);
  useEffect(() => {
    if (st !== 'active') return;
    supabase.from('sales').select('id,invoice_number,customer_name,amount_paid,payment_status,discount_amount,delivery_fee,order_status,sale_items(quantity,unit_price,discount_amount)')
      .in('payment_status', ['unpaid', 'partial']).neq('order_status', 'cancelled').order('created_at', { ascending: false }).limit(60)
      .then(({ data }) => setSales(((data ?? []) as unknown as (SaleOpt & { discount_amount: number; delivery_fee: number; sale_items: { quantity: number; unit_price: number; discount_amount: number }[] })[]).map((s) => {
        const total = s.sale_items.reduce((a, i) => a + i.quantity * i.unit_price - i.discount_amount, 0) - Number(s.discount_amount) + Number(s.delivery_fee);
        return { id: s.id, invoice_number: s.invoice_number, customer_name: s.customer_name, amount_paid: s.amount_paid, payment_status: s.payment_status, due: Math.max(0, total - Number(s.amount_paid)) };
      })));
    setAmount(String(Number(v.balance)));
  }, [st, v.balance]);

  function pickSale(id: string) {
    setSaleId(id);
    const s = sales.find((x) => x.id === id);
    if (s) setAmount(String(Math.min(Number(v.balance), s.due)));
  }
  async function redeem() {
    const a = Number(amount);
    if (!(a > 0)) return toast('error', 'Enter the amount to use');
    if (a > Number(v.balance)) return toast('error', `Only ${money0(v.balance)} is left`);
    setBusy(true);
    const { error } = await supabase.rpc('redeem_voucher', { p_code: v.code, p_amount: a, p_sale_id: saleId || null, p_note: note });
    setBusy(false);
    if (error) return toast('error', errMsg(error));
    toast('ok', `${money0(a)} used${saleId ? ' and added as a payment on the invoice' : ''}`); setNote(''); setSaleId(''); onChanged(); loadUses();
  }
  async function undo(r: VoucherRedemption) {
    if (!confirmDialog(`Undo this use of ${money0(r.amount)}? The money goes back on the voucher.${r.sale_id ? ' (The invoice payment is not changed — fix it in Sales if needed.)' : ''}`)) return;
    const { error } = await supabase.rpc('undo_voucher_redemption', { p_id: r.id });
    if (error) return toast('error', errMsg(error));
    toast('ok', 'Undone'); onChanged(); loadUses();
  }
  async function cancel() {
    if (!confirmDialog(`Cancel voucher ${v.code}? It can no longer be used.`)) return;
    const { error } = await supabase.from('gift_vouchers').update({ status: 'void' }).eq('id', v.id);
    if (error) return toast('error', errMsg(error));
    toast('ok', 'Voucher cancelled'); onChanged();
  }
  async function reactivate() {
    const { error } = await supabase.from('gift_vouchers').update({ status: 'active' }).eq('id', v.id);
    if (error) return toast('error', errMsg(error)); onChanged();
  }
  async function remove() {
    if (!confirmDialog(`Delete voucher ${v.code} for good?`)) return;
    const { error } = await supabase.from('gift_vouchers').delete().eq('id', v.id);
    if (error) return toast('error', errMsg(error));
    toast('ok', 'Deleted'); onClose(); onChanged();
  }

  return (
    <div className="space-y-5">
      <VoucherShare v={v} />
      <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><p className="text-xs text-neutral-500">Status</p><p className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[st]}`}>{LABEL[st]}</p></div>
        <div><p className="text-xs text-neutral-500">Left</p><p className="mt-1 font-semibold">{money0(v.balance)} <span className="font-normal text-neutral-400">/ {money0(v.amount)}</span></p></div>
        <div><p className="text-xs text-neutral-500">Valid until</p><p className="mt-1">{v.expires_on ? fmtDate(v.expires_on) : 'No expiry'}</p></div>
        <div><p className="text-xs text-neutral-500">Bought by</p><p className="mt-1">{v.buyer_name || '—'}{v.price_paid ? <span className="block text-xs text-neutral-500">paid {money0(v.price_paid)}</span> : null}</p></div>
      </div>
      {v.note && <p className="rounded-xl bg-neutral-50 p-3 text-sm text-neutral-600">{v.note}</p>}

      {st === 'active' && (
        <Card className="space-y-3">
          <p className="font-semibold">Use this voucher</p>
          <Field label="Add as payment on an order (optional)" hint="Picks the amount still due on that invoice">
            <select className="field" value={saleId} onChange={(e) => pickSale(e.target.value)}>
              <option value="">— Not linked to an invoice —</option>
              {sales.map((s) => <option key={s.id} value={s.id}>{s.invoice_number} · {s.customer_name || 'Customer'} · due {money0(s.due)}</option>)}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Amount to use (LKR)"><input className="field" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
            <Field label="Note (optional)"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. 2 tees, Christmas order" /></Field>
          </div>
          <Button variant="gold" loading={busy} onClick={redeem}><Ticket className="h-4 w-4" /> Use {amount ? money0(Number(amount)) : ''}</Button>
        </Card>
      )}

      <div>
        <p className="mb-2 text-sm font-semibold">History</p>
        <ul className="space-y-1.5 text-sm">
          <li className="flex justify-between rounded-lg bg-neutral-50 px-3 py-2"><span>Created</span><span className="text-neutral-500">{fmtDate(v.created_at)} · {money0(v.amount)}</span></li>
          {uses.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2">
              <span>Used {money0(r.amount)}{r.note ? <span className="text-neutral-500"> · {r.note}</span> : null}</span>
              <span className="flex items-center gap-3 text-neutral-500">{fmtDate(r.created_at)}<button onClick={() => undo(r)} className="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark"><Undo2 className="h-3.5 w-3.5" /> Undo</button></span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-neutral-100 pt-4">
        {v.status === 'active' ? <Button variant="outline" onClick={cancel}><Ban className="h-4 w-4" /> Cancel voucher</Button> : <Button variant="outline" onClick={reactivate}>Reactivate</Button>}
        {canDelete && !uses.length && <Button variant="ghost" onClick={remove}><Trash2 className="h-4 w-4" /> Delete</Button>}
        <Badge tone="draft">{v.theme}</Badge>
      </div>
    </div>
  );
}
