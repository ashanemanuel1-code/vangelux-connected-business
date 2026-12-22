import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Share2, Download, Loader2, Gift, MessageCircle, Search, CheckCircle2, AlertTriangle, Sparkles, Ticket } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useSite, whatsappLink } from '../lib/brand';
import { money0 } from '../lib/format';
import type { VoucherCheck } from '../lib/types';
import { drawVoucher, canvasBlob, codeFromScan } from '../lib/voucherImage';
import { shareOrDownload } from './verseImage';
import { PageHero } from './Sections';
import { delay } from './motion';
import { drawCard, CARD_MESSAGES, CARD_VERSES, type CardDesign, type CardInput } from './christmasCard';

/* ====================== Christmas card maker ====================== */

const DESIGNS: { k: CardDesign; label: string; sw: string }[] = [
  { k: 'star', label: 'Golden star', sw: 'radial-gradient(circle at 50% 35%, #e7c873 0 12%, #0b0b0b 45%)' },
  { k: 'royal', label: 'Royal blue', sw: 'linear-gradient(135deg, #14307f 55%, #c8102e 55% 70%, #14307f 70%)' },
  { k: 'midnight', label: 'Silent night', sw: 'linear-gradient(#0e1730, #05070f)' },
  { k: 'ivory', label: 'Ivory tree', sw: 'linear-gradient(#f4f1ea, #e9e2d2)' },
];

