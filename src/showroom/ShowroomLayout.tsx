import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Mail, MessageCircle, Menu, X, Bell, ArrowRight } from 'lucide-react';
import { InstagramIcon as Instagram, FacebookIcon as Facebook, TikTokIcon as TikTok } from '../components/SocialIcons';
import { CatalogProvider, useCatalog } from './useCatalog';
import { useScrollReveal, Splash } from './motion';
import { LaunchBanner } from './Launches';
import { Snowfall, isChristmasSeason } from './Christmas';
import { SizeGuideLink } from './SizeGuide';
import { asset, whatsappLink, useSite } from '../lib/brand';

export default function ShowroomLayout() {
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const site = useSite();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 30); f(); window.addEventListener('scroll', f); return () => window.removeEventListener('scroll', f); }, []);
  useEffect(() => { setOpen(false); }, [loc]);
  useEffect(() => { if (!loc.pathname.startsWith('/product/')) window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  useScrollReveal();

  return (
    <CatalogProvider>
      <div className="min-h-screen bg-ink text-ivory">
        <SplashWhenReady />
        {isChristmasSeason() && <Snowfall />}
        <header className={`fixed inset-x-0 top-0 z-40 transition ${scrolled || loc.pathname !== '/' ? 'bg-ink/95 shadow-lg backdrop-blur' : 'bg-transparent'}`} style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <LaunchBannerFromCatalog />
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
            <Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><img src={asset('brand/logo-white.png')} alt="VANGELUX" className="h-9 sm:h-10" /></Link>
            <nav className="hidden items-center gap-7 lg:flex">
              {TOP.map((l) => <NavLink key={l.to} to={l.to} className={({ isActive }) => `nav-link font-display text-xs tracking-[0.25em] transition hover:text-gold ${isActive ? 'is-active text-gold' : 'text-neutral-300'}`}>{l.title.toUpperCase()}</NavLink>)}
              <a href={whatsappLink('Hi VANGELUX! I would like to know more about your collection.')} target="_blank" rel="noreferrer" className="btn-sweep rounded-full border border-gold px-4 py-2 font-display text-[11px] tracking-[0.2em] text-gold transition hover:bg-gold hover:text-ink">ENQUIRE</a>
            </nav>
            <button className="flex items-center gap-2 p-2 font-display text-[11px] tracking-[0.25em] text-ivory transition hover:text-gold" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
              <span className="hidden sm:inline lg:hidden">MENU</span><Menu className="h-6 w-6" />
            </button>
          </div>
        </header>

        {open && <SiteMenu onClose={() => setOpen(false)} />}

        <div key={loc.pathname} className="page-in"><Outlet /></div>

        <footer id="contact" className="border-t border-gold/20 bg-ink">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <img src={asset('brand/logo-white.png')} alt="VANGELUX" className="w-56" />
              <p className="mt-4 max-w-xs whitespace-pre-line text-sm text-neutral-400">{site.footerAbout}</p>
            </div>
            <div>
              <p className="font-display text-xs tracking-[0.3em] text-gold">EXPLORE</p>
              <ul className="mt-4 space-y-2.5 text-sm text-neutral-300">
                {PAGES.slice(1).map((l) => <li key={l.to}><Link to={l.to} className="hover:text-gold">{l.title}</Link></li>)}
              </ul>
            </div>
            <div>
              <p className="font-display text-xs tracking-[0.3em] text-gold">CONTACT</p>
              <ul className="mt-4 space-y-3 text-sm text-neutral-300">
                <li><a href={`https://wa.me/${site.whatsappNumber}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:text-gold"><MessageCircle className="h-4 w-4" /> WhatsApp {site.whatsappDisplay}</a></li>
                <li><a href={`mailto:${site.email}`} className="flex items-center gap-3 break-all hover:text-gold"><Mail className="h-4 w-4 shrink-0" /> {site.email}</a></li>
                {site.instagram && <li><a href={site.instagram} target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:text-gold"><Instagram className="h-4 w-4" /> {site.instagramHandle || 'Instagram'}</a></li>}
                {site.facebook && <li><a href={site.facebook} target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:text-gold"><Facebook className="h-4 w-4" /> {site.facebookLabel || 'Facebook'}</a></li>}
                {site.tiktok && <li><a href={site.tiktok} target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:text-gold"><TikTok className="h-4 w-4" /> {site.tiktokHandle || 'TikTok'}</a></li>}
              </ul>
            </div>
            <div>
              <p className="font-display text-xs tracking-[0.3em] text-gold">HOW TO ORDER</p>
              <p className="mt-4 whitespace-pre-line text-sm text-neutral-400">{site.howToOrder}</p>
              <SizeGuideLink />
            </div>
          </div>
          <div className="border-t border-white/5 py-6 text-center text-[11px] tracking-[0.25em] text-neutral-500">
            © {new Date().getFullYear()} VANGELUX · {site.tagline.toUpperCase()}
          </div>
        </footer>

        <a href={whatsappLink('Hi VANGELUX! I have an enquiry.')} target="_blank" rel="noreferrer" aria-label="WhatsApp"
          className="wa-pulse fixed bottom-5 right-5 z-40 isolate flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition hover:scale-110" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
          <MessageCircle className="h-7 w-7" />
        </a>
      </div>
    </CatalogProvider>
  );
}

/** Loading screen until the catalogue is ready (first visit only). */
function SplashWhenReady() {
  const { loading } = useCatalog();
  return <Splash ready={!loading} />;
}

/** Slim gold countdown banner at the top (from Admin → Countdowns). */
function LaunchBannerFromCatalog() {
  const { catalog } = useCatalog();
  return <LaunchBanner launches={catalog?.launches ?? []} />;
}

/** Every page of the website, in menu order. */
export const PAGES = [
  { to: '/', title: 'Home', text: 'Where it begins' },
  { to: '/collections', title: 'Collections', text: 'Every volume, every message' },
  { to: '/shop', title: 'Shop', text: 'The full catalogue' },
  { to: '/story', title: 'Our story', text: 'Why VANGELUX exists' },
  { to: '/wear-the-word', title: 'Wear the Word', text: 'Our people. His message.' },
  { to: '/drop-alerts', title: 'Drop alerts', text: 'New drops on your WhatsApp' },
  { to: '/contact', title: 'Contact', text: 'WhatsApp, email & socials' },
];
const TOP = PAGES.filter((p) => ['/collections', '/shop', '/story', '/wear-the-word', '/contact'].includes(p.to));

/** Full-screen menu (the three-line button): every page one tap away. */
function SiteMenu({ onClose }: { onClose: () => void }) {
  const site = useSite();
  const loc = useLocation();
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="menu-in fixed inset-0 z-[70] overflow-y-auto bg-ink/[0.97] backdrop-blur" role="dialog" aria-modal aria-label="Menu" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 85% 10%, rgba(201,162,74,0.14), transparent 45%)' }} aria-hidden />
      <div className="relative mx-auto flex min-h-full max-w-7xl flex-col px-5 py-3">
        <div className="flex items-center justify-between">
          <Link to="/" onClick={onClose}><img src={asset('brand/logo-white.png')} alt="VANGELUX" className="h-9 sm:h-10" /></Link>
          <button onClick={onClose} className="flex items-center gap-2 p-2 font-display text-[11px] tracking-[0.25em] text-ivory hover:text-gold" aria-label="Close menu">
            <span className="hidden sm:inline">CLOSE</span><X className="h-6 w-6" />
          </button>
        </div>
        <div className="grid flex-1 items-center gap-12 py-10 lg:grid-cols-[1.4fr_1fr]">
          <nav>
            <ul>
              {PAGES.map((p, i) => {
                const on = p.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(p.to);
                return (
                  <li key={p.to} className="menu-item border-b border-white/5" style={{ animationDelay: `${80 + i * 55}ms` }}>
                    <Link to={p.to} onClick={onClose} className="group flex items-baseline gap-4 py-3.5 sm:gap-6 sm:py-4">
                      <span className={`w-7 font-display text-[11px] tracking-[0.2em] ${on ? 'text-gold' : 'text-neutral-600 group-hover:text-gold'}`}>0{i + 1}</span>
                      <span className="flex-1">
                        <span className={`block font-display text-2xl tracking-wide transition sm:text-4xl ${on ? 'text-gold' : 'text-ivory group-hover:translate-x-2 group-hover:text-gold'}`}>{p.title}</span>
                        <span className="mt-0.5 block text-xs text-neutral-500">{p.text}</span>
                      </span>
                      {p.to === '/drop-alerts' ? <Bell className="h-5 w-5 text-gold" /> : <ArrowRight className="h-5 w-5 text-neutral-700 transition group-hover:translate-x-1 group-hover:text-gold" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <aside className="menu-item hidden lg:block" style={{ animationDelay: '420ms' }}>
            <div className="overflow-hidden rounded-md ring-1 ring-gold/20"><img src={asset('brand/great-commission-tees.jpg')} alt="" className="aspect-[4/3] w-full object-cover" /></div>
            <p className="mt-6 text-lg italic text-neutral-300">“{site.tagline}”</p>
          </aside>
        </div>
        <div className="menu-item flex flex-col gap-4 border-t border-white/10 py-6 sm:flex-row sm:items-center sm:justify-between" style={{ animationDelay: '480ms' }}>
          <a href={whatsappLink('Hi VANGELUX! I have an enquiry.')} target="_blank" rel="noreferrer" className="btn-sweep inline-flex items-center justify-center gap-2 rounded-full bg-gold px-6 py-3 font-display text-xs tracking-[0.2em] text-ink"><MessageCircle className="h-4 w-4" /> ORDER ON WHATSAPP</a>
          <div className="flex items-center justify-center gap-5 text-neutral-400">
            {site.instagram && <a href={site.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="hover:text-gold"><Instagram className="h-5 w-5" /></a>}
            {site.facebook && <a href={site.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" className="hover:text-gold"><Facebook className="h-5 w-5" /></a>}
            {site.tiktok && <a href={site.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok" className="hover:text-gold"><TikTok className="h-5 w-5" /></a>}
            <a href={`mailto:${site.email}`} aria-label="Email" className="hover:text-gold"><Mail className="h-5 w-5" /></a>
          </div>
        </div>
      </div>
    </div>
  );
}
