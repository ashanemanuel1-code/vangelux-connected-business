import { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';

/** Swatch colours for common clothing colour names (anything else shows a neutral dot). */
const SWATCH: Record<string, string> = {
  black: '#111', white: '#fff', ivory: '#f4f1ea', cream: '#f3e9d2', beige: '#e3d3b4', sand: '#d8c3a0', khaki: '#c3b091',
  grey: '#9ca3af', gray: '#9ca3af', charcoal: '#36454f', silver: '#c0c0c0', navy: '#1f2a44', blue: '#2563eb', 'sky blue': '#7dd3fc',
  'royal blue': '#2848a8', red: '#dc2626', maroon: '#7f1d1d', burgundy: '#6d1a2b', wine: '#5e1224', pink: '#f9a8d4', purple: '#7c3aed',
  lavender: '#c4b5fd', green: '#16a34a', olive: '#6b7a2e', 'army green': '#4b5320', mint: '#a7f3d0', yellow: '#facc15', mustard: '#d4a017',
  orange: '#f97316', brown: '#7c4a21', chocolate: '#4a2c17', gold: '#c9a24a', tan: '#d2b48c', teal: '#0f766e',
};
export const swatchFor = (name: string) => SWATCH[name.trim().toLowerCase()];

const tidy = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/^./, (c) => c.toUpperCase());

/**
 * Type a name and press Enter (or the + button, or a comma) to add it as a tag.
 * Typing or pasting several names with commas adds each one separately.
 */
export function TagInput({ value, onChange, placeholder = 'Type and press Enter', suggestions = [], swatches, inputClassName = 'w-44' }: {
  value: string[]; onChange: (v: string[]) => void; placeholder?: string; suggestions?: string[]; swatches?: boolean; inputClassName?: string;
}) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const has = (n: string) => value.some((v) => v.toLowerCase() === n.toLowerCase());

  function add(raw: string) {
    const names = raw.split(/[,\n;]+/).map(tidy).filter(Boolean);
    const next = [...value];
    for (const n of names) if (!next.some((v) => v.toLowerCase() === n.toLowerCase())) next.push(n);
    if (next.length !== value.length) onChange(next);
    setText('');
  }
  const remove = (n: string) => onChange(value.filter((v) => v !== n));
  const dot = (n: string) => swatches && <span className="h-3 w-3 shrink-0 rounded-full ring-1 ring-neutral-400/60" style={{ background: swatchFor(n) ?? 'repeating-linear-gradient(45deg,#e5e5e5 0 3px,#fafafa 3px 6px)' }} />;

  return (
    <div>
      <div className="flex min-h-[44px] flex-wrap items-center gap-1.5 rounded-xl border border-neutral-300 bg-white p-1.5 focus-within:border-gold" onClick={() => ref.current?.focus()}>
        {value.map((n) => (
          <span key={n} className="tag-pop flex items-center gap-1.5 rounded-full bg-ink py-1 pl-3 pr-1.5 text-xs text-ivory">
            {dot(n)}{n}
            <button type="button" onClick={(e) => { e.stopPropagation(); remove(n); }} className="rounded-full p-0.5 hover:bg-white/20" aria-label={`Remove ${n}`}><X className="h-3 w-3" /></button>
          </span>
        ))}
        <input ref={ref} value={text} placeholder={value.length ? 'Add another…' : placeholder} enterKeyHint="done"
          className={`min-w-0 flex-1 border-0 bg-transparent px-2 py-1 text-sm outline-none ${inputClassName}`}
          onChange={(e) => { const v = e.target.value; if (/[,\n;]/.test(v)) add(v); else setText(v); }}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === 'Tab') && text.trim()) { e.preventDefault(); add(text); }
            else if (e.key === 'Enter') e.preventDefault();
            else if (e.key === 'Backspace' && !text && value.length) remove(value[value.length - 1]);
          }}
          onBlur={() => text.trim() && add(text)} />
        {text.trim() && (
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(text)}
            className="flex items-center gap-1 rounded-full bg-gold px-3 py-1 text-xs font-semibold text-ink"><Plus className="h-3 w-3" /> Add</button>
        )}
      </div>
      {suggestions.filter((s) => !has(s)).length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.filter((s) => !has(s)).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="flex items-center gap-1.5 rounded-full border border-dashed border-neutral-300 px-3 py-1 text-xs text-neutral-600 hover:border-gold hover:text-ink">
              {dot(s)}+ {s}
            </button>
          ))}
        </div>
      )}
      <p className="mt-1.5 text-[11px] text-neutral-400">Type a name and press <b>Enter</b> (or tap <b>Add</b>). For several at once, separate with commas — e.g. <i>Navy, Maroon, Olive</i>.</p>
    </div>
  );
}
