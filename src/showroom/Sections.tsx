import { useMemo, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, ChevronRight } from 'lucide-react';
import { useCatalog } from './useCatalog';
import ProductCard from './ProductCard';
import { mediaUrl } from '../lib/storage';
import { asset, useSite } from '../lib/brand';
import { label } from '../lib/format';
import { TypeLine, delay } from './motion';

/** Title band at the top of every inner page. */
export function PageHero({ eyebrow, title, text, crumb, children }: { eyebrow: string; title: string; text?: string; crumb: string; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-gold/15 bg-ink pt-28 sm:pt-32">
      <div className="stage-light-a pointer-events-none absolute -inset-[30%]" style={{ background: 'radial-gradient(ellipse at 50% 20%, rgba(201,162,74,0.16), transparent 45%)' }} aria-hidden />
      <div className="relative mx-auto max-w-4xl px-5 pb-14 text-center sm:pb-16">
        <nav className="intro-rise flex items-center justify-center gap-1.5 text-[10px] tracking-[0.3em] text-neutral-500" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-gold">HOME</Link><ChevronRight className="h-3 w-3" /><span className="text-gold">{crumb.toUpperCase()}</span>
        </nav>
        <p className="intro-rise mt-8 font-display text-xs tracking-[0.45em] text-gold" style={delay(120)}>{eyebrow}</p>
        <h1 className="intro-rise mt-4 font-display text-3xl font-semibold tracking-wide sm:text-5xl" style={delay(220)}>{title}</h1>
        <div className="intro-rise gold-rule mx-auto my-7 w-32" style={delay(320)} />
        {text && <p className="intro-rise mx-auto max-w-2xl text-sm leading-relaxed text-neutral-400 sm:text-base" style={delay(420)}>{text}</p>}
        {children}
      </div>
    </section>
  );
}

/** Section heading used on the home page, with a "view all" link. */
export function SectionHead({ eyebrow, title, to, cta }: { eyebrow: string; title: string; to?: string; cta?: string }) {
  return (
    <div data-reveal className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-end sm:justify-between sm:text-left">
      <div><p className="font-display text-xs tracking-[0.45em] text-gold">{eyebrow}</p><h2 className="mt-3 font-display text-3xl tracking-wide">{title}</h2></div>
      {to && <Link to={to} className="group inline-flex items-center gap-1 font-display text-[11px] tracking-[0.25em] text-gold">{cta} <ChevronRight className="h-4 w-4 transition group-hover:translate-x-1" /></Link>}
    </div>
  );
}

