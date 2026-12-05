import { useEffect, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, X, Bell, Check, Loader2, Share2, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { InstagramIcon as Instagram } from '../components/SocialIcons';
import { mediaUrl } from '../lib/storage';
import { whatsappLink, useSite } from '../lib/brand';
import { downloadVcard } from '../lib/vcard';
import type { PublicWallPhoto } from '../lib/types';
import { delay } from './motion';
import { makeVerseImage, shareOrDownload } from './verseImage';

/* ---------------- Wear the Word: customer photo wall ---------------- */

export const shareWallLink = () => whatsappLink("Hi VANGELUX! Here's my photo wearing VANGELUX 🙌 You can share it on the Wear the Word wall.");

export function ShareYourPhotoButton({ solid }: { solid?: boolean }) {
  return (
    <a href={shareWallLink()} target="_blank" rel="noreferrer"
      className={`btn-sweep inline-flex items-center gap-2 rounded-full px-6 py-3 font-display text-xs tracking-[0.25em] transition ${solid ? 'bg-gold text-ink hover:bg-gold-light' : 'border border-gold text-gold hover:bg-gold hover:text-ink'}`}>
      <Camera className="h-4 w-4" /> SHARE YOUR PHOTO
    </a>
  );
}

/** Grid of customer photos with a full-screen viewer. `filters` adds product chips (used on the Wear the Word page). */
export function WallGallery({ photos, limit, filters }: { photos: PublicWallPhoto[]; limit?: number; filters?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const [only, setOnly] = useState('');
  const products = [...new Set(photos.map((p) => p.product_name).filter(Boolean))] as string[];
  let list = only ? photos.filter((p) => p.product_name === only) : photos;
  if (limit) list = list.slice(0, limit);
  const go = (d: number) => setOpen((i) => (i === null ? i : (i + d + list.length) % list.length));

  useEffect(() => {
    if (open === null) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  });

  const cur = open !== null ? list[open] : null;
  return (
    <>
      {filters && products.length > 0 && (
        <div className="no-scrollbar mb-8 flex gap-2 overflow-x-auto pb-1 md:justify-center">
          {['', ...products].map((n) => (
            <button key={n || 'all'} onClick={() => setOnly(n)} className={`shrink-0 rounded-full border px-4 py-2 font-display text-[11px] tracking-[0.2em] transition ${only === n ? 'border-gold bg-gold text-ink' : 'border-white/15 text-neutral-300 hover:border-gold hover:text-gold'}`}>{(n || 'All photos').toUpperCase()}</button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((p, i) => (
          <button key={p.id} data-reveal style={delay((i % 4) * 90)} onClick={() => setOpen(i)}
            className="wall-card group relative block w-full overflow-hidden rounded-md ring-1 ring-gold/15 focus:outline-none focus-visible:ring-gold">
            <img src={mediaUrl(p.image_path)} alt={p.caption || `${p.name ?? 'Customer'} wearing VANGELUX`} loading="lazy"
              className="aspect-[4/5] w-full object-cover transition duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/10 to-transparent p-3 text-left opacity-90 transition group-hover:opacity-100">
              {p.caption && <p className="line-clamp-2 translate-y-1 text-xs italic text-ivory/90 transition group-hover:translate-y-0">“{p.caption}”</p>}
              <p className="mt-1 font-display text-[10px] tracking-[0.25em] text-gold">{(p.name || 'VANGELUX FAMILY').toUpperCase()}</p>
            </div>
          </button>
        ))}
      </div>

      {cur && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm" onClick={() => setOpen(null)} role="dialog" aria-modal>
          <button className="absolute right-4 top-4 rounded-full p-2 text-ivory hover:text-gold" aria-label="Close"><X className="h-6 w-6" /></button>
          {list.length > 1 && <>
            <button onClick={(e) => { e.stopPropagation(); go(-1); }} className="absolute left-2 rounded-full bg-black/50 p-2 text-ivory hover:text-gold sm:left-6" aria-label="Previous"><ChevronLeft className="h-7 w-7" /></button>
            <button onClick={(e) => { e.stopPropagation(); go(1); }} className="absolute right-2 rounded-full bg-black/50 p-2 text-ivory hover:text-gold sm:right-6" aria-label="Next"><ChevronRight className="h-7 w-7" /></button>
          </>}
          <figure key={open} className="wall-zoom max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <img src={mediaUrl(cur.image_path)} alt="" className="max-h-[78vh] w-auto rounded-md object-contain ring-1 ring-gold/30" />
            <figcaption className="mt-3 text-center">
              {cur.caption && <p className="text-sm italic text-ivory">“{cur.caption}”</p>}
              <p className="mt-1 font-display text-xs tracking-[0.25em] text-gold">
                {(cur.name || 'VANGELUX FAMILY').toUpperCase()}
                {cur.product_name && <span className="text-neutral-400"> · {cur.product_name}</span>}
              </p>
              {cur.instagram && (
                <a href={`https://instagram.com/${cur.instagram.replace(/^@/, '')}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-gold">
                  <Instagram className="h-3.5 w-3.5" /> @{cur.instagram.replace(/^@/, '')}
                </a>
              )}
              <p className="mt-2 text-[10px] tracking-[0.3em] text-neutral-600">{(open ?? 0) + 1} / {list.length}</p>
            </figcaption>
          </figure>
        </div>
      )}
    </>
  );
}

/** Shown instead of the grid until the first photo is added. */
export function WallInvite() {
  return (
    <div data-reveal className="mx-auto max-w-md rounded-xl border border-gold/20 bg-black/30 p-8 text-center">
      <Camera className="mx-auto h-8 w-8 text-gold" />
      <p className="mt-3 text-sm text-neutral-300">Be the first on the wall. Send us a photo of you in your VANGELUX piece.</p>
      <div className="mt-5"><ShareYourPhotoButton /></div>
    </div>
  );
}

/* ---------------- Drop alerts sign-up ---------------- */

export function DropAlertsSignup({ bare }: { bare?: boolean } = {}) {
  const site = useSite();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'done'>('idle');
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    if (phone.replace(/\D/g, '').length < 9) return setErr('Please enter your WhatsApp number');
    setState('saving');
    const { error } = await supabase.rpc('join_drop_alerts', { p_name: name, p_phone: phone, p_source: 'website' });
    if (error) { setState('idle'); return setErr(/valid|Too many/.test(error.message) ? error.message.replace(/^.*?(Please|Too many)/, '$1') : 'Sorry, something went wrong. Please try again.'); }
    setState('done');
  }

  const saveUs = () => downloadVcard([{ name: 'VANGELUX', org: 'VANGELUX', phone: site.whatsappNumber, email: site.email, url: location.origin + location.pathname }], 'VANGELUX.vcf');

  return (
    <section id="drop-alerts" className={bare ? '' : 'border-t border-gold/15 bg-charcoal/40'}>
      <div className={bare ? 'text-center' : 'mx-auto max-w-3xl px-5 py-20 text-center'}>
        {!bare && <div data-reveal>
          <Bell className="mx-auto h-7 w-7 text-gold" />
          <p className="mt-4 font-display text-xs tracking-[0.45em] text-gold">BE FIRST TO KNOW</p>
          <h2 className="mt-3 font-display text-2xl tracking-wide sm:text-3xl">New drops, straight to your WhatsApp.</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-neutral-400">Early access to limited drops and pre-orders. No spam — only when something new is coming.</p>
        </div>}
        {state === 'done' ? (
          <div className="wall-zoom mx-auto mt-8 max-w-md rounded-xl border border-gold/30 bg-black/40 p-6">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gold text-ink"><Check className="h-6 w-6" /></div>
            <p className="mt-4 font-display tracking-wide text-ivory">You're on the list{name.trim() ? `, ${name.trim().split(' ')[0]}` : ''}!</p>
            <p className="mt-2 text-sm text-neutral-400">One last step: <b className="text-ivory">save our number</b> ({site.whatsappDisplay}) so our WhatsApp messages reach you.</p>
            <button onClick={saveUs} className="btn-sweep mt-5 inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 font-display text-xs tracking-[0.2em] text-ink">
              <UserPlus className="h-4 w-4" /> SAVE VANGELUX CONTACT
            </button>
          </div>
        ) : (
          <form data-reveal style={delay(150)} onSubmit={submit} className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="given-name" maxLength={60}
              className="min-w-0 flex-1 rounded-full border border-white/15 bg-black/40 px-5 py-3 text-sm text-ivory placeholder:text-neutral-500 focus:border-gold focus:outline-none" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="WhatsApp number (07X…)" inputMode="tel" autoComplete="tel" maxLength={20}
              className="min-w-0 flex-1 rounded-full border border-white/15 bg-black/40 px-5 py-3 text-sm text-ivory placeholder:text-neutral-500 focus:border-gold focus:outline-none" />
            <button disabled={state === 'saving'} className="btn-sweep inline-flex items-center justify-center gap-2 rounded-full bg-gold px-6 py-3 font-display text-xs tracking-[0.2em] text-ink disabled:opacity-60">
              {state === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />} NOTIFY ME
            </button>
          </form>
        )}
        {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
      </div>
    </section>
  );
}

/* ---------------- Verse of the day → Story picture ---------------- */

export function VerseShareButton({ verse, verseRef }: { verse: string; verseRef: string }) {
  const site = useSite();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function go() {
    setBusy(true); setMsg('');
    try {
      const blob = await makeVerseImage(verse, verseRef, site.instagramHandle || 'VANGELUX');
      const r = await shareOrDownload(blob, `VANGELUX-verse-${new Date().toISOString().slice(0, 10)}.png`, `“${verse}” — ${verseRef} · VANGELUX`);
      if (r === 'downloaded') setMsg('Saved — post it on your Story and tag ' + (site.instagramHandle || 'us') + ' 🙌');
    } catch { setMsg('Sorry, the picture could not be made on this device.'); }
    setBusy(false);
  }
  return (
    <div className="mt-8">
      <button onClick={go} disabled={busy} className="btn-sweep inline-flex items-center gap-2 rounded-full border border-gold/60 px-5 py-2.5 font-display text-[11px] tracking-[0.25em] text-gold transition hover:bg-gold hover:text-ink disabled:opacity-60">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />} SHARE TO YOUR STORY
      </button>
      {msg && <p className="mt-3 text-xs text-neutral-400">{msg}</p>}
    </div>
  );
}
