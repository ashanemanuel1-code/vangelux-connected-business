import { useEffect, useState } from 'react';
import { MessageSquareText, X } from 'lucide-react';
import { useCatalog } from '../useCatalog';
import { useSite } from '../../lib/brand';
import { ChatWindow } from './ChatWindow';

/** Floating chat button on every website page (above the WhatsApp button). */
export function ChatBot() {
  const { catalog } = useCatalog();
  const site = useSite();
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem('vgx-chat-teased')) return;
    const t = setTimeout(() => { setTeaser(true); sessionStorage.setItem('vgx-chat-teased', '1'); }, 9000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { if (teaser) { const t = setTimeout(() => setTeaser(false), 9000); return () => clearTimeout(t); } }, [teaser]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', k);
    const small = window.matchMedia('(max-width: 639px)').matches;
    if (small) document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); if (small) document.body.style.overflow = ''; };
  }, [open]);

  if (!catalog) return null;
  return (
    <>
      {open && (
        <div className="chat-panel fixed inset-x-2 bottom-2 top-16 z-[65] overflow-hidden rounded-2xl shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] ring-1 ring-gold/25 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:top-auto sm:h-[620px] sm:max-h-[calc(100svh-110px)] sm:w-[390px]"
          role="dialog" aria-label="Chat with VANGELUX" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
          <ChatWindow catalog={catalog} site={site} onClose={() => setOpen(false)} onNavigate={() => { if (window.matchMedia('(max-width: 639px)').matches) setOpen(false); }} />
        </div>
      )}

      {teaser && !open && (
        <button onClick={() => { setTeaser(false); setOpen(true); }} className="chat-in fixed bottom-[9.5rem] right-5 z-40 max-w-[220px] rounded-2xl rounded-br-md bg-ivory px-4 py-2.5 text-left text-xs text-ink shadow-xl">
          <b className="block font-display tracking-wider">Need help? 👋</b>Ask me about sizes, prices or the next drop.
        </button>
      )}

      <button onClick={() => { setOpen(!open); setTeaser(false); }} aria-label={open ? 'Close chat' : 'Chat with us'} aria-expanded={open}
        className={`fixed bottom-[5.5rem] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-ink text-gold shadow-xl ring-1 ring-gold/60 transition hover:scale-110 ${open ? 'hidden' : 'chat-glow'}`}
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
        <span className={`transition duration-300 ${open ? 'rotate-90 scale-90' : ''}`}>{open ? <X className="h-6 w-6" /> : <MessageSquareText className="h-6 w-6" />}</span>
      </button>
    </>
  );
}
