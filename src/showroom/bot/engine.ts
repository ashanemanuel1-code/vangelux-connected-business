/**
 * VANGELUX chatbot "brain" (no AI, runs in the visitor's browser).
 * Answers from the public website data (products, sizes, prices, colours, collections, countdowns,
 * size charts, site texts) and from the owner's own answers (Admin → Chatbot).
 * Anything it can't answer is marked `unknown`, so the widget can send it to the admin.
 */
import type { PublicCatalog, PublicFaq, PublicProduct } from '../../lib/types';
import type { SiteContent } from '../../lib/brand';
import { money0, effectivePrice } from '../../lib/format';

export type BotLink = { label: string; to?: string; href?: string; kind?: 'whatsapp' | 'page' | 'link' };
export type BotReply = { text: string; productIds?: string[]; links?: BotLink[]; chips?: string[]; image?: string; unknown?: boolean; faqId?: string };
export type BotState = { lastProductId?: string };
export type BotCtx = { catalog: PublicCatalog; site: SiteContent; whatsapp: (msg: string) => string };

/* ---------------- text helpers ---------------- */

export function norm(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/t[\s-]?shirts?/g, 'tshirt').replace(/\bhood(ie|y)s?\b/g, 'hoody').replace(/pre[\s-]?orders?/g, 'preorder').replace(/island[\s-]?wide/g, 'islandwide')
    .replace(/(\d+)\s*x\s*l\b/g, '$1xl').replace(/[’']/g, '')
    .replace(/[^a-z0-9඀-෿஀-௿\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

const STOP = new Set(('a an the is are am was were be been do does did i im me my mine we you your yours our us it its this that these those to of in on for with at by from and or ' +
  'but so can could would should will shall may might please pls plz have has had get got any some about tell know want need like just also too very there here ' +
  'what which who whom how when where why if then than u ur pls kindly sir madam miss bro machan one ones thing things vangelux').split(' '));

function stem(w: string) {
  if (/^\d+$/.test(w)) return String(Number(w));
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}
export const tokens = (s: string) => norm(s).split(' ').filter((w) => w && !STOP.has(w)).map(stem);

function lev(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** Same word, allowing small typos ("commision" = "commission"). */
const same = (a: string, b: string) => a === b || (a[0] === b[0] && a.length >= 5 && b.length >= 5 && lev(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1));
const overlap = (a: string[], b: string[]) => a.filter((x) => b.some((y) => same(x, y))).length;

/* ---------------- what is the customer asking about? ---------------- */

const CONCEPTS: Record<string, RegExp> = {
  greet: /\b(hi+|hello|hey+|helo|hai|ayubowan|vanakkam|good (morning|afternoon|evening)|yo|sup)\b/,
  thanks: /\b(thanks?|thank you|thx|tnx|ty|appreciate|great|awesome|cool|ok thanks)\b/,
  bye: /\b(bye|goodbye|see you|cya|good night)\b/,
  human: /\b(human|real person|agent|talk to (someone|a person|you)|speak to|call me|owner|staff|admin)\b/,
  price: /\b(price|prices|pricing|cost|costs|how much|rate|rates|rs|lkr|rupees?|expensive|cheap|cheapest|budget|amount)\b/,
  size: /\b(size|sizes|sizing|fit|fits|fitting|measurements?|chart|xs|xl|xxl|xxxl|\dxl|small|medium|large|oversized?|length|chest|width|height|weight)\b/,
  color: /\b(colou?rs?|shades?|black|white|ivory|navy|red|blue|green|grey|gray|beige|maroon|cream|brown|pink|purple|yellow|olive)\b/,
  order: /\b(order|ordering|buy|buying|purchase|checkout|book|reserve|how (do|can) i get|get one|place)\b/,
  delivery: /\b(deliver|delivery|deliveries|shipping|ship|courier|post|postage|islandwide|dispatch|arrive|arrival|reach me|days to|send to)\b/,
  payment: /\b(pay|paying|payment|payments|bank|transfer|deposit|cash|card|cod|koko|installments?|advance)\b/,
  returns: /\b(return|returns|exchange|exchanges|refund|refunds|swap|wrong size|doesnt fit|change size)\b/,
  care: /\b(wash|washing|care|iron|ironing|shrink|shrinks|fade|fading|fabric|material|cotton|gsm|quality|thick|thickness|print)\b/,
  location: /\b(where (are|r) (you|u)|where is (your|the) (shop|store|place|office)|location|located|address|visit (you|your)|physical|showroom|pick ?up|collect (it|from)|branch|outlet)\b/,
  voucher: /\b(gift ?(card|voucher|certificate)s?|vouchers?|balance on my)\b/,
  xmascard: /\b(christmas card|greeting card|xmas card)\b/,
  kids: /\b(kids?|child|children|baby|toddler|boys?|girls?|years? old|yrs)\b/,
  bulk: /\b(bulk|wholesale|group|team|church order|youth|camp|custom|personali[sz]e|print my|own design|logo)\b/,
  contact: /\b(contact|whatsapp|phone|number|call|email|mail|instagram|insta|ig|facebook|fb|tiktok|social|reach you|message you|dm)\b/,
  discount: /\b(discount|discounts|offer|offers|sale|promo|promotion|deal|deals|coupon|voucher|percent)\b/,
  drop: /\b(new|launch|launches|launching|drop|drops|release|releases|coming soon|upcoming|next|countdown|latest)\b/,
  stock: /\b(stock|available|availability|in stock|sold out|preorder|made to order|ready|have it)\b/,
  catalogue: /\b(products?|items?|sell|selling|catalogu?e|catalog|shop|designs?|collections?|tshirts?|tees?|hoodies?|clothes|clothing|merch|what do you (have|sell|make)|show me|range)\b/,
  about: /\b(about (you|vangelux|the brand|your brand)|story|brand|who are you|mission|christian|faith|jesus|gospel|bible|verse|founder|what is vangelux)\b/,
  alerts: /\b(notify|notification|alerts?|updates?|subscribe|broadcast|newsletter|let me know|inform me)\b/,
  wall: /\b(wear the word|photo|photos|picture|pictures|pics?|share my|customer photos?)\b/,
};
export function concepts(text: string) {
  const n = ` ${norm(text)} `;
  return new Set(Object.entries(CONCEPTS).filter(([, r]) => r.test(n)).map(([k]) => k));
}
/** Topics only the owner can answer (delivery charges, payment methods…). */
const OWNER_TOPICS: Record<string, string> = {
  delivery: 'delivery', payment: 'payment methods', returns: 'exchanges and returns', care: 'fabric and care',
  location: 'our location', bulk: 'bulk and custom orders',
};

/* ---------------- matching ---------------- */

function faqScore(text: string, f: PublicFaq) {
  const ut = tokens(text); const n = norm(text); const uc = concepts(text);
  let best = 0;
  for (const c of [f.question, ...(f.phrases ?? [])]) {
    const ct = tokens(c); if (!ct.length) continue;
    let s = (2 * overlap(ut, ct)) / (ut.length + ct.length || 1);
    const nc = norm(c);
    if (nc.length >= 4 && (n.includes(nc) || (nc.includes(n) && n.length >= 6))) s = Math.max(s, 0.95);
    const cc = concepts(c);
    if ([...uc].some((k) => cc.has(k) && !['greet', 'thanks', 'catalogue', 'drop'].includes(k))) s += 0.25;
    best = Math.max(best, Math.min(1, s));
  }
  return best;
}
/** Best answer of yours that is about the same topic (e.g. delivery), even if worded differently. */
function topicFaq(text: string, topic: string, faq: PublicFaq[]) {
  const on = faq.filter((f) => [f.question, ...(f.phrases ?? [])].some((c) => concepts(c).has(topic)));
  return on.length ? bestFaq(text, on) : null;
}
export function bestFaq(text: string, faq: PublicFaq[]) {
  let top: { f: PublicFaq; s: number } | null = null;
  for (const f of faq) { const s = faqScore(text, f); if (!top || s > top.s) top = { f, s }; }
  return top;
}

const GENERIC = new Set(['tee', 'tshirt', 'shirt', 'hoody', 'hoodie', 'top', 'oversize', 'oversized', 'vol', 'collection', 'edition', 'classic', 'unisex', 'kid', 'men', 'women', 'black', 'white', 'ivory']);
function matchProducts(text: string, products: PublicProduct[]) {
  const ut = tokens(text); const n = norm(text);
  const scored = products.map((p) => {
    if (p.sku && n.split(' ').includes(norm(p.sku))) return { p, s: 1 };
    const all = tokens(p.name); const key = all.filter((t) => !GENERIC.has(t));
    const use = key.length ? key : all;
    const hit = overlap(use, ut);
    return { p, s: hit ? hit / use.length : 0 };
  }).filter((x) => x.s >= 0.5).sort((a, b) => b.s - a.s);
  if (!scored.length) return [];
  const top = scored[0].s;
  return scored.filter((x) => x.s >= top - 0.01).map((x) => x.p);
}
function matchCollection(text: string, cat: PublicCatalog) {
  const ut = tokens(text);
  let best: { c: PublicCatalog['collections'][number]; s: number } | null = null;
  for (const c of cat.collections) {
    const nt = tokens(c.name); const vt = tokens(c.volume_label ?? '');
    let s = nt.length ? overlap(nt, ut) / nt.length : 0;
    if (vt.length >= 2 && overlap(vt, ut) === vt.length) s = Math.max(s, 1);
    if (!best || s > best.s) best = { c, s };
  }
  return best && best.s >= 0.5 ? best.c : null;
}
function matchCategory(text: string, products: PublicProduct[]) {
  const ut = tokens(text);
  const cats = [...new Set(products.map((p) => p.category).filter(Boolean))] as string[];
  return cats.find((c) => tokens(c).some((t) => ut.some((u) => same(u, t))));
}

/* ---------------- replies ---------------- */

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', '5XL'];
const sortSizes = (a: string[]) => [...a].sort((x, y) => {
  const i = SIZE_ORDER.indexOf(x.toUpperCase()), j = SIZE_ORDER.indexOf(y.toUpperCase());
  return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || x.localeCompare(y, undefined, { numeric: true });
});
const list = (a: string[]) => a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
export const priceText = (p: PublicProduct) => p.discount_percent > 0
  ? `${money0(effectivePrice(p.selling_price, p.discount_percent))} (was ${money0(p.selling_price)}, ${p.discount_percent}% off)`
  : money0(p.selling_price);

function defaultChips(ctx: BotCtx) {
  const c = ['What do you sell?', 'What sizes do you have?', 'How do I order?'];
  if ((ctx.catalog.launches ?? []).some((l) => new Date(l.launch_at).getTime() > Date.now())) c.push('When is the next drop?');
  for (const f of (ctx.catalog.faq ?? []).slice(0, 2)) c.push(f.question);
  return c.slice(0, 5);
}
const waLink = (ctx: BotCtx, msg: string): BotLink => ({ label: 'Chat on WhatsApp', href: ctx.whatsapp(msg), kind: 'whatsapp' });

function productReply(p: PublicProduct, cs: Set<string>, ctx: BotCtx): BotReply {
  const chart = p.size_chart_id ? (ctx.catalog.size_charts ?? []).find((c) => c.id === p.size_chart_id) : (ctx.catalog.size_charts ?? [])[0];
  const sizes = sortSizes(p.sizes ?? []), colors = p.colors ?? [];
  const lines: string[] = [];
  const focused = cs.has('size') || cs.has('price') || cs.has('color') || cs.has('stock') || cs.has('order');
  if (cs.has('price')) lines.push(`**${p.name}** is **${priceText(p)}**.`);
  if (cs.has('size')) lines.push(sizes.length ? `**${p.name}** comes in sizes **${list(sizes)}**.${p.fit_type ? ` It's ${/^[aeiou]/i.test(p.fit_type) ? 'an' : 'a'} ${p.fit_type.toLowerCase()} fit.` : ''}` : `Sizes for **${p.name}** are confirmed on WhatsApp.`);
  if (cs.has('color')) lines.push(colors.length ? `Colours: **${list(colors)}**.` : `Colour options for **${p.name}** are confirmed on WhatsApp.`);
  if (cs.has('stock')) lines.push(`Availability depends on your size and colour — message us on WhatsApp and we'll confirm right away.`);
  if (cs.has('order')) lines.push(`To order, tap **Order** below — WhatsApp opens with the design ready. ${ctx.site.howToOrder}`);
  if (!focused) {
    lines.push(`**${p.name}** — **${priceText(p)}**`);
    if (p.collection_name) lines.push(`From ${p.collection_name}.`);
    const d: string[] = [];
    if (sizes.length) d.push(`• Sizes: ${list(sizes)}`);
    if (colors.length) d.push(`• Colours: ${list(colors)}`);
    if (p.fit_type) d.push(`• Fit: ${p.fit_type}`);
    if (d.length) lines.push(d.join('\n'));
    if (p.description) lines.push(p.description.length > 220 ? p.description.slice(0, 217).trimEnd() + '…' : p.description);
  }
  const chips = ['How do I order?', 'Show me other designs'];
  if (chart && !cs.has('size')) chips.unshift(`Size chart for ${p.name}`);
  return {
    text: lines.join('\n\n'), productIds: [p.id],
    image: cs.has('size') && chart ? chart.image_path : undefined,
    links: cs.has('size') && !sizes.length || cs.has('stock') ? [waLink(ctx, `Hi VANGELUX! I'm asking about "${p.name}".`)] : undefined,
    chips,
  };
}

function needsOwner(topic: string, text: string, ctx: BotCtx, cs: Set<string>): BotReply {
  const extra = cs.has('delivery') || cs.has('payment') ? `\n\n${ctx.site.howToOrder}` : '';
  return {
    text: `Good question! I don't have the details on **${topic}** yet, so I've passed your question to the VANGELUX team.${extra}\n\nFor a quick answer, chat with us on WhatsApp.`,
    links: [waLink(ctx, `Hi VANGELUX! ${text}`)], unknown: true, chips: defaultChips(ctx),
  };
}

function timeLeft(ms: number) {
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60;
  return d > 0 ? `${d} day${d > 1 ? 's' : ''}${h ? ` ${h} hour${h > 1 ? 's' : ''}` : ''}` : h > 0 ? `${h} hour${h > 1 ? 's' : ''} ${m} min` : `${Math.max(1, m)} minute${m > 1 ? 's' : ''}`;
}

/** The chatbot's answer to one message. */
export function reply(text: string, ctx: BotCtx, state: BotState = {}): BotReply & { state: BotState } {
  const r = answer(text, ctx, state);
  return { ...r, state: { lastProductId: r.productIds?.length === 1 ? r.productIds[0] : state.lastProductId } };
}

function answer(text: string, ctx: BotCtx, state: BotState): BotReply {
  const { catalog, site } = ctx;
  const products = catalog.products ?? [];
  const cs = concepts(text);
  const ut = tokens(text);
  const faq = bestFaq(text, catalog.faq ?? []);

  // 1. Your own answers win when they clearly match
  if (faq && faq.s >= 0.55) {
    return { text: faq.f.answer, faqId: faq.f.id, chips: defaultChips(ctx),
      links: faq.f.link_url ? [faq.f.link_url.startsWith('/') ? { label: 'Open', to: faq.f.link_url, kind: 'page' } : { label: 'Open link', href: faq.f.link_url, kind: 'link' }] : undefined };
  }

  if (cs.has('voucher')) {
    const code = /VGX-?[A-Z0-9]{4}-?[A-Z0-9]{4}/i.exec(text)?.[0];
    if (code) return { text: `Here's where you can check voucher **${code.toUpperCase()}**:`, links: [{ label: 'Check my voucher', to: `/voucher/${code.toUpperCase()}`, kind: 'page' }] };
    return { text: `Yes! We have **VANGELUX gift vouchers** — they choose their own design and size. We send a voucher with its own code, QR code and barcode straight to WhatsApp, and it can be used in full or in part.\n\nTo check a voucher's balance, scan its QR code or type the code on the voucher page.`,
      links: [{ label: 'Gift vouchers', to: '/voucher', kind: 'page' }, waLink(ctx, "Hi VANGELUX! I'd like to buy a gift voucher.")] };
  }
  if (cs.has('xmascard')) return { text: `You can make a free VANGELUX Christmas card with a name, message and Bible verse — then share it on WhatsApp or your Story. 🎄`, links: [{ label: 'Make a Christmas card', to: '/christmas-card', kind: 'page' }] };

  // 2. Small talk
  if (cs.has('greet') && ut.length <= 3 && cs.size <= 2) {
    return { text: `Hi! 👋 I'm the VANGELUX assistant. Ask me about our designs, sizes, prices or the next drop.`, chips: defaultChips(ctx) };
  }
  if ((cs.has('thanks') || cs.has('bye')) && ut.length <= 4 && ![...cs].some((k) => !['thanks', 'bye', 'greet'].includes(k))) {
    return { text: cs.has('bye') ? 'God bless! 🙏 Come back anytime.' : "You're welcome! 🙏 Anything else I can help with?", chips: defaultChips(ctx) };
  }
  if (cs.has('human')) {
    return { text: 'Of course! Tap below to chat with the VANGELUX team on WhatsApp.', links: [waLink(ctx, 'Hi VANGELUX! I have a question.')] };
  }

  // 3. Topics only you can answer → use a close answer of yours, otherwise send the question to you
  const ownerTopic = Object.keys(OWNER_TOPICS).find((k) => cs.has(k));
  if (ownerTopic) {
    const tf = topicFaq(text, ownerTopic, catalog.faq ?? []);
    if (tf && tf.s >= 0.2) return { text: tf.f.answer, faqId: tf.f.id, chips: defaultChips(ctx) };
    return needsOwner(OWNER_TOPICS[ownerTopic], text, ctx, cs);
  }

  // 4. A specific design, collection or category
  const sizeChartAsk = /size chart for (.+)/i.exec(text);
  let found = matchProducts(sizeChartAsk ? sizeChartAsk[1] : text, products);
  const aboutIt = /\b(it|this|that|same|this one|that one)\b/.test(norm(text));
  if (!found.length && state.lastProductId && ut.length <= 7 && !cs.has('catalogue') && !cs.has('kids') && (aboutIt || !/\b(do you|you have|your|all|any)\b/.test(norm(text))) && (cs.has('size') || cs.has('price') || cs.has('color') || cs.has('stock') || (aboutIt && cs.has('order'))) && (aboutIt || ut.length <= 3)) {
    const last = products.find((p) => p.id === state.lastProductId); if (last) found = [last];
  }
  if (found.length === 1) return productReply(found[0], sizeChartAsk ? new Set(['size']) : cs, ctx);
  if (found.length > 1) {
    return { text: `I found ${found.length} designs that match. Which one do you mean?`, productIds: found.slice(0, 6).map((p) => p.id), chips: found.slice(0, 4).map((p) => p.name) };
  }
  const col = matchCollection(text, catalog);
  if (col) {
    const ps = products.filter((p) => p.collection_id === col.id);
    return {
      text: [`**${[col.volume_label, col.name].filter(Boolean).join(' — ')}**`, col.tagline, col.scripture ? `_${col.scripture}_` : '', col.description ?? '',
        ps.length ? `There ${ps.length === 1 ? 'is 1 piece' : `are ${ps.length} pieces`} in this collection:` : 'Pieces from this collection are coming soon.'].filter(Boolean).join('\n\n'),
      productIds: ps.slice(0, 6).map((p) => p.id), links: [{ label: 'See the collection', to: `/shop?c=${col.id}`, kind: 'page' }], chips: defaultChips(ctx),
    };
  }
  const category = matchCategory(text, products);
  if (category && !cs.has('delivery') && !cs.has('payment')) {
    const ps = products.filter((p) => p.category === category);
    if (ps.length === 1 && (cs.has('price') || cs.has('size') || cs.has('color'))) return productReply(ps[0], cs, ctx);
    return { text: `Here ${ps.length === 1 ? 'is the 1 piece' : `are the ${ps.length} pieces`} in **${category}**:`, productIds: ps.slice(0, 6).map((p) => p.id), links: [{ label: `All ${category.toLowerCase()}`, to: `/shop?t=${encodeURIComponent(category)}`, kind: 'page' }] };
  }

  // 5. General questions answered from the website
  if (cs.has('kids')) {
    const kidsP = products.filter((p) => /kid|child|boy|girl|junior/i.test(`${p.target_customer ?? ''} ${p.category ?? ''} ${p.name}`) || (p.sizes ?? []).some((z) => /\d+\s*-\s*\d+|yrs|years|y$/i.test(z)));
    if (kidsP.length) return { text: `Yes! Here are our pieces for kids:`, productIds: kidsP.slice(0, 6).map((p) => p.id) };
    return needsOwner('kids sizes', text, ctx, cs);
  }
  if (cs.has('size')) {
    const all = sortSizes([...new Set(products.flatMap((p) => p.sizes ?? []))]);
    const charts = catalog.size_charts ?? [];
    return {
      text: (all.length ? `Our designs come in sizes **${list(all)}** (each design shows its own sizes).` : 'Sizes are shown on each design.') +
        (charts.length ? `\n\nHere's our size chart${charts.length > 1 ? ` (${charts[0].name})` : ''}:` : '') +
        `\n\nTell me which design you like and I'll show its sizes — or send your height and usual size on WhatsApp and we'll help you choose.`,
      image: charts[0]?.image_path, chips: products.slice(0, 3).map((p) => `Sizes for ${p.name}`),
    };
  }
  if (cs.has('discount')) {
    const off = products.filter((p) => p.discount_percent > 0);
    return off.length
      ? { text: `Yes! These pieces are on offer right now:`, productIds: off.slice(0, 6).map((p) => p.id) }
      : { text: `There are no offers running right now. Join our drop alerts and you'll hear about offers and new drops first.`, links: [{ label: 'Get drop alerts', to: '/drop-alerts', kind: 'page' }] };
  }
  if (cs.has('price') && products.length) {
    const prices = products.map((p) => effectivePrice(p.selling_price, p.discount_percent));
    const lo = Math.min(...prices), hi = Math.max(...prices);
    return {
      text: lo === hi ? `Our pieces are **${money0(lo)}** each.` : `Our pieces range from **${money0(lo)}** to **${money0(hi)}**. Here are a few:`,
      productIds: [...products].sort((a, b) => effectivePrice(a.selling_price, a.discount_percent) - effectivePrice(b.selling_price, b.discount_percent)).slice(0, 4).map((p) => p.id),
      chips: defaultChips(ctx),
    };
  }
  if (cs.has('color') && products.length) {
    const all = [...new Set(products.flatMap((p) => p.colors ?? []))];
    return { text: all.length ? `Our designs come in **${list(all)}**. Ask me about a design to see its colours.` : 'Colours are shown on each design.', chips: products.slice(0, 3).map((p) => p.name) };
  }
  if (cs.has('stock')) {
    return { text: `Availability depends on the design, size and colour. Tell us what you'd like on WhatsApp and we'll confirm right away.`, links: [waLink(ctx, `Hi VANGELUX! Is this available? ${text}`)] };
  }
  if (cs.has('drop') || /\bwhen\b/.test(norm(text)) && cs.has('catalogue')) {
    const up = (catalog.launches ?? []).filter((l) => new Date(l.launch_at).getTime() > Date.now());
    if (up.length) {
      return {
        text: up.slice(0, 3).map((l) => {
          const at = new Date(l.launch_at);
          return `**${l.title}** drops in **${timeLeft(at.getTime() - Date.now())}** — ${at.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}.` +
            (l.product_count ? ` ${l.product_count} new piece${l.product_count > 1 ? 's' : ''}.` : '') + (l.subtitle ? `\n${l.subtitle}` : '');
        }).join('\n\n') + `\n\nWant a reminder? Join our WhatsApp drop alerts.`,
        image: up[0].image_path ?? undefined, links: [{ label: 'Get drop alerts', to: '/drop-alerts', kind: 'page' }],
      };
    }
    if (cs.has('drop') && !cs.has('catalogue')) {
      return { text: `There's no countdown running right now, but new pieces are always in the works. Join our drop alerts to be the first to know.`, links: [{ label: 'Get drop alerts', to: '/drop-alerts', kind: 'page' }] };
    }
  }
  if (cs.has('order')) {
    return { text: `${site.howToOrder}\n\nBrowse the shop, pick your design and size, then tap **Enquire on WhatsApp**.`, links: [{ label: 'Go to the shop', to: '/shop', kind: 'page' }, waLink(ctx, 'Hi VANGELUX! I would like to place an order.')] };
  }
  if (cs.has('contact')) {
    const l: BotLink[] = [waLink(ctx, 'Hi VANGELUX!')];
    if (site.instagram) l.push({ label: `Instagram ${site.instagramHandle ?? ''}`.trim(), href: site.instagram, kind: 'link' });
    if (site.email) l.push({ label: 'Email us', href: `mailto:${site.email}`, kind: 'link' });
    return { text: `You can reach us here:\n• WhatsApp: **${site.whatsappDisplay}**${site.email ? `\n• Email: **${site.email}**` : ''}${site.instagramHandle ? `\n• Instagram: **${site.instagramHandle}**` : ''}`, links: l };
  }
  if (cs.has('alerts')) return { text: `Leave your WhatsApp number and we'll message you when a new drop is coming.`, links: [{ label: 'Get drop alerts', to: '/drop-alerts', kind: 'page' }] };
  if (cs.has('wall')) return { text: `Our customers share photos wearing VANGELUX on the **Wear the Word** wall. Send us yours on WhatsApp and we'll add it!`, links: [{ label: 'See the wall', to: '/wear-the-word', kind: 'page' }, waLink(ctx, "Hi VANGELUX! Here's my photo wearing VANGELUX 🙌")] };
  if (cs.has('about')) {
    const story = (site.storyText ?? '').split(/(?<=[.?!])\s+/).slice(0, 2).join(' ');
    return { text: `${story}\n\n_${site.tagline}_`, links: [{ label: 'Read our story', to: '/story', kind: 'page' }] };
  }
  if (cs.has('catalogue')) {
    if (!products.length) return { text: 'New pieces are on the way! Join our drop alerts to be the first to know.', links: [{ label: 'Get drop alerts', to: '/drop-alerts', kind: 'page' }] };
    const cols = catalog.collections.map((c) => [c.volume_label, c.name].filter(Boolean).join(' — '));
    return {
      text: `We make faith-driven Christian streetwear${cols.length ? ` — collections: **${list(cols)}**` : ''}. Here are some of our pieces:`,
      productIds: products.slice(0, 4).map((p) => p.id), links: [{ label: `See all ${products.length}`, to: '/shop', kind: 'page' }],
    };
  }

  // 6. A weaker match with one of your answers is still better than nothing
  if (faq && faq.s >= 0.42) return { text: faq.f.answer, faqId: faq.f.id, chips: defaultChips(ctx) };

  // 7. Don't know → goes to the admin
  return {
    text: `I'm not sure about that one yet — I've sent your question to the VANGELUX team so they can teach me.\n\nFor a quick answer, chat with us on WhatsApp.`,
    links: [waLink(ctx, `Hi VANGELUX! ${text}`)], unknown: true, chips: defaultChips(ctx),
  };
}

export function welcome(ctx: BotCtx): BotReply {
  return { text: `Hi! 👋 I'm the VANGELUX assistant. Ask me anything about our designs, sizes, prices, how to order or the next drop.`, chips: defaultChips(ctx) };
}