export function ChristmasCardPage() {
  const [o, setO] = useState<CardInput>({ to: '', from: '', message: CARD_MESSAGES[0], verse: 'luke211', design: 'star', format: 'post' });
  const [img, setImg] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let gone = false;
    const t = setTimeout(() => drawCard(o).then((c) => !gone && setImg(c.toDataURL('image/jpeg', 0.85))), 200);
    return () => { gone = true; clearTimeout(t); };
  }, [o]);
  async function share() {
    setBusy(true); setMsg('');
    try {
      const c = await drawCard(o);
      const r = await shareOrDownload(await canvasBlob(c), `VANGELUX-Christmas-card${o.to ? '-' + o.to.replace(/\W+/g, '') : ''}.png`, 'Merry Christmas! 🎄 Make your own card at vangelux.com');
      if (r === 'downloaded') setMsg('Saved to your downloads — send it on WhatsApp or post it on your Story 🎄');
    } catch { setMsg('Sorry, the card could not be made on this device.'); }
    setBusy(false);
  }
  const set = (p: Partial<CardInput>) => setO((x) => ({ ...x, ...p }));
  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-xs transition ${on ? 'border-gold bg-gold text-ink' : 'border-white/15 text-neutral-300 hover:border-gold hover:text-gold'}`;
  return (
    <main>
      <PageHero crumb="Christmas card" eyebrow="MERRY CHRISTMAS" title="Make a Christmas card" text="Write a name and a message, pick a verse and a design — then send it on WhatsApp or share it on your Story. Free, made with VANGELUX." />
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 lg:grid-cols-[1fr_440px]">
        <div className="order-2 space-y-6 lg:order-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-1.5 block font-display text-[11px] tracking-[0.25em] text-gold">TO</span>
              <input value={o.to} onChange={(e) => set({ to: e.target.value })} maxLength={30} placeholder="e.g. Amma" className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-ivory placeholder:text-neutral-500 focus:border-gold focus:outline-none" /></label>
            <label className="block"><span className="mb-1.5 block font-display text-[11px] tracking-[0.25em] text-gold">FROM</span>
              <input value={o.from} onChange={(e) => set({ from: e.target.value })} maxLength={30} placeholder="Your name" className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-ivory placeholder:text-neutral-500 focus:border-gold focus:outline-none" /></label>
          </div>
          <div>
            <span className="mb-1.5 block font-display text-[11px] tracking-[0.25em] text-gold">MESSAGE</span>
            <textarea value={o.message} onChange={(e) => set({ message: e.target.value })} maxLength={160} rows={3} className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-ivory focus:border-gold focus:outline-none" />
            <div className="mt-2 flex flex-wrap gap-1.5">{CARD_MESSAGES.map((m) => <button key={m} onClick={() => set({ message: m })} className={chip(o.message === m)}>{m.length > 38 ? m.slice(0, 36) + '…' : m}</button>)}</div>
          </div>
          <div>
            <span className="mb-1.5 block font-display text-[11px] tracking-[0.25em] text-gold">VERSE</span>
            <div className="flex flex-wrap gap-1.5">{CARD_VERSES.map((v) => <button key={v.k} onClick={() => set({ verse: v.k })} className={chip(o.verse === v.k)}>{v.ref}</button>)}</div>
            <p className="mt-2 text-sm italic text-neutral-400">“{CARD_VERSES.find((v) => v.k === o.verse)?.text}”</p>
          </div>
          <div>
            <span className="mb-1.5 block font-display text-[11px] tracking-[0.25em] text-gold">DESIGN</span>
            <div className="flex flex-wrap gap-2">{DESIGNS.map((d) => (
              <button key={d.k} onClick={() => set({ design: d.k })} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${o.design === d.k ? 'border-gold text-gold' : 'border-white/15 text-neutral-300 hover:border-gold/50'}`}>
                <span className="h-7 w-7 rounded-md ring-1 ring-white/20" style={{ background: d.sw }} /> {d.label}</button>))}</div>
          </div>
          <div>
            <span className="mb-1.5 block font-display text-[11px] tracking-[0.25em] text-gold">SIZE</span>
            <div className="flex gap-2"><button onClick={() => set({ format: 'post' })} className={chip(o.format === 'post')}>Post / WhatsApp</button><button onClick={() => set({ format: 'story' })} className={chip(o.format === 'story')}>Story</button></div>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-6">
            <button onClick={share} disabled={busy} className="btn-sweep inline-flex items-center gap-2 rounded-full bg-gold px-7 py-3.5 font-display text-xs tracking-[0.25em] text-ink disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />} SHARE MY CARD</button>
            {img && <a href={img} download="VANGELUX-Christmas-card.jpg" className="inline-flex items-center gap-2 rounded-full border border-gold/50 px-5 py-3 font-display text-[11px] tracking-[0.2em] text-gold hover:bg-gold hover:text-ink"><Download className="h-4 w-4" /> DOWNLOAD</a>}
          </div>
          {msg && <p className="text-sm text-neutral-400">{msg}</p>}
          <div className="rounded-xl border border-gold/20 bg-black/30 p-5">
            <p className="flex items-center gap-2 font-display text-sm tracking-wide"><Gift className="h-4 w-4 text-gold" /> Looking for a gift too?</p>
            <p className="mt-1 text-sm text-neutral-400">Give a VANGELUX gift voucher — they choose their own design and size.</p>
            <div className="mt-3 flex flex-wrap gap-2"><Link to="/voucher" className="rounded-full border border-gold/50 px-4 py-2 font-display text-[10px] tracking-[0.2em] text-gold hover:bg-gold hover:text-ink">GIFT VOUCHERS</Link>
              <Link to="/shop" className="rounded-full border border-white/15 px-4 py-2 font-display text-[10px] tracking-[0.2em] text-neutral-300 hover:border-gold hover:text-gold">SHOP</Link></div>
          </div>
        </div>
        <div className="order-1 lg:order-2">
          <div className="lg:sticky lg:top-28">
            <div className={`card-preview mx-auto overflow-hidden rounded-md shadow-[0_30px_80px_-20px_rgba(201,162,74,0.35)] ring-1 ring-gold/30 ${o.format === 'story' ? 'max-w-[300px]' : 'max-w-[420px]'}`}>
              {img ? <img key={o.design + o.format} src={img} alt="Your Christmas card" className="block w-full" /> : <div className="aspect-[4/5] animate-pulse bg-white/5" />}
            </div>
            <p className="mt-3 text-center text-[11px] tracking-[0.25em] text-neutral-500">LIVE PREVIEW</p>
          </div>
        </div>
      </section>
    </main>
  );
}

/* ====================== Gift voucher page (QR codes open this) ====================== */

