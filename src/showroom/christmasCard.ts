import { asset } from '../lib/brand';
import { wrap, spaced } from './verseImage';

export const CARD_VERSES = [
  { k: 'luke211', ref: 'Luke 2:11', text: 'For unto you is born this day in the city of David a Saviour, which is Christ the Lord.' },
  { k: 'luke214', ref: 'Luke 2:14', text: 'Glory to God in the highest, and on earth peace, good will toward men.' },
  { k: 'matt123', ref: 'Matthew 1:23', text: 'They shall call his name Emmanuel, which being interpreted is, God with us.' },
  { k: 'isa96', ref: 'Isaiah 9:6', text: 'For unto us a child is born, unto us a son is given … and his name shall be called Wonderful, Counsellor, The mighty God, The Prince of Peace.' },
  { k: 'john316', ref: 'John 3:16', text: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.' },
];
export const CARD_MESSAGES = [
  'Wishing you a blessed Christmas and a joyful New Year.',
  'May the light of Christ fill your home this Christmas.',
  'Merry Christmas! Jesus is the reason for the season.',
  'Thank you for being a blessing this year. Merry Christmas!',
];
export type CardDesign = 'star' | 'royal' | 'ivory' | 'midnight';
export type CardInput = { to: string; from: string; message: string; verse: string; design: CardDesign; format: 'post' | 'story' };

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const rnd = (i: number, n: number) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };

