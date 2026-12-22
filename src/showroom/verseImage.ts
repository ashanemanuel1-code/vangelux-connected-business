import { asset } from '../lib/brand';

/** Draws the verse of the day as a branded 1080×1920 Instagram/WhatsApp Story picture. */
export async function makeVerseImage(verse: string, ref: string, handle: string): Promise<Blob> {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  try { await Promise.all([document.fonts.load('600 64px Cinzel'), document.fonts.load('400 30px Inter')]); } catch { /* use fallback fonts */ }
  const load = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const [emblem, logo] = await Promise.all([load(asset('brand/emblem-gold.png')), load(asset('brand/logo-white.png'))]);

  // background: deep black with soft gold light
  g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, a: number) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(201,162,74,${a})`); gr.addColorStop(1, 'rgba(201,162,74,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
  glow(W * 0.5, H * 0.42, 900, 0.18); glow(W * 0.1, H * 0.95, 600, 0.08);
  // thin gold frame
  g.strokeStyle = 'rgba(201,162,74,0.45)'; g.lineWidth = 2; g.strokeRect(60, 60, W - 120, H - 120);

  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (emblem) { const w = 200, h = (emblem.height / emblem.width) * w; g.drawImage(emblem, (W - w) / 2, 250, w, h); }
  g.fillStyle = '#c9a24a'; g.font = '600 30px Cinzel, Georgia, serif';
  spaced(g, 'VERSE OF THE DAY', W / 2, 560, 12);

  // verse — wrap and shrink to fit the middle of the picture
  const text = `“${verse}”`;
  let size = 72, lines: string[] = [];
  for (; size >= 40; size -= 4) {
    g.font = `600 ${size}px Cinzel, Georgia, serif`;
    lines = wrap(g, text, W - 240);
    if (lines.length * size * 1.45 <= 820) break;
  }
  const lh = size * 1.45, top = 1010 - (lines.length * lh) / 2 + size;
  g.fillStyle = '#f4f1ea';
  lines.forEach((l, i) => g.fillText(l, W / 2, top + i * lh));
  const after = top + (lines.length - 1) * lh;
  g.fillStyle = '#c9a24a'; g.fillRect(W / 2 - 40, after + 60, 80, 2);
  g.font = '400 32px Inter, system-ui, sans-serif'; g.fillStyle = '#a3a3a3';
  spaced(g, `${ref.toUpperCase()} · KJV`, W / 2, after + 130, 6);

  if (logo) { const w = 360, h = (logo.height / logo.width) * w; g.drawImage(logo, (W - w) / 2, H - 330, w, h); }
  g.font = '400 30px Inter, system-ui, sans-serif'; g.fillStyle = '#c9a24a';
  g.fillText(handle, W / 2, H - 150);

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not create the picture'))), 'image/png'));
}

export function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = []; let line = '';
  for (const w of text.split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/** Letter-spaced text (canvas has no letter-spacing everywhere yet). */
export function spaced(g: CanvasRenderingContext2D, text: string, cx: number, y: number, gap: number) {
  const chars = [...text]; const widths = chars.map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = cx - total / 2; const align = g.textAlign; g.textAlign = 'left';
  chars.forEach((ch, i) => { g.fillText(ch, x, y); x += widths[i] + gap; });
  g.textAlign = align;
}

/** Opens the phone's share sheet (Instagram, WhatsApp…) or downloads the picture on a computer. */
export async function shareOrDownload(blob: Blob, filename: string, text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}
