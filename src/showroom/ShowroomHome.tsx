import { Link } from 'react-router-dom';
import { ChevronDown, MessageCircle, ArrowRight } from 'lucide-react';
import { useCatalog } from './useCatalog';
import { mediaUrl } from '../lib/storage';
import { asset, whatsappLink, useSite } from '../lib/brand';
import { Words, useParallax, delay, verseOfTheDay } from './motion';
import { HeroLaunches } from './Launches';
import { WallGallery, DropAlertsSignup, VerseShareButton } from './Community';
import { SectionHead, ShopGrid } from './Sections';
import { ChristmasGreeting, ChristmasLights, ChristmasTree, SantaSleigh, isChristmasSeason } from './Christmas';

export default function ShowroomHome() {
  const { catalog } = useCatalog();
  const site = useSite();
  const products = catalog?.products ?? [];
  const wall = catalog?.wall ?? [];
  const heroImg = useParallax<HTMLDivElement>(0.12);
  const [verse, verseRef] = verseOfTheDay();
  const xmas = isChristmasSeason();
  const firstCol = catalog?.collections?.find((c) => c.artwork_path);
  const tiles = [
    { to: '/collections', title: 'Collections', text: 'Every volume, every message.', cta: 'BROWSE', img: firstCol ? mediaUrl(firstCol.artwork_path) : asset('brand/great-commission-artwork.jpg') },
    { to: '/shop', title: 'Shop', text: products.length ? `${products.length} pieces · order on WhatsApp` : 'The full catalogue.', cta: 'SHOP NOW', img: asset('brand/great-commission-tees.jpg') },
    { to: '/story', title: 'Our story', text: 'Why VANGELUX exists.', cta: 'READ', img: asset('brand/emblem-gold.png'), contain: true },
    { to: '/wear-the-word', title: 'Wear the Word', text: 'Our people. His message.', cta: 'SEE THE WALL', img: wall[0] ? mediaUrl(wall[0].image_path) : asset('brand/great-commission-tees.jpg') },
  ];
  const titleWords = site.heroTitle.split(/\s+/).filter(Boolean).length;

  return (
    <main>
      {/* HERO */}
      <section className="relative flex min-h-[100svh] items-center overflow-hidden pt-20">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div className="stage-light-a absolute -inset-[20%]" style={{ background: 'radial-gradient(ellipse at 70% 40%, rgba(201,162,74,0.20), transparent 50%)' }} />
          {xmas && <div className="absolute -inset-[20%]" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(180,30,40,0.10), transparent 55%)' }} />}
          <div className="stage-light-b absolute -inset-[20%]" style={{ background: 'radial-gradient(ellipse at 15% 85%, rgba(201,162,74,0.10), transparent 45%)' }} />
        </div>
        {xmas && <><ChristmasLights /><SantaSleigh /></>}
        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-5 py-12 lg:grid-cols-2">
          <div className="text-center lg:text-left">
            <img src={asset('brand/emblem-gold.png')} alt="" className="intro-glow mx-auto mb-8 h-16 lg:mx-0" />
            {xmas && <ChristmasGreeting />}
            <p className="intro-rise font-display text-xs tracking-[0.45em] text-gold" style={delay(300)}>{site.heroEyebrow}</p>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.1] tracking-wide [perspective:600px] sm:text-5xl lg:text-6xl" aria-label={`${site.heroTitle} ${site.heroTitleGold}`}>
              <Words text={site.heroTitle} />{site.heroTitleGold && <><br /><Words text={site.heroTitleGold} start={titleWords} className="gold-shimmer" /></>}
            </h1>
            <p className="intro-rise mt-6 text-lg italic text-neutral-300" style={delay(1300)}>“{site.tagline}”</p>
            <div className="intro-rise mt-10 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start" style={delay(1550)}>
              <Link to="/shop"
                className="btn-sweep rounded-full bg-gold px-8 py-3.5 font-display text-xs font-semibold tracking-[0.25em] text-ink transition hover:bg-gold-light">EXPLORE THE COLLECTION</Link>
              <a href={whatsappLink('Hi VANGELUX! I would like to know more.')} target="_blank" rel="noreferrer"
                className="btn-sweep flex items-center justify-center gap-2 rounded-full border border-white/25 px-8 py-3.5 font-display text-xs tracking-[0.25em] transition hover:border-gold hover:text-gold"><MessageCircle className="h-4 w-4" /> ENQUIRE</a>
            </div>
            <HeroLaunches launches={catalog?.launches ?? []} />
          </div>
          <div ref={heroImg} className="intro-rise relative will-change-transform" style={delay(700)}>
            <div className="absolute -inset-4 rounded-full bg-gold/10 blur-3xl" />
            <img src={asset('brand/great-commission-tees.jpg')} alt="VANGELUX Great Commission oversized tees" className="relative w-full rounded-sm shadow-2xl ring-1 ring-gold/20" />
            {xmas && <ChristmasTree className="absolute -bottom-6 -left-5 h-32 w-24 drop-shadow-[0_0_12px_rgba(0,0,0,0.6)] sm:-bottom-8 sm:-left-10 sm:h-44 sm:w-32" />}
          </div>
        </div>
        <ChevronDown className="absolute bottom-6 left-1/2 h-6 w-6 -translate-x-1/2 animate-bounce text-gold/60" />
      </section>

      {/* VERSE OF THE DAY */}
      <section className="relative overflow-hidden border-y border-gold/15 bg-ink">
        <div className="stage-light-b pointer-events-none absolute -inset-[30%]" style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(201,162,74,0.10), transparent 45%)' }} aria-hidden />
        <div className="relative mx-auto max-w-3xl px-5 py-20 text-center">
          <p data-reveal className="font-display text-[11px] tracking-[0.45em] text-gold">VERSE OF THE DAY</p>
          <p data-reveal style={delay(150)} className="mt-6 font-display text-xl leading-relaxed tracking-wide text-ivory sm:text-2xl">“{verse}”</p>
          <p data-reveal style={delay(300)} className="mt-5 text-xs tracking-[0.3em] text-neutral-400">{verseRef.toUpperCase()} · KJV</p>
          <div data-reveal style={delay(450)}><VerseShareButton verse={verse} verseRef={verseRef} /></div>
        </div>
      </section>

      {/* CHRISTMAS: card maker + gift vouchers (1 Dec – 6 Jan) */}
      {xmas && (
        <section className="relative overflow-hidden border-t border-gold/15">
          <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 20% 50%, rgba(158,42,43,0.18), transparent 55%), radial-gradient(ellipse at 85% 40%, rgba(201,162,74,0.14), transparent 50%)' }} aria-hidden />
          <div className="relative mx-auto grid max-w-7xl gap-4 px-5 py-16 sm:grid-cols-2">
            <Link to="/christmas-card" data-reveal className="group flex items-center gap-5 rounded-xl border border-gold/25 bg-black/40 p-6 transition hover:border-gold">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-gold/40 text-2xl">🎄</span>
              <span className="flex-1"><span className="block font-display text-[10px] tracking-[0.35em] text-gold">FREE</span><span className="mt-1 block font-display text-xl tracking-wide">Make a Christmas card</span><span className="mt-1 block text-sm text-neutral-400">Add a name, a message and a verse — share it on WhatsApp.</span></span>
              <ArrowRight className="h-5 w-5 text-gold transition group-hover:translate-x-1" />
            </Link>
            <Link to="/voucher" data-reveal style={delay(120)} className="group flex items-center gap-5 rounded-xl border border-gold/25 bg-black/40 p-6 transition hover:border-gold">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-gold/40 text-2xl">🎁</span>
              <span className="flex-1"><span className="block font-display text-[10px] tracking-[0.35em] text-gold">LAST-MINUTE GIFT</span><span className="mt-1 block font-display text-xl tracking-wide">Gift vouchers</span><span className="mt-1 block text-sm text-neutral-400">They choose the design and size. Sent instantly on WhatsApp.</span></span>
              <ArrowRight className="h-5 w-5 text-gold transition group-hover:translate-x-1" />
            </Link>
          </div>
        </section>
      )}

      {/* EXPLORE — one tap to each page */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:py-24">
        <SectionHead eyebrow="EXPLORE" title="Find your way around" />
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {tiles.map((t, i) => (
            <Link key={t.to} to={t.to} data-reveal style={delay(i * 110)}
              className="explore-tile group relative block aspect-[4/5] overflow-hidden rounded-md ring-1 ring-gold/15">
              <img src={t.img} alt="" className={`absolute inset-0 h-full w-full transition duration-[1.2s] group-hover:scale-110 ${t.contain ? 'object-contain p-10 opacity-70' : 'object-cover'}`} loading="lazy" />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/10" />
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                <p className="font-display text-[10px] tracking-[0.35em] text-gold">0{i + 1}</p>
                <p className="mt-1 font-display text-lg tracking-wide text-ivory sm:text-xl">{t.title}</p>
                <p className="mt-1 hidden text-xs text-neutral-400 sm:block">{t.text}</p>
                <span className="mt-3 inline-flex items-center gap-1 font-display text-[10px] tracking-[0.25em] text-gold">{t.cta} <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* NEW ARRIVALS */}
      {products.length > 0 && (
        <section className="border-t border-white/5 bg-charcoal/40">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:py-24">
            <SectionHead eyebrow="NEW ARRIVALS" title={site.shopTitle} to="/shop" cta={`VIEW ALL ${products.length}`} />
            <ShopGrid limit={4} />
          </div>
        </section>
      )}

      {/* WEAR THE WORD preview */}
      {wall.length > 0 && (
        <section className="border-t border-white/5">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:py-24">
            <SectionHead eyebrow="WEAR THE WORD" title="Our people. His message." to="/wear-the-word" cta="SEE THE WALL" />
            <div className="mt-10"><WallGallery photos={wall} limit={4} /></div>
          </div>
        </section>
      )}

      {/* DROP ALERTS */}
      <DropAlertsSignup />
    </main>
  );
}