function star(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, inner = 0.42, points = 5) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / points, rr = i % 2 ? r * inner : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath();
}
function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, color.replace('A', String(a))); gr.addColorStop(1, color.replace('A', '0'));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Draws a VANGELUX Christmas card (1080×1350 post or 1080×1920 story). */
export async function drawCard(o: CardInput): Promise<HTMLCanvasElement> {
  const W = 1080, H = o.format === 'story' ? 1920 : 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  try { await Promise.all([document.fonts.load('600 80px Cinzel'), document.fonts.load('400 34px Inter')]); } catch { /* fallback */ }
  const light = o.design === 'ivory';
  const logo = await loadImg(asset(light ? 'brand/logo-black.png' : 'brand/logo-white.png'));
  const ink = light ? '#0b0b0b' : '#f4f1ea', soft = light ? '#5f5a50' : '#b9b4aa', gold = light ? '#a8832f' : '#d4b05a';
  const story = o.format === 'story';
  const artH = story ? 760 : 520;

  // ----- background + art -----
  if (o.design === 'star') {
    g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, W, H);
    glow(g, W / 2, artH * 0.5, 700, 'rgba(201,162,74,A)', 0.22);
    g.save(); g.translate(W / 2, artH * 0.5); g.strokeStyle = 'rgba(231,200,115,0.18)'; g.lineWidth = 2;
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 90, Math.sin(a) * 90); g.lineTo(Math.cos(a) * (i % 2 ? 330 : 470), Math.sin(a) * (i % 2 ? 330 : 470)); g.stroke(); }
    g.restore();
    glow(g, W / 2, artH * 0.5, 200, 'rgba(255,240,200,A)', 0.55);
    g.fillStyle = '#e7c873'; star(g, W / 2, artH * 0.5, 110); g.fill();
    g.fillStyle = '#fff6dc'; star(g, W / 2, artH * 0.5, 40); g.fill();
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + rnd(i, 3) * 0.45})`; g.beginPath(); g.arc(rnd(i, 1) * W, rnd(i, 2) * H, 1 + rnd(i, 4) * 3, 0, Math.PI * 2); g.fill(); }
  } else if (o.design === 'royal') {
    // royal blue velvet, crimson ribbon, gold star and baubles
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0a1a4f'); bg.addColorStop(0.55, '#14307f'); bg.addColorStop(1, '#081236');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    glow(g, W * 0.5, artH * 0.42, 620, 'rgba(91,140,255,A)', 0.35);
    glow(g, W * 0.15, H * 0.9, 500, 'rgba(200,16,46,A)', 0.25);
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(230,236,255,${0.12 + rnd(i, 9) * 0.4})`; g.beginPath(); g.arc(rnd(i, 10) * W, rnd(i, 11) * H, 0.8 + rnd(i, 12) * 2.4, 0, Math.PI * 2); g.fill(); }
    // crimson ribbon with a gold edge, across the top corner
    g.save(); g.translate(W, 0); g.rotate(Math.PI / 4);
    g.fillStyle = '#c8102e'; g.fillRect(-60, 150, 520, 70); g.fillStyle = '#e7c873'; g.fillRect(-60, 146, 520, 4); g.fillRect(-60, 220, 520, 4);
    g.restore();
    // hanging baubles
    const baubles: [number, number, number, string][] = [[W * 0.24, 0.36, 44, '#c8102e'], [W * 0.5, 0.2, 64, '#e7c873'], [W * 0.74, 0.4, 40, '#c8102e']];
    for (const [bx, f, r, col] of baubles) {
      const by = artH * f + r * 1.6;
      g.strokeStyle = 'rgba(231,200,115,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, 40); g.lineTo(bx, by - r - 8); g.stroke();
      g.fillStyle = '#c9a24a'; g.fillRect(bx - r * 0.25, by - r - 10, r * 0.5, 12);
      const bg2 = g.createRadialGradient(bx - r * 0.35, by - r * 0.35, r * 0.1, bx, by, r); bg2.addColorStop(0, '#fff'); bg2.addColorStop(0.25, col); bg2.addColorStop(1, col === '#e7c873' ? '#8a6a2a' : '#6e0a1a');
      g.fillStyle = bg2; g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(bx, by, r, r * 0.3, 0, 0, Math.PI * 2); g.stroke();
    }
    const sy = artH * 0.8;
    glow(g, W / 2, sy, 260, 'rgba(255,240,200,A)', 0.45);
    g.save(); g.translate(W / 2, sy); g.strokeStyle = 'rgba(231,200,115,0.28)'; g.lineWidth = 2;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r2 = i % 2 ? 150 : 210; g.beginPath(); g.moveTo(Math.cos(a) * 70, Math.sin(a) * 70); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); g.stroke(); }
    g.restore();
    g.fillStyle = '#e7c873'; star(g, W / 2, sy, 70); g.fill();
    g.fillStyle = '#fff6dc'; star(g, W / 2, sy, 26); g.fill();
  } else if (o.design === 'midnight') {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#060b1d'); sky.addColorStop(0.6, '#0e1730'); sky.addColorStop(1, '#0b0b0b');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + rnd(i, 5) * 0.6})`; g.fillRect(rnd(i, 6) * W, rnd(i, 7) * artH * 1.1, rnd(i, 8) > 0.92 ? 3 : 1.6, rnd(i, 8) > 0.92 ? 3 : 1.6); }
    const sx = W * 0.68, sy = artH * 0.28;
    glow(g, sx, sy, 300, 'rgba(255,236,190,A)', 0.35);
    g.strokeStyle = 'rgba(255,236,190,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - 40, artH + 40); g.stroke();
    g.fillStyle = '#fff3d2'; star(g, sx, sy, 46, 0.3, 4); g.fill(); star(g, sx, sy, 26, 0.3, 4); g.fill();
    // hills + stable
    g.fillStyle = '#05070f';
    g.beginPath(); g.moveTo(0, artH); g.quadraticCurveTo(W * 0.25, artH - 120, W * 0.5, artH - 40); g.quadraticCurveTo(W * 0.78, artH + 30, W, artH - 90); g.lineTo(W, artH + 230); g.lineTo(0, artH + 230); g.fill();
    const bx = W * 0.62, by = artH - 26;
    g.beginPath(); g.moveTo(bx - 70, by); g.lineTo(bx, by - 70); g.lineTo(bx + 70, by); g.lineTo(bx + 56, by); g.lineTo(bx + 56, by + 50); g.lineTo(bx - 56, by + 50); g.lineTo(bx - 56, by); g.fill();
    g.fillStyle = 'rgba(255,214,140,0.85)'; g.fillRect(bx - 16, by + 12, 32, 38);
    const fade = g.createLinearGradient(0, artH + 40, 0, artH + 220); fade.addColorStop(0, 'rgba(11,11,11,0)'); fade.addColorStop(1, '#0b0b0b');
    g.fillStyle = fade; g.fillRect(0, artH + 40, W, 180); g.fillStyle = '#0b0b0b'; g.fillRect(0, artH + 219, W, H - artH - 219);
  } else {
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W, H);
    glow(g, W / 2, artH * 0.55, 600, 'rgba(201,162,74,A)', 0.16);
    // gold line-art tree
    const cx = W / 2, top = artH * 0.1, base = artH * 0.9, s = (base - top) / 162;
    g.save(); g.translate(cx - 60 * s, top); g.scale(s, s);
    g.strokeStyle = '#a8832f'; g.lineWidth = 2.2; g.lineJoin = 'round';
    g.beginPath(); for (const [x, y] of [[60,22],[36,62],[48,62],[24,102],[38,102],[12,146],[108,146],[82,102],[96,102],[72,62],[84,62],[60,22]]) g.lineTo(x, y); g.stroke();
    g.strokeRect(54, 146, 12, 14);
    g.globalAlpha = 0.5; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(42, 60); g.quadraticCurveTo(60, 72, 78, 60); g.moveTo(30, 100); g.quadraticCurveTo(60, 116, 90, 100); g.moveTo(18, 144); g.quadraticCurveTo(60, 158, 102, 144); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    for (const [x, y, col] of [[52,58,'#c9a24a'],[70,66,'#9e2a2b'],[44,92,'#0b0b0b'],[66,98,'#c9a24a'],[84,88,'#9e2a2b'],[34,128,'#9e2a2b'],[54,132,'#c9a24a'],[76,126,'#0b0b0b'],[94,134,'#c9a24a']] as [number, number, string][]) { g.fillStyle = col; g.beginPath(); g.arc(x, y, 2.8, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#c9a24a'; star(g, 60, 14, 10); g.fill();
    g.restore();
  }

  // ----- text -----
  g.textAlign = 'center';
  let y = artH + (o.design === 'midnight' ? 170 : 110);
  g.fillStyle = gold; g.font = '600 26px Cinzel, Georgia, serif'; spaced(g, o.to.trim() ? `DEAR ${o.to.trim().toUpperCase()}` : 'A CHRISTMAS GREETING', W / 2, y, 8);
  y += story ? 130 : 110;
  g.fillStyle = ink; g.font = `600 ${story ? 112 : 96}px Cinzel, Georgia, serif`; g.fillText('Merry Christmas', W / 2, y);
  y += 40; g.fillStyle = gold; g.fillRect(W / 2 - 50, y, 100, 3);
  y += story ? 90 : 72;
  g.fillStyle = ink; g.font = `400 ${story ? 40 : 36}px Inter, system-ui, sans-serif`;
  for (const ln of wrap(g, o.message.trim() || CARD_MESSAGES[0], W - 220).slice(0, story ? 5 : 3)) { g.fillText(ln, W / 2, y); y += story ? 58 : 52; }
  const v = CARD_VERSES.find((x) => x.k === o.verse) ?? CARD_VERSES[0];
  y += story ? 50 : 26;
  g.fillStyle = soft; g.font = `italic 400 ${story ? 34 : 30}px Georgia, serif`;
  for (const ln of wrap(g, `“${v.text}”`, W - 260).slice(0, story ? 5 : 3)) { g.fillText(ln, W / 2, y); y += story ? 50 : 44; }
  g.fillStyle = gold; g.font = '600 22px Inter, system-ui, sans-serif'; spaced(g, `${v.ref.toUpperCase()} · KJV`, W / 2, y + 12, 4);
  if (o.from.trim()) { y += story ? 120 : 90; g.fillStyle = ink; g.font = `italic 400 ${story ? 44 : 38}px Georgia, serif`; g.fillText(`With love, ${o.from.trim()}`, W / 2, y); }

  // ----- footer -----
  if (logo) { const w = 210, h = (logo.height / logo.width) * w; g.globalAlpha = 0.9; g.drawImage(logo, (W - w) / 2, H - 100 - h, w, h); g.globalAlpha = 1; }
  g.fillStyle = soft; g.font = '400 20px Inter, system-ui, sans-serif'; spaced(g, 'VANGELUX.COM', W / 2, H - 62, 6);
  g.strokeStyle = gold; g.globalAlpha = 0.4; g.lineWidth = 2; g.strokeRect(36, 36, W - 72, H - 72); g.globalAlpha = 1;
  return c;
}
