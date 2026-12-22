import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';
import { asset } from './brand';
import { wrap, spaced } from '../showroom/verseImage';

export type VoucherTheme = 'christmas' | 'classic' | 'ivory';
export type VoucherArt = {
  code: string; amount: number; recipient_name?: string | null; from_name?: string | null; message?: string | null;
  expires_on?: string | null; theme?: VoucherTheme | string | null;
};
export const SITE_URL = 'https://www.vangelux.com/';
export const voucherUrl = (code: string) => `${SITE_URL}#/voucher/${encodeURIComponent(code)}`;
const lkr = (n: number) => `LKR ${Math.round(n).toLocaleString('en-US')}`;

const THEMES: Record<VoucherTheme, { bg: string; bg2: string; ink: string; soft: string; gold: string; panel: string; panelInk: string; accent?: string }> = {
  christmas: { bg: '#0b0b0b', bg2: '#1a0d0d', ink: '#f4f1ea', soft: '#a3a3a3', gold: '#c9a24a', panel: '#f4f1ea', panelInk: '#0b0b0b', accent: '#9e2a2b' },
  classic:   { bg: '#0b0b0b', bg2: '#151515', ink: '#f4f1ea', soft: '#a3a3a3', gold: '#c9a24a', panel: '#f4f1ea', panelInk: '#0b0b0b' },
  ivory:     { bg: '#f4f1ea', bg2: '#e9e2d2', ink: '#0b0b0b', soft: '#6b6b6b', gold: '#a8832f', panel: '#ffffff', panelInk: '#0b0b0b' },
};

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

