import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X, Share2, Check, Camera, ArrowRight, MessageCircle } from 'lucide-react';
import { InstagramIcon as Instagram } from '../components/SocialIcons';
import { mediaUrl } from '../lib/storage';
import { whatsappLink } from '../lib/brand';
import type { PublicWallPhoto } from '../lib/types';

/** Gold corner accents around the photo. */
const Corners = () => (
  <>{['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((c) => (
    <span key={c} className={`pointer-events-none absolute h-6 w-6 border-gold/80 ${c}`} aria-hidden />
  ))}</>
);

/**
 * Full-screen photo viewer for the Wear the Word wall. Rendered straight onto the page body
 * so it is always centred on the screen (page animations can't push it down).
 */
export function WallViewer({ list, index, onIndex, onClose }: { list: PublicWallPhoto[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const cur = list[index];
  const [copied, setCopied] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const go = (d: number) => onIndex((index + d + list.length) % list.length);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  });
  // load the next and previous photos in advance so swiping feels instant
  useEffect(() => { for (const d of [1, -1]) { const p = list[(index + d + list.length) % list.length]; if (p) new Image().src = mediaUrl(p.image_path); } }, [index, list]);
  useEffect(() => { thumbs.current?.querySelector<HTMLElement>(`[data-i="${index}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); setCopied(false); }, [index]);

  async function share() {
    const url = `${location.origin}${location.pathname}#/wear-the-word?photo=${cur.id}`;
    const text = `${cur.name ? `${cur.name} wearing` : 'Wearing'} VANGELUX${cur.caption ? ` — “${cur.caption}”` : ''}`;
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) { try { await nav.share({ title: 'Wear the Word · VANGELUX', text, url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { /* ignore */ }
  }

  if (!cur) return null;
  const handle = cur.instagram?.replace(/^@/, '');
  return createPortal(
    <div className="wall-viewer fixed inset-0 z-[90] overflow-y-auto overscroll-contain bg-black" role="dialog" aria-modal aria-label="Customer photo"
      onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
      onTouchEnd={(e) => { const t = touch.current; touch.current = null; if (!t) return; const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1); }}>
      {/* soft glow taken from the photo itself */}
      <div className="pointer-events-none fixed inset-0" aria-hidden>
        <img key={cur.id} src={mediaUrl(cur.image_path)} alt="" className="wall-ambient h-full w-full scale-125 object-cover opacity-40 blur-3xl" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/60 to-black/90" />
      </div>
      <div className="fixed inset-0" onClick={onClose} aria-hidden />

      <div className="pointer-events-none relative mx-auto flex min-h-full max-w-6xl flex-col px-4 pb-6 pt-4 sm:px-8 md:px-20">
        {/* top bar */}
        <div className="pointer-events-auto flex items-center justify-between">
          <p className="font-display text-[10px] tracking-[0.4em] text-gold">WEAR THE WORD <span className="ml-2 text-neutral-500">{String(index + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}</span></p>
          <button onClick={onClose} className="flex items-center gap-2 rounded-full border border-white/15 bg-black/40 px-3 py-1.5 font-display text-[10px] tracking-[0.25em] text-ivory backdrop-blur transition hover:border-gold hover:text-gold" aria-label="Close">
            CLOSE <X className="h-4 w-4" />
          </button>
        </div>

        {/* photo + story */}
        <div className="flex flex-1 items-center justify-center py-5">
          <div className="pointer-events-auto grid w-full items-center gap-6 md:grid-cols-[minmax(0,1fr)_320px] md:gap-10">
            <div className="relative flex justify-center">
              {list.length > 1 && <button onClick={() => go(-1)} className="fixed left-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-white/15 bg-black/50 p-3 text-ivory backdrop-blur transition hover:border-gold hover:text-gold md:block xl:left-8" aria-label="Previous photo"><ChevronLeft className="h-6 w-6" /></button>}
              <figure key={cur.id} className="wall-photo relative p-2">
                <Corners />
                <img src={mediaUrl(cur.image_path)} alt={cur.caption || `${cur.name ?? 'Customer'} wearing VANGELUX`}
                  className="max-h-[58svh] w-auto rounded-sm object-contain shadow-[0_30px_80px_-20px_rgba(201,162,74,0.35)] md:max-h-[76svh]" />
              </figure>
              {list.length > 1 && <button onClick={() => go(1)} className="fixed right-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-white/15 bg-black/50 p-3 text-ivory backdrop-blur transition hover:border-gold hover:text-gold md:block xl:right-8" aria-label="Next photo"><ChevronRight className="h-6 w-6" /></button>}
            </div>

            <aside key={`info-${cur.id}`} className="wall-info text-center md:text-left">
              <span className="font-display text-5xl leading-none text-gold/40" aria-hidden>“</span>
              <p className="-mt-3 font-display text-xl leading-snug tracking-wide text-ivory sm:text-2xl">{cur.caption || 'Wearing the Word.'}</p>
              <div className="gold-rule mx-auto my-5 w-16 md:mx-0" />
              <p className="font-display text-xs tracking-[0.35em] text-gold">{(cur.name || 'VANGELUX FAMILY').toUpperCase()}</p>
              {handle && <a href={`https://instagram.com/${handle}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-xs text-neutral-400 transition hover:text-gold"><Instagram className="h-3.5 w-3.5" /> @{handle}</a>}

              {cur.product_name && cur.product_id && (
                <div className="mt-6 rounded-xl border border-gold/25 bg-black/40 p-4 text-left backdrop-blur">
                  <p className="text-[10px] tracking-[0.3em] text-neutral-500">WEARING</p>
                  <p className="mt-1 font-display tracking-wide text-ivory">{cur.product_name}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link to={`/product/${cur.product_id}`} onClick={onClose} className="btn-sweep inline-flex items-center gap-1.5 rounded-full bg-gold px-4 py-2 font-display text-[10px] tracking-[0.2em] text-ink">GET THIS LOOK <ArrowRight className="h-3.5 w-3.5" /></Link>
                    <a href={whatsappLink(`Hi VANGELUX! I saw ${cur.name ? `${cur.name}'s` : 'a'} photo on the Wear the Word wall and I'd like the "${cur.product_name}".`)} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 font-display text-[10px] tracking-[0.2em] text-ivory transition hover:border-gold hover:text-gold"><MessageCircle className="h-3.5 w-3.5" /> ORDER</a>
                  </div>
                </div>
              )}

              <div className="mt-5 flex flex-wrap justify-center gap-2 md:justify-start">
                <button onClick={share} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 font-display text-[10px] tracking-[0.2em] text-neutral-300 transition hover:border-gold hover:text-gold">
                  {copied ? <><Check className="h-3.5 w-3.5 text-gold" /> LINK COPIED</> : <><Share2 className="h-3.5 w-3.5" /> SHARE</>}
                </button>
                <a href={whatsappLink("Hi VANGELUX! Here's my photo wearing VANGELUX 🙌 You can share it on the Wear the Word wall.")} target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 font-display text-[10px] tracking-[0.2em] text-neutral-300 transition hover:border-gold hover:text-gold"><Camera className="h-3.5 w-3.5" /> ADD YOURS</a>
              </div>
              {list.length > 1 && <p className="mt-5 text-[10px] tracking-[0.25em] text-neutral-600 md:hidden">SWIPE FOR MORE ←→</p>}
            </aside>
          </div>
        </div>

        {/* thumbnails */}
        {list.length > 1 && (
          <div ref={thumbs} className="no-scrollbar pointer-events-auto mx-auto flex max-w-full gap-2 overflow-x-auto px-1 py-1">
            {list.map((p, i) => (
              <button key={p.id} data-i={i} onClick={() => onIndex(i)} aria-label={`Photo ${i + 1}`}
                className={`shrink-0 overflow-hidden rounded-sm transition ${i === index ? 'opacity-100 ring-2 ring-gold' : 'opacity-40 ring-1 ring-white/10 hover:opacity-80'}`}>
                <img src={mediaUrl(p.image_path)} alt="" className="h-14 w-11 object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
