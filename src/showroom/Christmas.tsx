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
    const kind = r(7) < 0.1 ? 'gold' : r(7) < 0.17 ? 'blue' : '';
    return { left: r(1) * 100, size: (kind ? 3 : 2) + r(2) * 4, dur: 9 + r(3) * 12, delay: -r(4) * 20, drift: (r(5) - 0.5) * 80, op: 0.35 + r(6) * 0.5, kind };
  }), [count]);
  return (
    <div className="xmas-snow pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {flakes.map((f, i) => (
        <span key={i} className={`xmas-flake ${f.kind ? `xmas-flake--${f.kind}` : ''}`} style={{ left: `${f.left}%`, width: f.size, height: f.size, opacity: f.op, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, ['--drift' as string]: `${f.drift}px` }} />
      ))}
    </div>
  );
}

/** A string of twinkling gold lights across the top of the hero. */
export function ChristmasLights({ count = 24 }: { count?: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-16 z-10 h-10 sm:top-20" aria-hidden>
      <svg className="absolute inset-x-0 top-0 h-6 w-full" preserveAspectRatio="none" viewBox="0 0 100 10"><path d="M0 1 Q 12.5 9 25 1 T 50 1 T 75 1 T 100 1" fill="none" stroke="rgba(201,162,74,0.5)" strokeWidth="0.35" /></svg>
      {Array.from({ length: count }, (_, i) => {
        const x = (i + 0.5) / count; const y = Math.abs(Math.sin(x * Math.PI * 4)) * 14 + 4;
        return <span key={i} className={`xmas-bulb xmas-bulb--${['gold', 'red', 'blue', 'ivory'][i % 4]}`} style={{ left: `${x * 100}%`, top: y, animationDelay: `${(i * 0.14).toFixed(2)}s` }} />;
      })}
    </div>
  );
}

/** Small festive greeting shown above the hero title. */
export function ChristmasGreeting() {
  return (
    <div className="intro-rise mb-6 inline-flex flex-col items-center gap-1 lg:items-start" style={{ animationDelay: '150ms' }}>
      <p className="font-display text-sm tracking-[0.35em]"><span className="xmas-star-red">✦</span> <span className="xmas-greet">MERRY CHRISTMAS</span> <span className="xmas-star-blue">✦</span></p>
      <p className="text-xs italic text-neutral-400">“For unto you is born this day… a Saviour, which is Christ the Lord.” — Luke 2:11</p>
    </div>
  );
}

/**
 * Minimal gold line-art Christmas tree: the outline draws itself, then the star lights up,
 * the ornaments appear one by one and keep softly twinkling.
 */
export function ChristmasTree({ className = '' }: { className?: string }) {
  const ornaments: [number, number, string][] = [
    [52, 58, '#e7c873'], [70, 66, '#d1213b'], [44, 92, '#4f7dff'], [66, 98, '#e7c873'], [84, 88, '#d1213b'],
    [34, 128, '#4f7dff'], [54, 132, '#e7c873'], [76, 126, '#d1213b'], [94, 134, '#4f7dff'],
  ];
  return (
    <svg viewBox="0 0 120 170" className={`xmas-tree ${className}`} aria-hidden>
      <defs>
        <radialGradient id="xmas-star-glow"><stop offset="0" stopColor="#f6e3a6" stopOpacity="0.9" /><stop offset="1" stopColor="#f6e3a6" stopOpacity="0" /></radialGradient>
      </defs>
      <path className="xmas-fill" d="M60 22 L36 62 L48 62 L24 102 L38 102 L12 146 L108 146 L82 102 L96 102 L72 62 L84 62 Z M54 146 L54 160 L66 160 L66 146 Z" fill="#0b0b0b" fillOpacity="0.88" />
      {/* outline: three tiers + trunk, drawn as one stroke */}
      <path className="xmas-draw" pathLength={1}
        d="M60 22 L36 62 L48 62 L24 102 L38 102 L12 146 L108 146 L82 102 L96 102 L72 62 L84 62 Z M54 146 L54 160 L66 160 L66 146"
        fill="none" stroke="#c9a24a" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      {/* garland swags */}
      <path className="xmas-draw xmas-draw-late" pathLength={1} d="M42 60 Q60 72 78 60 M30 100 Q60 116 90 100 M18 144 Q60 158 102 144"
        fill="none" stroke="#c9a24a" strokeOpacity="0.45" strokeWidth="0.9" strokeDasharray="0.02 0.02" />
      {ornaments.map(([x, y, c], i) => (
        <circle key={i} cx={x} cy={y} r="2.6" fill={c} className="xmas-ornament" style={{ animationDelay: `${2.2 + i * 0.18}s, ${3.8 + (i % 4) * 0.5}s` }} />
      ))}
      <g className="xmas-star">
        <circle cx="60" cy="16" r="14" fill="url(#xmas-star-glow)" />
        <path d="M60 6 L62.6 13.2 L70 13.4 L64.1 18 L66.2 25.2 L60 21 L53.8 25.2 L55.9 18 L50 13.4 L57.4 13.2 Z" fill="#e7c873" />
      </g>
    </svg>
  );
}

