import { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquareText, Inbox, BookOpen, FlaskConical, Plus, Pencil, Trash2, EyeOff, Eye, Check, Ban, Lightbulb, RotateCcw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useLiveRefresh } from '../lib/useRealtime';
import { fmtDate } from '../lib/format';
import { useSite } from '../lib/brand';
import type { BotAnswer, BotQuestion, PublicCatalog } from '../lib/types';
import { Badge, Button, Card, Empty, Field, Modal, PageHeader, Spinner, useToast, errMsg, confirmDialog } from '../components/ui';
import { TagInput } from '../components/TagInput';
import { ChatWindow } from '../showroom/bot/ChatWindow';

const SQL_MSG = 'Run the latest database update (SQL) in Supabase to use the Chatbot.';
const needSql = (m: string) => /bot_answers|bot_questions/.test(m);

/** Questions customers often ask that only you can answer — tap one to write your answer. */
const IDEAS = [
  'Do you deliver island-wide?', 'How much is delivery?', 'How long does delivery take?', 'How can I pay?',
  'Can I exchange the size?', 'How long does a pre-order take?', 'How should I wash my tee?', 'What material are the tees?',
  'Do you take church or group orders?', 'Do you have a physical shop?', 'Do you have kids sizes?', 'Can I get a custom design?',
];

type Draft = { id?: string; question: string; phrases: string[]; answer: string; link_url: string; is_active: boolean; fromQuestion?: BotQuestion; attachTo: string };

