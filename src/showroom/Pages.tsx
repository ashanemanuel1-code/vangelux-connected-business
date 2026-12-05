import { Link, useSearchParams } from 'react-router-dom';
import { MessageCircle, Mail, Bell, Sparkles, ShoppingBag, Shirt, Camera, Send, Ruler, ArrowRight } from 'lucide-react';
import { InstagramIcon as Instagram, FacebookIcon as Facebook, TikTokIcon as TikTok } from '../components/SocialIcons';
import { useCatalog } from './useCatalog';
import { useSite, whatsappLink } from '../lib/brand';
import { delay } from './motion';
import { PageHero, CollectionsGrid, ShopGrid, StoryBody, Loading } from './Sections';
import { WallGallery, WallInvite, ShareYourPhotoButton, DropAlertsSignup } from './Community';
import { SizeGuideLink } from './SizeGuide';

export function CollectionsPage() {
  const site = useSite();
  return (
    <main>
      <PageHero crumb="Collections" eyebrow="COLLECTIONS" title={site.collectionsTitle} text="Each collection carries one message. Choose a volume to see every piece in it." />
      <section className="mx-auto max-w-7xl px-5 py-16 sm:py-20"><CollectionsGrid /></section>
      <NextUp to="/shop" label="See the full catalogue" />
    </main>
  );
}

export function ShopPage() {
  const site = useSite();
  const [q, setQ] = useSearchParams();
  const col = q.get('c') ?? '', cat = q.get('t') ?? '';
  const set = (k: string, v: string) => { const n = new URLSearchParams(q); if (v) n.set(k, v); else n.delete(k); setQ(n, { replace: true }); };
  return (
    <main>
      <PageHero crumb="Shop" eyebrow="THE CATALOGUE" title={site.shopTitle} text="Tap any piece to see its photos, sizes and colours, then order on WhatsApp." />
      <section className="bg-charcoal/40"><div className="mx-auto max-w-7xl px-5 py-12 sm:py-16">
        <ShopGrid col={col} cat={cat} onCol={(v) => set('c', v)} onCat={(v) => set('t', v)} />
        <div className="mt-14 flex justify-center"><SizeGuideLink /></div>
      </div></section>
    </main>
  );
}

export function StoryPage() {
  return (
    <main>
      <PageHero crumb="Our story" eyebrow="OUR STORY" title="Why VANGELUX exists" text="Faith-driven streetwear — a message to the world, and a reminder to the one who wears it." />
      <StoryBody />
      <NextUp to="/wear-the-word" label="Meet the people wearing the Word" />
    </main>
  );
}

export function WearTheWordPage() {
  const { catalog, loading } = useCatalog();
  const photos = catalog?.wall ?? [];
  const steps = [
    { i: Shirt, t: 'Wear it', d: 'To church, campus, the streets — wherever you go.' },
    { i: Camera, t: 'Snap it', d: 'A photo of you in your VANGELUX piece.' },
    { i: Send, t: 'Send it', d: 'Message it to us on WhatsApp. We’ll add it to the wall.' },
  ];
  return (
    <main>
      <PageHero crumb="Wear the Word" eyebrow="WEAR THE WORD" title="Our people. His message."
        text="Real people carrying the message into their streets, campuses and churches.">
        {photos.length > 0 && <p className="intro-rise mt-6 font-display text-[11px] tracking-[0.3em] text-neutral-500" style={delay(520)}>{photos.length} {photos.length === 1 ? 'STORY' : 'STORIES'} AND COUNTING</p>}
      </PageHero>
      <section className="mx-auto max-w-7xl px-5 py-14 sm:py-16">
        {loading ? <Loading /> : photos.length ? <WallGallery photos={photos} filters /> : <WallInvite />}
      </section>
      <section className="border-t border-gold/15 bg-charcoal/40">
        <div className="mx-auto max-w-5xl px-5 py-16 text-center sm:py-20">
          <p data-reveal className="font-display text-xs tracking-[0.45em] text-gold">JOIN THE WALL</p>
          <h2 data-reveal style={delay(100)} className="mt-3 font-display text-2xl tracking-wide sm:text-3xl">Your story could be next.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {steps.map(({ i: I, t, d }, n) => (
              <div key={t} data-reveal style={delay(n * 140)} className="rounded-xl border border-white/10 bg-black/30 p-6">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-gold/40 text-gold"><I className="h-5 w-5" /></div>
                <p className="mt-4 font-display text-[10px] tracking-[0.35em] text-neutral-500">STEP {n + 1}</p>
                <p className="mt-1 font-display text-lg tracking-wide">{t}</p>
                <p className="mt-2 text-sm text-neutral-400">{d}</p>
              </div>
            ))}
          </div>
          <div data-reveal className="mt-10"><ShareYourPhotoButton solid /></div>
        </div>
      </section>
    </main>
  );
}