/** Draws a gift voucher (1800×1000) with its own QR code and barcode. */
export async function drawVoucher(v: VoucherArt, contact: { whatsapp: string }): Promise<HTMLCanvasElement> {
  const W = 1800, H = 1000;
  const t = THEMES[(v.theme as VoucherTheme) in THEMES ? (v.theme as VoucherTheme) : 'christmas'];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  try { await Promise.all([document.fonts.load('600 64px Cinzel'), document.fonts.load('400 30px Inter'), document.fonts.load('600 30px Inter')]); } catch { /* fallback fonts */ }
  const [emblem, logo] = await Promise.all([loadImg(asset('brand/emblem-gold.png')), loadImg(asset(v.theme === 'ivory' ? 'brand/logo-black.png' : 'brand/logo-white.png'))]);

  // background
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, t.bg); bg.addColorStop(1, t.bg2);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.3, H * 0.35, 0, W * 0.3, H * 0.35, 900);
  glow.addColorStop(0, v.theme === 'ivory' ? 'rgba(201,162,74,0.18)' : 'rgba(201,162,74,0.16)'); glow.addColorStop(1, 'rgba(201,162,74,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  if (emblem) { g.globalAlpha = v.theme === 'ivory' ? 0.06 : 0.05; const s = 900; g.drawImage(emblem, W * 0.38 - s / 2, H / 2 - (s * emblem.height / emblem.width) / 2, s, s * emblem.height / emblem.width); g.globalAlpha = 1; }

  // Christmas touches: snow dots, ribbon, star
  if (v.theme === 'christmas') {
    for (let i = 0; i < 90; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W * 0.66, y = (Math.cos(i * 37.3) * 0.5 + 0.5) * H, r = 1 + ((i * 13) % 4) * 0.7;
      g.fillStyle = `rgba(255,255,255,${0.08 + ((i * 7) % 10) / 60})`; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    // crimson ribbon edged in gold, with a royal-blue stripe beside it
    g.fillStyle = '#c8102e'; g.fillRect(1124, 0, 40, H);
    g.fillStyle = '#e7c873'; g.fillRect(1120, 0, 4, H); g.fillRect(1164, 0, 4, H);
    g.fillStyle = '#2547c9'; g.fillRect(1176, 0, 12, H);
    const blue = g.createRadialGradient(W * 0.05, H, 0, W * 0.05, H, 700); blue.addColorStop(0, 'rgba(37,71,201,0.28)'); blue.addColorStop(1, 'rgba(37,71,201,0)');
    g.fillStyle = blue; g.fillRect(0, 0, W, H);
  }
  // frame
  g.strokeStyle = t.gold; g.globalAlpha = 0.55; g.lineWidth = 2; g.strokeRect(40, 40, W - 80, H - 80); g.globalAlpha = 1;

  // left: brand, title, amount, names
  const L = 110;
  if (logo) { const w = 330, h = (logo.height / logo.width) * w; g.drawImage(logo, L, 110, w, h); }
  g.textAlign = 'left'; g.fillStyle = t.gold; g.font = '600 30px Cinzel, Georgia, serif';
  spacedLeft(g, v.theme === 'christmas' ? 'CHRISTMAS GIFT VOUCHER' : 'GIFT VOUCHER', L, 290, 9);
  g.fillStyle = t.ink; g.font = '600 150px Cinzel, Georgia, serif'; g.fillText(lkr(v.amount), L - 6, 450);
  g.fillStyle = t.gold; g.fillRect(L, 490, 120, 3);

  let y = 570;
  g.font = '400 30px Inter, system-ui, sans-serif';
  const line = (label: string, value: string) => { g.fillStyle = t.soft; g.fillText(label, L, y); g.fillStyle = t.ink; g.font = '600 38px Inter, system-ui, sans-serif'; g.fillText(value, L + 120, y); g.font = '400 30px Inter, system-ui, sans-serif'; y += 62; };
  if (v.recipient_name) line('To', v.recipient_name);
  if (v.from_name) line('From', v.from_name);
  if (v.message) {
    g.fillStyle = t.ink; g.font = 'italic 400 32px Georgia, serif';
    for (const ln of wrap(g, `“${v.message}”`, 900).slice(0, 3)) { g.fillText(ln, L, y + 8); y += 46; }
  }

  // bottom line
  g.font = '400 24px Inter, system-ui, sans-serif'; g.fillStyle = t.soft;
  const line1 = [v.expires_on ? `Valid until ${new Date(v.expires_on + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'No expiry date', 'Use in full or in part'].join('   ·   ');
  g.fillText(line1, L, H - 132);
  g.fillText(`Order on WhatsApp ${contact.whatsapp}   ·   vangelux.com`, L, H - 92);

  // right panel: QR + code + barcode
  const PX = 1230, PY = 110, PW = 460, PH = 780;
  g.fillStyle = t.panel; roundRect(g, PX, PY, PW, PH, 28); g.fill();
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, voucherUrl(v.code), { width: 340, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b0b0b', light: '#ffffff' } });
  g.drawImage(qr, PX + (PW - 340) / 2, PY + 50, 340, 340);
  g.textAlign = 'center'; g.fillStyle = t.panelInk;
  g.font = '400 22px Inter, system-ui, sans-serif'; spaced(g, 'SCAN TO CHECK BALANCE', PX + PW / 2, PY + 432, 4);
  g.font = '600 46px "Courier New", ui-monospace, monospace'; g.fillText(v.code, PX + PW / 2, PY + 510);
  const bc = document.createElement('canvas');
  JsBarcode(bc, v.code, { format: 'CODE128', displayValue: false, margin: 0, height: 120, width: 3, background: '#ffffff', lineColor: '#0b0b0b' });
  const bw = Math.min(PW - 60, bc.width), bh = 130;
  g.fillStyle = '#ffffff'; g.fillRect(PX + (PW - bw) / 2 - 10, PY + 560, bw + 20, bh + 20);
  g.drawImage(bc, PX + (PW - bw) / 2, PY + 570, bw, bh);
  g.font = '400 20px Inter, system-ui, sans-serif'; g.fillStyle = '#6b6b6b'; g.fillText('Not exchangeable for cash', PX + PW / 2, PY + PH - 30);
  g.textAlign = 'left';
  return c;
}

function spacedLeft(g: CanvasRenderingContext2D, text: string, x: number, y: number, gap: number) {
  for (const ch of text) { g.fillText(ch, x, y); x += g.measureText(ch).width + gap; }
}
function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not create the picture'))), 'image/png'));

/** Pulls a voucher code out of whatever a scan returns (the QR has a link, the barcode has the code). */
export function codeFromScan(text: string) {
  const m = /VGX-?([A-Z0-9]{4})-?([A-Z0-9]{4})/i.exec(decodeURIComponent(text || ''));
  return m ? `VGX-${m[1]}-${m[2]}`.toUpperCase() : null;
}