export default function Chatbot() {
  const toast = useToast();
  const site = useSite();
  const [tab, setTab] = useState<'inbox' | 'answers' | 'try'>('inbox');
  const [qs, setQs] = useState<BotQuestion[]>([]);
  const [ans, setAns] = useState<BotAnswer[]>([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState<'open' | 'answered' | 'ignored'>('open');
  const [edit, setEdit] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [catalog, setCatalog] = useState<PublicCatalog | null>(null);
  const [tryKey, setTryKey] = useState(1);

  const load = useCallback(async () => {
    const [q, a] = await Promise.all([
      supabase.from('bot_questions').select('*').order('times_asked', { ascending: false }).order('last_asked_at', { ascending: false }),
      supabase.from('bot_answers').select('*').order('created_at', { ascending: false }),
    ]);
    const err = q.error ?? a.error;
    if (err) toast('error', needSql(err.message) ? SQL_MSG : errMsg(err));
    setQs((q.data ?? []) as BotQuestion[]); setAns((a.data ?? []) as BotAnswer[]); setLoading(false);
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(['bot_questions', 'bot_answers'], load);

  useEffect(() => {
    if (tab !== 'try') return;
    supabase.rpc('get_showroom_catalog').then(({ data }) => data && setCatalog(data as PublicCatalog));
  }, [tab, ans]);

  const open = qs.filter((q) => q.status === 'open');
  const shown = qs.filter((q) => q.status === show);
  const ideas = useMemo(() => IDEAS.filter((i) => !ans.some((a) => a.question.toLowerCase() === i.toLowerCase())), [ans]);

  const newAnswer = (question = '', fromQuestion?: BotQuestion) => setEdit({ question, phrases: [], answer: '', link_url: '', is_active: true, fromQuestion, attachTo: '' });
  const editAnswer = (a: BotAnswer) => setEdit({ id: a.id, question: a.question, phrases: a.phrases ?? [], answer: a.answer, link_url: a.link_url ?? '', is_active: a.is_active, attachTo: '' });

  async function save() {
    if (!edit) return;
    setSaving(true);
    let answerId = edit.id;
    if (edit.attachTo) {
      // the customer's wording becomes another way of asking an answer you already wrote
      const a = ans.find((x) => x.id === edit.attachTo)!;
      const phrases = [...new Set([...(a.phrases ?? []), edit.question.trim()])];
      const { error } = await supabase.from('bot_answers').update({ phrases, updated_at: new Date().toISOString() }).eq('id', a.id);
      if (error) { setSaving(false); return toast('error', errMsg(error)); }
      answerId = a.id;
    } else {
      if (!edit.question.trim()) { setSaving(false); return toast('error', 'Write the question'); }
      if (!edit.answer.trim()) { setSaving(false); return toast('error', 'Write your answer'); }
      if (edit.link_url && !/^(https?:\/\/|\/)/i.test(edit.link_url.trim())) { setSaving(false); return toast('error', 'The link should start with https:// or / (a page on your website)'); }
      const row = { question: edit.question.trim(), phrases: edit.phrases, answer: edit.answer.trim(), link_url: edit.link_url.trim() || null, is_active: edit.is_active, updated_at: new Date().toISOString() };
      const res = edit.id ? await supabase.from('bot_answers').update(row).eq('id', edit.id).select('id').single() : await supabase.from('bot_answers').insert(row).select('id').single();
      if (res.error) { setSaving(false); return toast('error', needSql(res.error.message) ? SQL_MSG : errMsg(res.error)); }
      answerId = res.data.id;
    }
    if (edit.fromQuestion) await supabase.from('bot_questions').update({ status: 'answered', answer_id: answerId }).eq('id', edit.fromQuestion.id);
    setSaving(false);
    toast('ok', edit.fromQuestion ? 'Answered — the chatbot now knows this' : 'Saved — the chatbot uses it right away');
    setEdit(null); load();
  }

  async function setStatus(q: BotQuestion, status: BotQuestion['status']) {
    const { error } = await supabase.from('bot_questions').update({ status }).eq('id', q.id);
    if (error) return toast('error', errMsg(error));
    load();
  }
  async function removeQ(q: BotQuestion) {
    if (!confirmDialog('Delete this question?')) return;
    await supabase.from('bot_questions').delete().eq('id', q.id); load();
  }
  async function toggle(a: BotAnswer) {
    const { error } = await supabase.from('bot_answers').update({ is_active: !a.is_active }).eq('id', a.id);
    if (error) return toast('error', errMsg(error));
    load();
  }
  async function removeA(a: BotAnswer) {
    if (!confirmDialog(`Delete your answer to “${a.question}”? The chatbot will stop using it.`)) return;
    const { error } = await supabase.from('bot_answers').delete().eq('id', a.id);
    if (error) return toast('error', errMsg(error));
    toast('ok', 'Deleted'); load();
  }

  const tabs = [
    ['inbox', 'Questions to answer', Inbox, open.length],
    ['answers', 'My answers', BookOpen, ans.length],
    ['try', 'Try the chatbot', FlaskConical, 0],
  ] as const;

  return (
    <div>
      <PageHeader title="Chatbot" subtitle="Your website assistant answers customers from your products, sizes, prices, colours, collections and countdowns — plus the answers you teach it here."
        actions={<Button variant="gold" onClick={() => newAnswer()}><Plus className="h-4 w-4" /> Teach an answer</Button>} />

      <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1 text-sm">
        {tabs.map(([k, l, I, n]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 ${tab === k ? 'bg-white font-semibold shadow-sm' : 'text-neutral-600'}`}>
            <I className="h-4 w-4" /> {l}{n > 0 && <span className={`rounded-full px-1.5 text-[11px] font-semibold ${k === 'inbox' ? 'bg-red-600 text-white' : 'bg-neutral-200 text-neutral-700'}`}>{n}</span>}
          </button>
        ))}
      </div>

      {loading ? <Spinner /> : tab === 'inbox' ? (
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            {(['open', 'answered', 'ignored'] as const).map((s) => (
              <button key={s} onClick={() => setShow(s)} className={`rounded-full border px-3 py-1 capitalize ${show === s ? 'border-ink bg-ink text-ivory' : 'border-neutral-300 bg-white'}`}>
                {s === 'open' ? 'Waiting' : s} ({qs.filter((q) => q.status === s).length})
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <Empty icon={<Inbox className="h-10 w-10" />} title={show === 'open' ? 'No questions waiting 🙌' : `Nothing ${show} yet`}
              text={show === 'open' ? 'When a customer asks something the chatbot can’t answer, it appears here so you can teach it.' : ''} />
          ) : (
            <div className="space-y-2">
              {shown.map((q) => (
                <Card key={q.id} className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">“{q.question}”</p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Asked {q.times_asked}× · last {fmtDate(q.last_asked_at)}
                      {q.answer_id && <> · answered with “{ans.find((a) => a.id === q.answer_id)?.question ?? 'an answer'}”</>}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {q.status !== 'answered' && <Button variant="gold" onClick={() => newAnswer(q.question, q)}><Check className="h-4 w-4" /> Answer</Button>}
                    {q.status === 'open' && <Button variant="outline" onClick={() => setStatus(q, 'ignored')}><Ban className="h-4 w-4" /> Ignore</Button>}
                    {q.status !== 'open' && <Button variant="outline" onClick={() => setStatus(q, 'open')}><RotateCcw className="h-4 w-4" /> Move back</Button>}
                    <Button variant="ghost" onClick={() => removeQ(q)} aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'answers' ? (
        <div>
          {ideas.length > 0 && (
            <Card className="mb-5">
              <p className="flex items-center gap-2 text-sm font-semibold"><Lightbulb className="h-4 w-4 text-gold-dark" /> Questions customers often ask — tap one to answer it</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {ideas.map((i) => <button key={i} onClick={() => newAnswer(i)} className="rounded-full border border-dashed border-neutral-300 px-3 py-1 text-xs text-neutral-600 hover:border-gold hover:text-ink">+ {i}</button>)}
              </div>
            </Card>
          )}
          {ans.length === 0 ? (
            <Empty icon={<BookOpen className="h-10 w-10" />} title="No answers yet" text="The chatbot already knows your products, sizes, prices, colours, collections, countdowns and contact details. Teach it the rest — delivery, payment, exchanges…"
              action={<Button variant="gold" onClick={() => newAnswer()}><Plus className="h-4 w-4" /> Teach an answer</Button>} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {ans.map((a) => (
                <Card key={a.id} className={a.is_active ? '' : 'opacity-60'}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{a.question}</p>
                    {!a.is_active && <Badge tone="draft">off</Badge>}
                  </div>
                  {(a.phrases ?? []).length > 0 && <div className="mt-2 flex flex-wrap gap-1">{a.phrases.map((p) => <span key={p} className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600">{p}</span>)}</div>}
                  <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-neutral-600">{a.answer}</p>
                  <div className="mt-3 flex gap-4 text-xs font-semibold text-gold-dark">
                    <button className="flex items-center gap-1" onClick={() => editAnswer(a)}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                    <button className="flex items-center gap-1" onClick={() => toggle(a)}>{a.is_active ? <><EyeOff className="h-3.5 w-3.5" /> Turn off</> : <><Eye className="h-3.5 w-3.5" /> Turn on</>}</button>
                    <button className="ml-auto flex items-center gap-1 text-red-700" onClick={() => removeA(a)}><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
          <div className="h-[600px] overflow-hidden rounded-2xl ring-1 ring-gold/30">
            {catalog ? <ChatWindow key={tryKey} catalog={catalog} site={site} test storageKey="vgx-chat-admin-test" /> : <Spinner />}
          </div>
          <Card className="h-fit text-sm text-neutral-600">
            <p className="flex items-center gap-2 font-semibold text-ink"><MessageSquareText className="h-4 w-4 text-gold-dark" /> Test it like a customer</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>Try: “how much is the hoodie”, “what sizes?”, “do you deliver to Kandy?”, “when is the next drop?”</li>
              <li>It understands small spelling mistakes and follow-ups like “do you have it in black?”.</li>
              <li>Questions asked here are <b>not</b> sent to “Questions to answer”.</li>
              <li>After you add or change an answer, tap <b>Restart test</b>.</li>
            </ul>
            <Button variant="outline" className="mt-4" onClick={() => { sessionStorage.removeItem('vgx-chat-admin-test'); setTryKey((k) => k + 1); }}><RotateCcw className="h-4 w-4" /> Restart test</Button>
          </Card>
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit answer' : edit?.fromQuestion ? 'Answer this question' : 'Teach the chatbot an answer'}
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button variant="gold" loading={saving} onClick={save}>Save</Button></>}>
        {edit && <div className="space-y-4">
          {edit.fromQuestion && ans.length > 0 && (
            <Field label="Already answered this in another way?" hint="Pick an answer you wrote before and this wording is added to it — no need to write it again.">
              <select className="field" value={edit.attachTo} onChange={(e) => setEdit({ ...edit, attachTo: e.target.value })}>
                <option value="">No — write a new answer</option>
                {ans.map((a) => <option key={a.id} value={a.id}>{a.question}</option>)}
              </select>
            </Field>
          )}
          {!edit.attachTo && <>
            <Field label="Question *"><input className="field" value={edit.question} onChange={(e) => setEdit({ ...edit, question: e.target.value })} placeholder="e.g. Do you deliver island-wide?" /></Field>
            <div>
              <p className="field-label">Other ways customers ask (optional)</p>
              <TagInput value={edit.phrases} onChange={(phrases) => setEdit({ ...edit, phrases })} placeholder="e.g. courier, delivery charges, shipping to Kandy" />
            </div>
            <Field label="Your answer *" hint="Write it the way you'd reply on WhatsApp. **Bold** works.">
              <textarea className="field min-h-28" value={edit.answer} onChange={(e) => setEdit({ ...edit, answer: e.target.value })} placeholder="e.g. Yes! We deliver island-wide by courier in 2–4 working days. Delivery is LKR 400, free above LKR 10,000." />
            </Field>
            <Field label="Button link (optional)" hint="A page on your website (e.g. /shop, /contact) or a full https:// link">
              <input className="field" value={edit.link_url} onChange={(e) => setEdit({ ...edit, link_url: e.target.value })} placeholder="/shop" />
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-gold" checked={edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} /> Chatbot can use this answer</label>
          </>}
        </div>}
      </Modal>
    </div>
  );
}
