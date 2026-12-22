import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Mail, MessageCircle, Bell, ArrowRight } from 'lucide-react';
import { InstagramIcon as Instagram, FacebookIcon as Facebook, TikTokIcon as TikTok } from '../components/SocialIcons';
import { CatalogProvider, useCatalog } from './useCatalog';
import { useScrollReveal, Splash } from './motion';
import { LaunchBanner } from './Launches';
import { Snowfall, isChristmasSeason } from './Christmas';
import { ChatBot } from './bot/ChatBot';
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
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const f = () => { const h = document.documentElement.scrollHeight - window.innerHeight; setProgress(h > 0 ? Math.min(1, window.scrollY / h) : 0); };
    f(); window.addEventListener('scroll', f, { passive: true }); window.addEventListener('resize', f);
    return () => { window.removeEventListener('scroll', f); window.removeEventListener('resize', f); };
  }, [loc.pathname]);
  useScrollReveal();

  return (
    <CatalogProvider>
      <div className="min-h-screen bg-ink text-ivory">
        <SplashWhenReady />
        {isChristmasSeason() && <Snowfall />}
        {open && <div className="menu-fade fixed inset-0 z-30 bg-black/35" onClick={() => setOpen(false)} aria-hidden />}
        <header className={`fixed inset-x-0 top-0 z-40 transition-colors duration-500 ${scrolled || open || loc.pathname !== '/' ? 'bg-ink/95 shadow-lg backdrop-blur' : 'bg-transparent'}`} style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <LaunchBannerFromCatalog />
          <div className={`mx-auto flex max-w-7xl items-center justify-between px-5 transition-[padding] duration-500 ${scrolled ? 'py-2' : 'py-3'}`}>
            <Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><img src={asset('brand/logo-white.png')} alt="VANGELUX" className="h-9 sm:h-10" /></Link>
            <nav className="hidden items-center gap-7 lg:flex">
              {TOP.map((l) => <NavLink key={l.to} to={l.to} className={({ isActive }) => `nav-link font-display text-xs tracking-[0.25em] transition hover:text-gold ${isActive ? 'is-active text-gold' : 'text-neutral-300'}`}>{l.title.toUpperCase()}</NavLink>)}
              <a href={whatsappLink('Hi VANGELUX! I would like to know more about your collection.')} target="_blank" rel="noreferrer" className="btn-sweep rounded-full border border-gold px-4 py-2 font-display text-[11px] tracking-[0.2em] text-gold transition hover:bg-gold hover:text-ink">ENQUIRE</a>
            </nav>
            <button className="flex items-center gap-2 p-2 font-display text-[11px] tracking-[0.25em] text-ivory transition hover:text-gold" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
              <span className="hidden sm:inline lg:hidden">{open ? 'CLOSE' : 'MENU'}</span>
              <span className={`burger ${open ? 'is-open' : ''}`} aria-hidden><i /><i /><i /></span>
            </button>
          </div>
          {open && <div className="relative mx-auto max-w-7xl"><SiteMenu onClose={() => setOpen(false)} /></div>}
          {isChristmasSeason() && <div className="xmas-ribbon absolute inset-x-0 top-0 h-[3px]" aria-hidden />}
          <div className="absolute inset-x-0 bottom-0 h-px origin-left bg-gradient-to-r from-gold-dark via-gold to-gold-light transition-transform duration-150" style={{ transform: `scaleX(${progress})`, opacity: scrolled ? 1 : 0 }} aria-hidden />
        </header>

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

        <ChatBot />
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
  { to: '/voucher', title: 'Gift vouchers', text: 'Give the gift of VANGELUX' },
  ...(isChristmasSeason() ? [{ to: '/christmas-card', title: 'Christmas card 🎄', text: 'Make & share a free card' }] : []),
  { to: '/contact', title: 'Contact', text: 'WhatsApp, email & socials' },
];
const TOP = PAGES.filter((p) => ['/collections', '/shop', '/story', '/wear-the-word', '/contact'].includes(p.to));

/** Dropdown menu under the top bar (the three-line button): every page one tap away, page still visible behind. */
function SiteMenu({ onClose }: { onClose: () => void }) {
  const site = useSite();
  const loc = useLocation();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const y0 = window.scrollY; const sc = () => Math.abs(window.scrollY - y0) > 120 && onClose();
    window.addEventListener('keydown', k); window.addEventListener('scroll', sc, { passive: true });
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('scroll', sc); };
  }, [onClose]);
  return (
    <div className="menu-drop absolute inset-x-3 top-1 overflow-hidden rounded-xl border border-gold/20 bg-ink/[0.98] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur sm:left-auto sm:right-5 sm:w-[400px]" role="menu" aria-label="Menu">
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 100% 0%, rgba(201,162,74,0.12), transparent 55%)' }} aria-hidden />
      <nav className="relative max-h-[calc(100svh-120px)] overflow-y-auto p-2">
        {PAGES.map((p, i) => {
          const on = p.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(p.to);
          return (
            <Link key={p.to} to={p.to} onClick={onClose} role="menuitem" style={{ animationDelay: `${40 + i * 35}ms` }}
              className={`menu-item group flex items-center gap-4 rounded-lg px-3 py-2.5 transition ${on ? 'bg-gold/10' : 'hover:bg-white/[0.04]'}`}>
              <span className={`w-6 font-display text-[10px] tracking-[0.2em] ${on ? 'text-gold' : 'text-neutral-600 group-hover:text-gold'}`}>0{i + 1}</span>
              <span className="flex-1">
                <span className={`block font-display text-[15px] tracking-[0.12em] transition ${on ? 'text-gold' : 'text-ivory group-hover:translate-x-1 group-hover:text-gold'}`}>{p.title.toUpperCase()}</span>
                <span className="block text-[11px] text-neutral-500">{p.text}</span>
              </span>
              {p.to === '/drop-alerts' ? <Bell className="h-4 w-4 text-gold" /> : <ArrowRight className="h-4 w-4 text-neutral-700 transition group-hover:translate-x-1 group-hover:text-gold" />}
            </Link>
          );
        })}
      </nav>
      <div className="menu-item relative flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3" style={{ animationDelay: '300ms' }}>
        <a href={whatsappLink('Hi VANGELUX! I have an enquiry.')} target="_blank" rel="noreferrer" className="btn-sweep inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 font-display text-[10px] tracking-[0.2em] text-ink"><MessageCircle className="h-3.5 w-3.5" /> ORDER ON WHATSAPP</a>
        <div className="flex items-center gap-4 text-neutral-400">
          {site.instagram && <a href={site.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="hover:text-gold"><Instagram className="h-4 w-4" /></a>}
          {site.facebook && <a href={site.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" className="hover:text-gold"><Facebook className="h-4 w-4" /></a>}
          {site.tiktok && <a href={site.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok" className="hover:text-gold"><TikTok className="h-4 w-4" /></a>}
          <a href={`mailto:${site.email}`} aria-label="Email" className="hover:text-gold"><Mail className="h-4 w-4" /></a>
        </div>
      </div>
    </div>
  );
}
