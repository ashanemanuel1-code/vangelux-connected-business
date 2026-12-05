import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, MessageCircle, ExternalLink, ArrowRight, RotateCcw, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { mediaUrl } from '../../lib/storage';
import { asset, whatsappLink, type SiteContent } from '../../lib/brand';
import type { PublicCatalog, PublicProduct } from '../../lib/types';
import { reply, welcome, priceText, type BotLink, type BotReply, type BotState } from './engine';

type Msg = BotReply & { id: number; from: 'bot' | 'me' };

/** **bold**, _italic_ and line breaks. */
function Rich({ text }: { text: string }) {
  return <>{text.split('\n').map((line, i, all) => (
    <Fragment key={i}>
      {line.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((part, j) =>
        part.startsWith('**') ? <b key={j} className="font-semibold text-ivory">{part.slice(2, -2)}</b>
          : part.startsWith('_') && part.endsWith('_') && part.length > 2 ? <i key={j} className="text-neutral-300">{part.slice(1, -1)}</i> : <Fragment key={j}>{part}</Fragment>)}
      {i < all.length - 1 && <br />}
    </Fragment>
  ))}</>;
}

function ProductMini({ p, onNavigate }: { p: PublicProduct; onNavigate?: () => void }) {
  const img = (p.images.find((i) => i.is_main) ?? p.images[0])?.path;
  return (
    <div className="flex w-full gap-3 rounded-xl border border-white/10 bg-black/40 p-2">
      {img ? <img src={mediaUrl(img)} alt={p.name} className="h-16 w-14 shrink-0 rounded-md object-cover" /> : <div className="h-16 w-14 shrink-0 rounded-md bg-white/5" />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-ivory">{p.name}</p>
        <p className="truncate text-[11px] text-gold-light">{priceText(p)}</p>
        <div className="mt-1.5 flex gap-1.5">
          <Link to={`/product/${p.id}`} onClick={onNavigate} className="rounded-full border border-gold/50 px-2.5 py-0.5 text-[10px] tracking-wider text-gold hover:bg-gold hover:text-ink">VIEW</Link>
          <a href={whatsappLink(`Hi VANGELUX! I'd like to order "${p.name}".`)} target="_blank" rel="noreferrer" className="rounded-full bg-gold px-2.5 py-0.5 text-[10px] tracking-wider text-ink hover:bg-gold-light">ORDER</a>
        </div>
      </div>
    </div>
  );
}

function LinkPill({ l, onNavigate }: { l: BotLink; onNavigate?: () => void }) {
  const cls = 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition';
  if (l.to) return <Link to={l.to} onClick={onNavigate} className={`${cls} border border-gold/50 text-gold hover:bg-gold hover:text-ink`}>{l.label} <ArrowRight className="h-3 w-3" /></Link>;
  if (l.kind === 'whatsapp') return <a href={l.href} target="_blank" rel="noreferrer" className={`${cls} bg-[#25D366] text-white hover:brightness-110`}><MessageCircle className="h-3.5 w-3.5" /> {l.label}</a>;
  return <a href={l.href} target="_blank" rel="noreferrer" className={`${cls} border border-white/15 text-neutral-200 hover:border-gold hover:text-gold`}>{l.label} <ExternalLink className="h-3 w-3" /></a>;
}

/**
 * The chat conversation. Used on the website (floating chat) and in Admin → Chatbot → Try it.
 * `test` = admin preview: nothing is sent to "Questions to answer".
 */
export function ChatWindow({ catalog, site, onClose, onNavigate, test, storageKey = 'vgx-chat-v1', header = true }: {
  catalog: PublicCatalog; site: SiteContent; onClose?: () => void; onNavigate?: () => void; test?: boolean; storageKey?: string; header?: boolean;
}) {
  const ctx = useMemo(() => ({ catalog, site, whatsapp: (m: string) => whatsappLink(m) }), [catalog, site]);
  const load = (): { msgs: Msg[]; state: BotState } | null => { try { return JSON.parse(sessionStorage.getItem(storageKey) || 'null'); } catch { return null; } };
  const [msgs, setMsgs] = useState<Msg[]>(() => load()?.msgs ?? [{ ...welcome(ctx), id: 1, from: 'bot' }]);
  const [state, setState] = useState<BotState>(() => load()?.state ?? {});
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const logged = useRef(new Set<string>());
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { try { sessionStorage.setItem(storageKey, JSON.stringify({ msgs: msgs.slice(-40), state })); } catch { /* private mode */ } }, [msgs, state, storageKey]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, typing]);
  useEffect(() => { if (window.matchMedia('(min-width: 640px)').matches) input.current?.focus(); }, []);

  function send(raw: string) {
    const q = raw.trim(); if (!q || typing) return;
    setText('');
    setMsgs((m) => [...m, { id: Date.now(), from: 'me', text: q }]);
    setTyping(true);
    const r = reply(q, ctx, state);
    setTimeout(() => {
      setMsgs((m) => [...m, { ...r, id: Date.now() + 1, from: 'bot' }]);
      setState(r.state); setTyping(false);
      if (r.unknown && !test && !logged.current.has(q.toLowerCase())) {
        logged.current.add(q.toLowerCase());
        supabase.rpc('log_bot_question', { p_question: q }).then(() => {}, () => {});
      }
    }, Math.min(1200, 450 + r.text.length * 4));
  }
  function restart() { setMsgs([{ ...welcome(ctx), id: Date.now(), from: 'bot' }]); setState({}); }

  const last = [...msgs].reverse().find((m) => m.from === 'bot');
  const products = (ids?: string[]) => (ids ?? []).map((id) => catalog.products.find((p) => p.id === id)).filter(Boolean) as PublicProduct[];

  const Avatar = () => <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink ring-1 ring-gold/40"><img src={asset('brand/emblem-gold.png')} alt="" className="h-3.5" /></span>;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#0e0e0e] text-ivory">
      {header && (
        <div className="relative flex items-center gap-3 border-b border-gold/20 bg-ink px-4 py-3">
          <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 0% 0%, rgba(201,162,74,0.16), transparent 60%)' }} aria-hidden />
          <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-black ring-1 ring-gold/50"><img src={asset('brand/emblem-gold.png')} alt="" className="h-5" /></span>
          <div className="relative flex-1">
            <p className="font-display text-sm tracking-[0.15em]">VANGELUX ASSISTANT</p>
            <p className="flex items-center gap-1.5 text-[11px] text-neutral-400"><span className="h-1.5 w-1.5 rounded-full bg-green-500" /> {test ? 'Preview — questions are not saved' : 'Online · instant answers'}</p>
          </div>
          <button onClick={restart} className="relative rounded-full p-2 text-neutral-400 hover:text-gold" aria-label="Start over" title="Start over"><RotateCcw className="h-4 w-4" /></button>
          {onClose && <button onClick={onClose} className="relative rounded-full p-2 text-neutral-400 hover:text-gold" aria-label="Close chat"><X className="h-5 w-5" /></button>}
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-4" aria-live="polite">
        {msgs.map((m) => m.from === 'me' ? (
          <div key={m.id} className="chat-in flex justify-end"><p className="max-w-[80%] rounded-2xl rounded-br-md bg-gold px-3.5 py-2 text-[13px] text-ink">{m.text}</p></div>
        ) : (
          <div key={m.id} className="chat-in flex gap-2">
            <Avatar />
            <div className="min-w-0 max-w-[86%] space-y-2">
              <div className="rounded-2xl rounded-tl-md border border-white/[0.06] bg-white/[0.05] px-3.5 py-2.5 text-[13px] leading-relaxed text-neutral-200"><Rich text={m.text} /></div>
              {m.image && <a href={mediaUrl(m.image)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl ring-1 ring-gold/25"><img src={mediaUrl(m.image)} alt="" className="max-h-56 w-full bg-white object-contain" /></a>}
              {products(m.productIds).length > 0 && <div className="space-y-1.5">{products(m.productIds).map((p) => <ProductMini key={p.id} p={p} onNavigate={onNavigate} />)}</div>}
              {m.links && <div className="flex flex-wrap gap-1.5">{m.links.map((l, i) => <LinkPill key={i} l={l} onNavigate={onNavigate} />)}</div>}
            </div>
          </div>
        ))}
        {typing && <div className="chat-in flex gap-2"><Avatar /><div className="flex items-center gap-1 rounded-2xl rounded-tl-md bg-white/[0.05] px-4 py-3"><i className="chat-dot" /><i className="chat-dot" style={{ animationDelay: '.15s' }} /><i className="chat-dot" style={{ animationDelay: '.3s' }} /></div></div>}
        <div ref={end} />
      </div>

      {!typing && last?.chips && last.chips.length > 0 && (
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pb-2">
          {last.chips.map((c) => <button key={c} onClick={() => send(c)} className="shrink-0 rounded-full border border-gold/35 px-3 py-1.5 text-[11px] text-gold-light transition hover:bg-gold hover:text-ink">{c}</button>)}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-center gap-2 border-t border-white/10 bg-ink px-3 py-2.5" style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}>
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about designs, sizes, prices…" maxLength={300} enterKeyHint="send"
          className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[13px] text-ivory placeholder:text-neutral-500 focus:border-gold/60 focus:outline-none" aria-label="Your message" />
        <button disabled={!text.trim() || typing} className="flex h-10 w-10 items-center justify-center rounded-full bg-gold text-ink transition enabled:hover:bg-gold-light disabled:opacity-40" aria-label="Send"><Send className="h-4 w-4" /></button>
      </form>
      {!test && <p className="bg-ink pb-2 text-center text-[10px] text-neutral-600">Automated assistant · <a className="text-neutral-400 underline-offset-2 hover:text-gold hover:underline" href={whatsappLink('Hi VANGELUX!')} target="_blank" rel="noreferrer">talk to a person on WhatsApp</a></p>}
    </div>
  );
}