const STATUS: Record<string, { label: string; cls: string }> = {
  active: { label: 'Valid', cls: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30' },
  used: { label: 'Fully used', cls: 'bg-white/10 text-neutral-300 ring-white/20' },
  expired: { label: 'Expired', cls: 'bg-amber-500/15 text-amber-300 ring-amber-400/30' },
  void: { label: 'Cancelled', cls: 'bg-red-500/15 text-red-300 ring-red-400/30' },
};

export function VoucherPage() {
  const { code: raw } = useParams();
  const site = useSite();
  const nav = useNavigate();
  const code = raw ? codeFromScan(raw) : null;
  const [res, setRes] = useState<VoucherCheck | null>(null);
  const [img, setImg] = useState('');
  const [loading, setLoading] = useState(false);
  const [typed, setTyped] = useState('');
  const [staff, setStaff] = useState(false);

  useEffect(() => { supabase.auth.getSession().then(({ data }) => setStaff(!!data.session)); }, []);
  useEffect(() => {
    if (!code) { setRes(null); setImg(''); return; }
    setLoading(true);
    supabase.rpc('check_voucher', { p_code: code }).then(async ({ data, error }) => {
      const r = (error ? { found: false } : data) as VoucherCheck; setRes(r); setLoading(false);
      if (r.found) { const c = await drawVoucher({ code: r.code!, amount: Number(r.amount), recipient_name: r.recipient_name, from_name: r.from_name, message: r.message, expires_on: r.expires_on, theme: r.theme }, { whatsapp: site.whatsappDisplay }); setImg(c.toDataURL('image/jpeg', 0.85)); }
    });
  }, [code, site.whatsappDisplay]);

  function find(e: React.FormEvent) { e.preventDefault(); const c = codeFromScan(typed.replace(/\s/g, '')); if (c) nav(`/voucher/${c}`); }
  async function save() { const r = res!; const c = await drawVoucher({ code: r.code!, amount: Number(r.amount), recipient_name: r.recipient_name, from_name: r.from_name, message: r.message, expires_on: r.expires_on, theme: r.theme }, { whatsapp: site.whatsappDisplay }); await shareOrDownload(await canvasBlob(c), `VANGELUX-voucher-${r.code}.png`, `My VANGELUX gift voucher ${r.code}`); }

  const st = res?.found ? STATUS[res.status ?? 'active'] : null;
  return (
    <main>
      <PageHero crumb="Gift vouchers" eyebrow="GIFT VOUCHERS" title={code ? 'Your gift voucher' : 'Give the gift of VANGELUX'}
        text={code ? undefined : 'A VANGELUX gift voucher lets them choose their own design and size. Delivered instantly on WhatsApp — with its own code, QR code and barcode.'} />
      <section className="mx-auto max-w-5xl px-5 py-14">
        {code ? (
          loading ? <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-gold" /></div>
          : !res?.found ? (
            <div className="mx-auto max-w-md rounded-xl border border-white/10 bg-black/30 p-8 text-center">
              <AlertTriangle className="mx-auto h-8 w-8 text-amber-400" />
              <p className="mt-3 font-display tracking-wide">{res?.busy ? 'Too many checks right now' : 'We couldn’t find this voucher'}</p>
              <p className="mt-2 text-sm text-neutral-400">{res?.busy ? 'Please try again in a minute.' : <>Check the code <b className="font-mono text-ivory">{code}</b> and try again, or message us on WhatsApp.</>}</p>
              <a href={whatsappLink(`Hi VANGELUX! I have a question about voucher ${code}.`)} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white"><MessageCircle className="h-4 w-4" /> Ask on WhatsApp</a>
            </div>
          ) : (
            <div className="grid items-start gap-10 lg:grid-cols-[1.3fr_1fr]">
              <div className="voucher-in overflow-hidden rounded-xl shadow-[0_30px_80px_-20px_rgba(201,162,74,0.35)] ring-1 ring-gold/30">{img ? <img src={img} alt={`Voucher ${res.code}`} className="block w-full" /> : <div className="aspect-[9/5] animate-pulse bg-white/5" />}</div>
              <div className="space-y-5" data-reveal>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${st!.cls}`}>{res.status === 'active' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}{st!.label}</span>
                <div><p className="font-display text-[11px] tracking-[0.3em] text-neutral-500">BALANCE</p><p className="mt-1 font-display text-5xl tracking-wide text-gold-light">{money0(res.balance)}</p><p className="mt-1 text-sm text-neutral-400">of {money0(res.amount)}{res.expires_on ? ` · valid until ${new Date(res.expires_on + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</p></div>
                <p className="font-mono text-lg tracking-[0.2em] text-ivory">{res.code}</p>
                {res.status === 'active' && <>
                  <ol className="space-y-2 text-sm text-neutral-300">
                    <li><b className="text-gold">1.</b> Choose your design and size in the <Link to="/shop" className="text-gold underline-offset-2 hover:underline">shop</Link>.</li>
                    <li><b className="text-gold">2.</b> Order on WhatsApp and share your voucher code.</li>
                    <li><b className="text-gold">3.</b> Use it all at once, or keep the balance for next time.</li>
                  </ol>
                  <div className="flex flex-wrap gap-2">
                    <a href={whatsappLink(`Hi VANGELUX! I'd like to use my gift voucher ${res.code} (balance ${money0(res.balance)}).`)} target="_blank" rel="noreferrer" className="btn-sweep inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 font-display text-[11px] tracking-[0.2em] text-ink"><MessageCircle className="h-4 w-4" /> USE MY VOUCHER</a>
                    <button onClick={save} className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 font-display text-[11px] tracking-[0.2em] text-neutral-300 hover:border-gold hover:text-gold"><Download className="h-4 w-4" /> SAVE</button>
                  </div>
                </>}
                {staff && <Link to={`/admin/vouchers?code=${res.code}`} className="inline-flex items-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm font-semibold text-gold"><Ticket className="h-4 w-4" /> Open in admin to use this voucher</Link>}
              </div>
            </div>
          )
        ) : (
          <div className="grid gap-10 lg:grid-cols-2">
            <div className="rounded-xl border border-gold/25 bg-black/30 p-7" data-reveal>
              <Sparkles className="h-6 w-6 text-gold" />
              <p className="mt-4 font-display text-xl tracking-wide">Buy a gift voucher</p>
              <p className="mt-2 text-sm text-neutral-400">Pick a value, tell us who it's for and your message. We send a beautiful voucher with its own code straight to your WhatsApp — perfect for Christmas.</p>
              <div className="mt-5 flex flex-wrap gap-2">{[2500, 5000, 10000].map((a, i) => (
                <a key={a} data-reveal style={delay(i * 100)} href={whatsappLink(`Hi VANGELUX! I'd like to buy a ${money0(a)} gift voucher.\nFor: \nFrom: \nMessage: `)} target="_blank" rel="noreferrer"
                  className="rounded-xl border border-gold/40 px-5 py-4 text-center transition hover:bg-gold hover:text-ink"><span className="block font-display text-lg tracking-wide">{money0(a)}</span><span className="text-[10px] tracking-[0.2em] text-neutral-400">VOUCHER</span></a>))}</div>
              <a href={whatsappLink("Hi VANGELUX! I'd like to buy a gift voucher.\nValue: \nFor: \nFrom: \nMessage: ")} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold"><MessageCircle className="h-4 w-4" /> Another amount? Ask on WhatsApp</a>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-7" data-reveal style={delay(120)}>
              <Search className="h-6 w-6 text-gold" />
              <p className="mt-4 font-display text-xl tracking-wide">Check a voucher</p>
              <p className="mt-2 text-sm text-neutral-400">Scan the QR code on your voucher with your phone camera, or type the code here.</p>
              <form onSubmit={find} className="mt-5 flex gap-2">
                <input value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} placeholder="VGX-ABCD-2345" className="min-w-0 flex-1 rounded-full border border-white/15 bg-black/40 px-5 py-3 font-mono tracking-wider text-ivory placeholder:text-neutral-600 focus:border-gold focus:outline-none" />
                <button className="rounded-full bg-gold px-5 font-display text-[11px] tracking-[0.2em] text-ink">CHECK</button>
              </form>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
