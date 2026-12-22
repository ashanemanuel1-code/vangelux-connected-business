import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, ImagePlus, Loader2, ScanLine } from 'lucide-react';
import { codeFromScan } from '../lib/voucherImage';

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
function makeDetector(): Detector | null {
  const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  try { return BD ? new BD({ formats: ['qr_code', 'code_128'] }) : null; } catch { return null; }
}
/** Reads a QR code or barcode from a frame (phone's own detector first, then jsQR for QR codes). */
async function readFrame(src: HTMLVideoElement | HTMLImageElement, w: number, h: number, det: Detector | null, canvas: HTMLCanvasElement) {
  if (det) { try { const r = await det.detect(src); const hit = r.map((x) => codeFromScan(x.rawValue)).find(Boolean); if (hit) return hit; } catch { /* fall back */ } }
  const scale = Math.min(1, 1000 / Math.max(w, h));
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  const g = canvas.getContext('2d', { willReadFrequently: true })!; g.drawImage(src, 0, 0, canvas.width, canvas.height);
  const img = g.getImageData(0, 0, canvas.width, canvas.height);
  const q = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
  return q ? codeFromScan(q.data) : null;
}

/** Scan a voucher's QR code / barcode with the camera, from a photo, or type the code. */
export function VoucherScanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const photo = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState<'starting' | 'on' | 'off'>('starting');
  const [typed, setTyped] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null; let stop = false;
    const det = makeDetector();
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setLive('off'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
        if (stop) return;
        const v = video.current!; v.srcObject = stream; await v.play(); setLive('on');
        const tick = async () => {
          if (stop || done.current) return;
          if (v.videoWidth) { const code = await readFrame(v, v.videoWidth, v.videoHeight, det, canvas.current); if (code && !done.current) { done.current = true; navigator.vibrate?.(60); onCode(code); return; } }
          setTimeout(tick, 250);
        };
        tick();
      } catch { setLive('off'); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [onCode]);

  async function fromPhoto(f?: File) {
    if (!f) return; setBusy(true); setMsg('');
    const url = URL.createObjectURL(f);
    const img = new Image(); img.src = url;
    try { await img.decode(); const code = await readFrame(img, img.naturalWidth, img.naturalHeight, makeDetector(), canvas.current);
      if (code) { done.current = true; onCode(code); } else setMsg('Couldn’t read a code in that photo. Try again closer to the QR code, or type the code.'); }
    catch { setMsg('Couldn’t open that photo.'); }
    finally { URL.revokeObjectURL(url); setBusy(false); }
  }
  function submitTyped(e: React.FormEvent) {
    e.preventDefault(); const code = codeFromScan(typed.replace(/\s/g, ''));
    if (code) onCode(code); else setMsg('Codes look like VGX-ABCD-2345');
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
        <video ref={video} playsInline muted className={`h-full w-full object-cover ${live === 'on' ? '' : 'hidden'}`} />
        {live === 'on' && <>
          <div className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-gold/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          <div className="scan-line pointer-events-none absolute inset-x-[20%] top-[18%] h-0.5 bg-gold" />
          <p className="absolute inset-x-0 bottom-3 text-center text-xs text-white/90">Point at the QR code or barcode on the voucher</p>
        </>}
        {live === 'starting' && <div className="flex h-full items-center justify-center text-white/70"><Loader2 className="h-6 w-6 animate-spin" /></div>}
        {live === 'off' && (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-white/80">
            <ScanLine className="h-8 w-8 text-gold" />
            <p>Take a photo of the voucher’s QR code or barcode.</p>
            <button type="button" onClick={() => photo.current?.click()} disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-sm font-semibold text-ink">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} Take photo
            </button>
          </div>
        )}
      </div>
      {live === 'on' && <button type="button" onClick={() => photo.current?.click()} className="flex items-center gap-2 text-xs font-semibold text-gold-dark"><ImagePlus className="h-4 w-4" /> Use a photo instead</button>}
      <input ref={photo} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { fromPhoto(e.target.files?.[0]); e.target.value = ''; }} />
      <form onSubmit={submitTyped} className="flex gap-2">
        <input className="field font-mono uppercase tracking-wider" placeholder="or type the code: VGX-ABCD-2345" value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} />
        <button className="shrink-0 rounded-xl bg-ink px-4 text-sm font-semibold text-ivory">Find</button>
      </form>
      {msg && <p className="text-sm text-red-700">{msg}</p>}
    </div>
  );
}