/** Santa in his sleigh with two reindeer, as a small gold silhouette. */
function SleighSvg() {
  const deer = (x: number, nose?: boolean) => (
    <g transform={`translate(${x} 0)`}>
      <ellipse cx="14" cy="30" rx="11" ry="5" />
      <path d="M22 27 L28 18 L31 18 L29 24 Z" />
      <ellipse cx="30.5" cy="17" rx="3.4" ry="2.3" />
      <path d="M29 15 L27 9 M27 9 L25 7 M27 9 L29 6.5 M31 14.5 L32 8.5 M32 8.5 L30.5 6 M32 8.5 L34.5 6.5" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      <path className="xmas-legs" d="M7 33 L2 41 M10 34 L8 43 M19 33 L25 40 M22 33 L28 38" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M3 29 L0 27" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      {nose && <circle cx="34" cy="17.4" r="1.4" fill="#e0453a" />}
    </g>
  );
  return (
    <svg viewBox="0 0 200 52" overflow="visible" className="h-full w-full text-gold" fill="currentColor">
      {/* reins */}
      <path d="M54 22 Q90 32 116 27 M136 27 Q148 30 162 27" fill="none" stroke="currentColor" strokeWidth="0.7" opacity="0.7" />
      {deer(116)}{deer(162, true)}
      <g transform="translate(-130 0)">
      {/* sleigh */}
      <path d="M134 22 L170 22 Q178 22 180 14 L186 12 Q186 36 168 38 L142 38 Q134 38 134 30 Z" />
      <path d="M130 44 L178 44 Q188 44 190 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M142 38 L140 44 M168 38 L170 44" stroke="currentColor" strokeWidth="1.3" />
      {/* Santa */}
      <path d="M146 22 Q146 10 156 10 Q166 10 166 22 Z" fill="#c8102e" />
      <circle cx="156" cy="7" r="4.2" fill="#f4e2c6" />
      <path d="M151.5 5.5 Q156 -3 162 1 L164 4 Q158 3 160.5 5.5 Z" fill="#c8102e" />
      <circle cx="164.5" cy="4.5" r="1.6" fill="#f4f1ea" />
      <path d="M151.8 7.5 Q156 15 160.2 7.5 Z" fill="#f4f1ea" />
      <path d="M150 13 L145 8" stroke="#c8102e" strokeWidth="2.4" strokeLinecap="round" className="xmas-wave" />
      {/* gift sack */}
      <circle cx="172" cy="16" r="5.5" fill="#8a6a2a" />
      </g>
    </svg>
  );
}

/** Santa's sleigh glides across the sky every so often, leaving a trail of gold sparkles. */
export function SantaSleigh() {
  return (
    <div className="xmas-sleigh-track pointer-events-none absolute inset-x-0 top-[18%] z-0 h-24 overflow-hidden sm:top-[14%]" aria-hidden>
      <div className="xmas-sleigh absolute left-0 top-4 h-10 w-40 sm:h-12 sm:w-52">
        <div className="xmas-bob h-full w-full"><SleighSvg /></div>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="xmas-spark" style={{ left: `${-8 - i * 14}px`, top: `${18 + (i % 2) * 8 + Math.sin(i) * 4}px`, animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>
    </div>
  );
}

/** Royal Christmas glow behind the top section: royal blue, crimson and gold light that slowly drifts. */
export function ChristmasAurora() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="xmas-aurora xmas-aurora--blue" />
      <div className="xmas-aurora xmas-aurora--red" />
      <div className="xmas-aurora xmas-aurora--gold" />
    </div>
  );
}