export function DropAlertsPage() {
  const perks = [
    { i: Sparkles, t: 'First to know', d: 'Hear about new drops before anyone else.' },
    { i: ShoppingBag, t: 'Pre-order early', d: 'Get your size in before a limited batch closes.' },
    { i: Bell, t: 'No spam', d: 'Only when something new is coming. Leave any time.' },
  ];
  return (
    <main>
      <PageHero crumb="Drop alerts" eyebrow="BE FIRST TO KNOW" title="New drops, straight to your WhatsApp."
        text="Leave your number and we’ll message you on WhatsApp when a new collection or limited drop is coming." />
      <section className="mx-auto max-w-3xl px-5 py-14 sm:py-16"><DropAlertsSignup bare /></section>
      <section className="border-t border-white/5 bg-charcoal/40">
        <div className="mx-auto grid max-w-5xl gap-4 px-5 py-14 sm:grid-cols-3">
          {perks.map(({ i: I, t, d }, n) => (
            <div key={t} data-reveal style={delay(n * 140)} className="rounded-xl border border-white/10 bg-black/30 p-6 text-center">
              <I className="mx-auto h-6 w-6 text-gold" />
              <p className="mt-3 font-display tracking-wide">{t}</p>
              <p className="mt-2 text-sm text-neutral-400">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export function ContactPage() {
  const site = useSite();
  const cards = [
    { i: MessageCircle, t: 'WhatsApp', v: site.whatsappDisplay, href: whatsappLink('Hi VANGELUX! I have an enquiry.'), note: 'Fastest — orders & questions' },
    { i: Mail, t: 'Email', v: site.email, href: `mailto:${site.email}`, note: 'Bulk & church orders' },
    site.instagram && { i: Instagram, t: 'Instagram', v: site.instagramHandle || 'Instagram', href: site.instagram, note: 'New drops & behind the scenes' },
    site.facebook && { i: Facebook, t: 'Facebook', v: site.facebookLabel || 'Facebook', href: site.facebook, note: 'Follow the journey' },
    site.tiktok && { i: TikTok, t: 'TikTok', v: site.tiktokHandle || 'TikTok', href: site.tiktok, note: 'Short videos' },
  ].filter(Boolean) as { i: React.ComponentType<{ className?: string }>; t: string; v: string; href: string; note: string }[];
  return (
    <main>
      <PageHero crumb="Contact" eyebrow="CONTACT" title="Let’s talk." text="Questions about sizes, orders or group orders for your church or youth team — we’re one message away." />
      <section className="mx-auto max-w-6xl px-5 py-14 sm:py-16">
        <div className={`mx-auto grid gap-4 sm:grid-cols-2 ${cards.length % 3 === 1 ? 'max-w-4xl' : 'lg:grid-cols-3'}`}>
          {cards.map(({ i: I, t, v, href, note }, n) => (
            <a key={t} href={href} target={href.startsWith('mailto') ? undefined : '_blank'} rel="noreferrer" data-reveal style={delay(n * 100)}
              className="group rounded-xl border border-white/10 bg-charcoal p-6 transition duration-500 hover:-translate-y-1 hover:border-gold/40">
              <div className="flex items-center justify-between"><I className="h-6 w-6 text-gold" /><ArrowRight className="h-4 w-4 text-neutral-600 transition group-hover:translate-x-1 group-hover:text-gold" /></div>
              <p className="mt-5 font-display text-[11px] tracking-[0.3em] text-neutral-500">{t.toUpperCase()}</p>
              <p className="mt-1 break-all text-lg text-ivory">{v}</p>
              <p className="mt-1 text-xs text-neutral-500">{note}</p>
            </a>
          ))}
        </div>
      </section>
      <section className="border-t border-white/5 bg-charcoal/40">
        <div className="mx-auto max-w-3xl px-5 py-14 text-center">
          <Ruler className="mx-auto h-6 w-6 text-gold" />
          <p data-reveal className="mt-3 font-display text-xs tracking-[0.45em] text-gold">HOW TO ORDER</p>
          <p data-reveal style={delay(100)} className="mt-4 whitespace-pre-line text-neutral-300">{site.howToOrder}</p>
          <div className="mt-6 flex justify-center"><SizeGuideLink /></div>
        </div>
      </section>
    </main>
  );
}

function NextUp({ to, label }: { to: string; label: string }) {
  return (
    <div className="border-t border-white/5 py-12 text-center">
      <Link to={to} className="group inline-flex items-center gap-2 font-display text-xs tracking-[0.3em] text-gold">{label.toUpperCase()} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></Link>
    </div>
  );
}