export function Loading() { return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gold" /></div>; }

/** Collection cards — clicking one opens the shop filtered to that collection. */
export function CollectionsGrid() {
  const { catalog, loading } = useCatalog();
  const nav = useNavigate();
  const products = catalog?.products ?? [];
  if (loading) return <Loading />;
  const cols = catalog?.collections ?? [];
  if (!cols.length) return <p className="py-16 text-center font-display tracking-widest text-neutral-500">NEW COLLECTIONS ARE ON THE WAY</p>;
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {cols.map((c, ci) => {
        const count = products.filter((p) => p.collection_id === c.id).length;
        return (
          <button key={c.id} onClick={() => nav(`/shop?c=${c.id}`)}
            data-reveal style={delay(ci * 150)} className="group relative overflow-hidden rounded-sm border border-white/10 bg-charcoal text-left transition-colors duration-500 hover:border-gold/40">
            <div className="aspect-[16/10] overflow-hidden bg-black">
              {c.artwork_path ? <img src={mediaUrl(c.artwork_path)} alt={c.name} className="h-full w-full object-contain transition duration-700 group-hover:scale-105" />
                : <div className="flex h-full items-center justify-center"><img src={asset('brand/emblem-gold.png')} className="h-20 opacity-40" alt="" /></div>}
            </div>
            <div className="p-6">
              <div className="flex items-center justify-between"><p className="font-display text-xs tracking-[0.3em] text-gold">{c.volume_label}</p>
                <span className="rounded-full border border-gold/40 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-gold">{label(c.status)}</span></div>
              <h3 className="mt-2 font-display text-2xl tracking-wide">{c.name}</h3>
              {c.tagline && <p className="mt-1 text-sm tracking-wider text-neutral-300">{c.tagline}</p>}
              {c.scripture && <p className="mt-1 text-xs italic text-neutral-500">{c.scripture}</p>}
              {c.description && <p className="mt-3 line-clamp-3 text-sm text-neutral-400">{c.description}</p>}
              <p className="mt-4 font-display text-[11px] tracking-[0.25em] text-gold group-hover:underline">{count ? `VIEW ${count} PIECE${count > 1 ? 'S' : ''} →` : 'COMING SOON'}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

/** Product grid with collection / category filters. */
export function ShopGrid({ col, cat, onCol, onCat, limit }: { col?: string; cat?: string; onCol?: (v: string) => void; onCat?: (v: string) => void; limit?: number }) {
  const { catalog, loading, error } = useCatalog();
  const site = useSite();
  const products = useMemo(() => catalog?.products ?? [], [catalog]);
  const categories = useMemo(() => [...new Set(products.map((p) => p.category).filter(Boolean))] as string[], [products]);
  let shown = products.filter((p) => (!col || p.collection_id === col) && (!cat || p.category === cat));
  if (limit) shown = shown.slice(0, limit);
  return (
    <>
      {onCol && onCat && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 md:justify-center">
          <Chip on={!col && !cat} onClick={() => { onCol(''); onCat(''); }}>All</Chip>
          {(catalog?.collections ?? []).map((c) => <Chip key={c.id} on={col === c.id} onClick={() => onCol(col === c.id ? '' : c.id)}>{c.volume_label ?? c.name}</Chip>)}
          {categories.map((c) => <Chip key={c} on={cat === c} onClick={() => onCat(cat === c ? '' : c)}>{c}</Chip>)}
        </div>
      )}
      {loading ? <Loading />
        : error === 'not-configured' ? <p className="py-20 text-center text-neutral-500">The showroom is being set up. Please check back soon.</p>
        : error ? <p className="py-20 text-center text-neutral-500">We couldn't load the catalogue right now. Please refresh in a moment.</p>
        : shown.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-display tracking-widest text-neutral-400">NEW PIECES ARE ON THE WAY</p>
            <p className="mt-2 text-sm text-neutral-500">Follow <a className="text-gold" href={site.instagram} target="_blank" rel="noreferrer">{site.instagramHandle}</a> for the launch.</p>
          </div>
        ) : (
          <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((p, i) => <div key={p.id} data-reveal style={delay((i % 4) * 110)}><ProductCard p={p} index={i} /></div>)}
          </div>
        )}
    </>
  );
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button onClick={onClick} className={`shrink-0 rounded-full border px-4 py-2 font-display text-[11px] tracking-[0.2em] transition ${on ? 'border-gold bg-gold text-ink' : 'border-white/15 text-neutral-300 hover:border-gold hover:text-gold'}`}>{String(children).toUpperCase()}</button>;
}

/** The brand story (ivory section). */
export function StoryBody() {
  const site = useSite();
  return (
    <section className="bg-ivory text-ink">
      <div className="mx-auto max-w-5xl px-5 py-20 text-center sm:py-24">
        <h2 data-reveal className="whitespace-pre-line font-display text-3xl font-semibold tracking-wide sm:text-4xl">{site.storyTitle}</h2>
        <div data-reveal="zoom" style={delay(100)} className="gold-rule mx-auto my-10 w-40" />
        <p data-reveal style={delay(150)} className="mx-auto max-w-3xl whitespace-pre-line text-lg leading-relaxed text-neutral-700">{site.storyText}</p>
        <div className="mt-14 grid gap-6 text-left md:grid-cols-2">
          <div data-reveal style={delay(100)} className="rounded-sm border border-neutral-300 bg-white p-8 transition duration-500 hover:-translate-y-1 hover:shadow-xl">
            <p className="font-display text-xs tracking-[0.3em] text-gold-dark">TO THE WORLD</p>
            <p className="mt-3 whitespace-pre-line text-neutral-700">{site.toWorld}</p>
          </div>
          <div data-reveal style={delay(250)} className="rounded-sm border border-neutral-300 bg-white p-8 transition duration-500 hover:-translate-y-1 hover:shadow-xl">
            <p className="font-display text-xs tracking-[0.3em] text-gold-dark">TO THE WEARER</p>
            <p className="mt-3 whitespace-pre-line text-neutral-700">{site.toWearer}</p>
          </div>
        </div>
        {site.scripture && <TypeLine text={site.scripture} className="mt-12 font-display text-sm uppercase tracking-[0.2em] text-neutral-500" />}
      </div>
    </section>
  );
}
