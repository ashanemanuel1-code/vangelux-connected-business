import { useMemo } from 'react';

/** Christmas season on the website: 1 December – 6 January (switches itself on and off). */
export function isChristmasSeason(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return m === 11 || (m === 0 && day <= 6);
}

/** Gently falling snow over the whole website (sits behind clicks, hidden for reduced motion). */
export function Snowfall({ count = 40 }: { count?: number }) {
  const flakes = useMemo(() => Array.from({ length: count }, (_, i) => {
    const r = (n: number) => { const x = Math.sin(i * 9301 + n * 49297) * 233280; return x - Math.floor(x); };
    return { left: r(1) * 100, size: 2 + r(2) * 4, dur: 9 + r(3) * 12, delay: -r(4) * 20, drift: (r(5) - 0.5) * 80, op: 0.35 + r(6) * 0.5 };
  }), [count]);
  return (
    <div className="xmas-snow pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {flakes.map((f, i) => (
        <span key={i} className="xmas-flake" style={{ left: `${f.left}%`, width: f.size, height: f.size, opacity: f.op, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, ['--drift' as string]: `${f.drift}px` }} />
      ))}
    </div>
  );
}

/** A string of twinkling gold lights across the top of the hero. */
export function ChristmasLights({ count = 24 }: { count?: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-16 z-10 h-10 sm:top-20" aria-hidden>
      <svg className="absolute inset-x-0 top-0 h-6 w-full" preserveAspectRatio="none" viewBox="0 0 100 10"><path d="M0 1 Q 12.5 9 25 1 T 50 1 T 75 1 T 100 1" fill="none" stroke="rgba(201,162,74,0.35)" strokeWidth="0.3" /></svg>
      {Array.from({ length: count }, (_, i) => {
        const x = (i + 0.5) / count; const y = Math.abs(Math.sin(x * Math.PI * 4)) * 14 + 4;
        return <span key={i} className="xmas-bulb" style={{ left: `${x * 100}%`, top: y, animationDelay: `${(i % 6) * 0.35}s` }} />;
      })}
    </div>
  );
}

/** Small festive greeting shown above the hero title. */
export function ChristmasGreeting() {
  return (
    <div className="intro-rise mb-6 inline-flex flex-col items-center gap-1 lg:items-start" style={{ animationDelay: '150ms' }}>
      <p className="xmas-greet font-display text-sm tracking-[0.35em] text-gold-light">✦ MERRY CHRISTMAS ✦</p>
      <p className="text-xs italic text-neutral-400">“For unto you is born this day… a Saviour, which is Christ the Lord.” — Luke 2:11</p>
    </div>
  );
}
