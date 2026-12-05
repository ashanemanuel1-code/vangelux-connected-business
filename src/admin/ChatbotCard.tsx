import { useCallback, useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLiveRefresh } from '../lib/useRealtime';

/** Dashboard card when customers are waiting for answers. */
export function ChatbotCard() {
  const [n, setN] = useState(0);
  const load = useCallback(async () => {
    const { count, error } = await supabase.from('bot_questions').select('id', { count: 'exact', head: true }).eq('status', 'open');
    setN(error ? 0 : count ?? 0);
  }, []);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(['bot_questions'], load);
  if (!n) return null;
  return (
    <a href="#/admin/chatbot" className="mb-4 flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-gold">
      <MessageSquareText className="h-8 w-8 shrink-0 text-gold-dark" />
      <div className="flex-1"><p className="font-semibold">{n} customer question{n > 1 ? 's' : ''} waiting for your answer</p><p className="text-xs text-neutral-500">Answer once and the chatbot learns it.</p></div>
      <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">{n}</span>
    </a>
  );
}
