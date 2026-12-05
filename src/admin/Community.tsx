import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Camera, ImagePlus, Pencil, Trash2, Eye, EyeOff, Loader2, X, ArrowUpToLine, Download, Copy, MessageCircle, Contact, Info, Users, Images } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadMedia, mediaUrl, deleteMedia } from '../lib/storage';
import { useLiveRefresh } from '../lib/useRealtime';
import { exportRows } from '../lib/excel';
import { fmtDate } from '../lib/format';
import { downloadVcard } from '../lib/vcard';
import type { CustomerPhoto, DropAlert } from '../lib/types';
import { Badge, Button, Card, Empty, Field, Modal, PageHeader, Spinner, useToast, errMsg, confirmDialog } from '../components/ui';

const needSql = (m: string) => /customer_photos|drop_alerts|join_drop_alerts/.test(m);
const SQL_MSG = 'Run the latest database update (SQL) in Supabase to use Community.';

export default function Community() {
  const [tab, setTab] = useState<'wall' | 'alerts'>('wall');
  return (
    <div>
      <PageHeader title="Community" subtitle="Your “Wear the Word” customer wall and the people who signed up for WhatsApp drop alerts on the website." />
      <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-neutral-100 p-1 text-sm">
        {([['wall', 'Wear the Word wall', Images], ['alerts', 'Drop alerts', Users]] as const).map(([k, l, I]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 ${tab === k ? 'bg-white font-semibold shadow-sm' : 'text-neutral-600'}`}><I className="h-4 w-4" /> {l}</button>
        ))}
      </div>
      {tab === 'wall' ? <Wall /> : <Alerts />}
    </div>
  );
}

/* ---------------- Wear the Word wall ---------------- */

type Draft = { id?: string; image_path: string | null; name: string; caption: string; instagram: string; product_id: string; is_published: boolean };

function Wall() {
  const toast = useToast();
  const [rows, setRows] = useState<CustomerPhoto[]>([]);
  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<Draft | null>(null);
  const [oldPath, setOldPath] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [{ data, error }, pr] = await Promise.all([
      supabase.from('customer_photos').select('*').order('sort_order').order('created_at', { ascending: false }),
      supabase.from('products').select('id,name').order('name'),
    ]);
    if (error) toast('error', needSql(error.message) ? SQL_MSG : errMsg(error));
    setRows((data ?? []) as CustomerPhoto[]); setProducts((pr.data ?? []) as { id: string; name: string }[]); setLoading(false);
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(['customer_photos'], load);

  function open(p?: CustomerPhoto) {
    setEdit(p ? { id: p.id, image_path: p.image_path, name: p.name ?? '', caption: p.caption ?? '', instagram: p.instagram ?? '', product_id: p.product_id ?? '', is_published: p.is_published }
      : { image_path: null, name: '', caption: '', instagram: '', product_id: '', is_published: true });
    setOldPath(p?.image_path ?? null);
  }

  async function onImage(file?: File) {
    if (!file || !edit) return;
    setUploading(true);
    try {
      const path = await uploadMedia(file, 'wall');
      if (edit.image_path && edit.image_path !== oldPath) await deleteMedia([edit.image_path]);
      setEdit((e) => e && { ...e, image_path: path });
    } catch (e) { toast('error', errMsg(e)); } finally { setUploading(false); }
  }

  async function save() {
    if (!edit) return;
    if (!edit.image_path) return toast('error', 'Add the customer’s photo');
    setSaving(true);
    const row = {
      image_path: edit.image_path, name: edit.name.trim() || null, caption: edit.caption.trim() || null,
      instagram: edit.instagram.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/@]/g, '') || null,
      product_id: edit.product_id || null, is_published: edit.is_published,
    };
    const { error } = edit.id ? await supabase.from('customer_photos').update(row).eq('id', edit.id) : await supabase.from('customer_photos').insert(row);
    setSaving(false);
    if (error) return toast('error', needSql(error.message) ? SQL_MSG : errMsg(error));
    if (oldPath && oldPath !== edit.image_path) await deleteMedia([oldPath]);
    toast('ok', edit.is_published ? 'Saved — it is on the website wall' : 'Saved (hidden from the website)');
    setEdit(null); load();
  }

  async function cancel() {
    if (edit?.image_path && edit.image_path !== oldPath) await deleteMedia([edit.image_path]);
    setEdit(null);
  }

  async function remove(p: CustomerPhoto) {
    if (!confirmDialog(`Delete this photo${p.name ? ` of ${p.name}` : ''} from the wall?`)) return;
    const { error } = await supabase.from('customer_photos').delete().eq('id', p.id);
    if (error) return toast('error', errMsg(error));
    await deleteMedia([p.image_path]); toast('ok', 'Photo deleted'); load();
  }

  async function update(p: CustomerPhoto, patch: Partial<CustomerPhoto>) {
    const { error } = await supabase.from('customer_photos').update(patch).eq('id', p.id);
    if (error) return toast('error', errMsg(error));
    load();
  }
  const toFront = (p: CustomerPhoto) => update(p, { sort_order: Math.min(0, ...rows.map((r) => r.sort_order)) - 1 });

  return (
    <div>
      <Card className="mb-5 flex items-start gap-3 text-sm text-neutral-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
        <p>When customers send you photos on WhatsApp or tag you on Instagram, save the photo and add it here. <b>Ask them first</b> if you can share it. The newest photos show first; use <b>Move to front</b> to feature one.</p>
      </Card>
      <div className="mb-4 flex justify-end"><Button variant="gold" onClick={() => open()}><Plus className="h-4 w-4" /> Add photo</Button></div>
      {loading ? <Spinner /> : rows.length === 0 ? (
        <Empty icon={<Images className="h-10 w-10" />} title="No photos on the wall yet" text="Until you add photos, the website shows an invitation for customers to send theirs."
          action={<Button variant="gold" onClick={() => open()}><Plus className="h-4 w-4" /> Add photo</Button>} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {rows.map((p) => (
            <Card key={p.id} className="overflow-hidden p-0 sm:p-0">
              <div className="relative bg-ink">
                <img src={mediaUrl(p.image_path)} alt="" className={`aspect-[4/5] w-full object-cover ${p.is_published ? '' : 'opacity-40'}`} loading="lazy" />
                {!p.is_published && <span className="absolute left-2 top-2"><Badge tone="draft">hidden</Badge></span>}
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-semibold">{p.name || 'No name'}</p>
                {p.caption && <p className="truncate text-xs text-neutral-500">“{p.caption}”</p>}
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-gold-dark">
                  <button className="flex items-center gap-1" onClick={() => open(p)}><Pencil className="h-3 w-3" /> Edit</button>
                  <button className="flex items-center gap-1" onClick={() => update(p, { is_published: !p.is_published })}>{p.is_published ? <><EyeOff className="h-3 w-3" /> Hide</> : <><Eye className="h-3 w-3" /> Show</>}</button>
                  <button className="flex items-center gap-1" onClick={() => toFront(p)}><ArrowUpToLine className="h-3 w-3" /> Move to front</button>
                  <button className="flex items-center gap-1 text-red-700" onClick={() => remove(p)}><Trash2 className="h-3 w-3" /> Delete</button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!edit} onClose={cancel} title={edit?.id ? 'Edit photo' : 'Add a customer photo'}
        footer={<><Button variant="ghost" onClick={cancel}>Cancel</Button><Button variant="gold" loading={saving} disabled={uploading} onClick={save}>Save</Button></>}>
        {edit && <div className="space-y-4">
          <div>
            <p className="field-label">Photo *</p>
            <div className="relative flex min-h-48 items-center justify-center overflow-hidden rounded-xl border border-dashed border-neutral-300 bg-white">
              {uploading ? <Loader2 className="h-6 w-6 animate-spin text-gold" />
                : edit.image_path ? <>
                  <img src={mediaUrl(edit.image_path)} alt="" className="max-h-80 w-auto object-contain" />
                  <button onClick={() => setEdit({ ...edit, image_path: null })} className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white" aria-label="Remove photo"><X className="h-4 w-4" /></button>
                </> : <p className="p-6 text-center text-sm text-neutral-500">A photo of the customer wearing VANGELUX.<br />Upright (portrait) photos look best.</p>}
            </div>
            <div className="mt-2 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => fileRef.current?.click()} disabled={uploading}><ImagePlus className="h-4 w-4" /> {edit.image_path ? 'Replace' : 'Choose photo'}</Button>
              <Button variant="outline" onClick={() => camRef.current?.click()} disabled={uploading}><Camera className="h-4 w-4" /> Camera</Button>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onImage(e.target.files?.[0]); e.target.value = ''; }} />
            <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onImage(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name (optional)" hint="Blank shows “VANGELUX FAMILY”"><input className="field" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="e.g. Kasun" maxLength={40} /></Field>
            <Field label="Instagram (optional)"><input className="field" value={edit.instagram} onChange={(e) => setEdit({ ...edit, instagram: e.target.value })} placeholder="@their.handle" /></Field>
          </div>
          <Field label="Caption (optional)" hint="Their words, or a short line about the photo"><input className="field" value={edit.caption} onChange={(e) => setEdit({ ...edit, caption: e.target.value })} placeholder="e.g. Wore it to youth camp — so many questions about the verse!" maxLength={140} /></Field>
          <Field label="Product they're wearing (optional)">
            <select className="field" value={edit.product_id} onChange={(e) => setEdit({ ...edit, product_id: e.target.value })}>
              <option value="">—</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-gold" checked={edit.is_published} onChange={(e) => setEdit({ ...edit, is_published: e.target.checked })} /> Show on the website</label>
        </div>}
      </Modal>
    </div>
  );
}

/* ---------------- Drop alerts ---------------- */

const pretty = (p: string) => p.startsWith('94') && p.length === 11 ? `+94 ${p.slice(2, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : `+${p}`;

function Alerts() {
  const toast = useToast();
  const [rows, setRows] = useState<DropAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [help, setHelp] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('drop_alerts').select('*').order('created_at', { ascending: false });
    if (error) toast('error', needSql(error.message) ? SQL_MSG : errMsg(error));
    setRows((data ?? []) as DropAlert[]); setLoading(false);
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  useLiveRefresh(['drop_alerts'], load);

  const shown = useMemo(() => { const s = q.trim().toLowerCase(); return s ? rows.filter((r) => (r.name ?? '').toLowerCase().includes(s) || r.phone.includes(s.replace(/\D/g, '') || '§')) : rows; }, [rows, q]);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const thisMonth = rows.filter((r) => new Date(r.created_at) >= monthStart).length;

  const contacts = () => downloadVcard(shown.map((r) => ({ name: `${r.name || 'Customer'} (VANGELUX)`, phone: r.phone })), `vangelux-drop-alerts-${new Date().toISOString().slice(0, 10)}.vcf`);
  async function copy() {
    try { await navigator.clipboard.writeText(shown.map((r) => `+${r.phone}`).join('\n')); toast('ok', `${shown.length} numbers copied`); }
    catch { toast('error', 'Could not copy on this device'); }
  }
  const excel = () => exportRows(shown.map((r) => ({ Name: r.name ?? '', WhatsApp: `+${r.phone}`, 'Signed up': fmtDate(r.created_at), From: r.source ?? '' })), 'vangelux-drop-alerts.xlsx', 'Drop alerts');
  async function remove(r: DropAlert) {
    if (!confirmDialog(`Remove ${r.name || pretty(r.phone)} from the drop alerts list?`)) return;
    const { error } = await supabase.from('drop_alerts').delete().eq('id', r.id);
    if (error) return toast('error', errMsg(error));
    toast('ok', 'Removed'); load();
  }

  return (
    <div>
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <Card><p className="text-xs text-neutral-500">People signed up</p><p className="mt-1 text-2xl font-semibold">{rows.length}</p></Card>
        <Card><p className="text-xs text-neutral-500">New this month</p><p className="mt-1 text-2xl font-semibold">{thisMonth}</p></Card>
      </div>

      <Card className="mb-5 text-sm text-neutral-600">
        <button onClick={() => setHelp(!help)} className="flex w-full items-center gap-2 text-left font-semibold text-ink"><Info className="h-4 w-4 text-gold-dark" /> How to message everyone on WhatsApp (broadcast list) {help ? '▴' : '▾'}</button>
        {help && <ol className="mt-3 list-decimal space-y-1.5 pl-5">
          <li>Tap <b>Download contacts</b> below and open the file on your phone — it saves everyone into your contacts in one go (names end with “(VANGELUX)” so they're easy to find).</li>
          <li>In WhatsApp (or WhatsApp Business): <b>⋮ menu → New broadcast</b> (Business: <b>Tools → Broadcast lists</b>), then pick the contacts.</li>
          <li>Write your drop message once — each person gets it as a private message from you.</li>
          <li>Broadcasts only reach people who have <b>saved your number</b>. The website asks everyone to save it right after they sign up.</li>
        </ol>}
      </Card>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className="field max-w-xs" placeholder="Search name or number" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="gold" onClick={contacts} disabled={!shown.length}><Contact className="h-4 w-4" /> Download contacts</Button>
          <Button variant="outline" onClick={copy} disabled={!shown.length}><Copy className="h-4 w-4" /> Copy numbers</Button>
          <Button variant="outline" onClick={excel} disabled={!shown.length}><Download className="h-4 w-4" /> Excel</Button>
        </div>
      </div>

      {loading ? <Spinner /> : rows.length === 0 ? (
        <Empty icon={<Users className="h-10 w-10" />} title="No sign-ups yet" text="People sign up in the “Be first to know” box near the bottom of your website. Share your website link on Instagram to start the list." />
      ) : (
        <Card className="overflow-x-auto p-0 sm:p-0">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs text-neutral-500"><tr><th className="px-4 py-2">Name</th><th className="px-4 py-2">WhatsApp</th><th className="px-4 py-2">Signed up</th><th className="px-4 py-2" /></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-neutral-100">
                  <td className="px-4 py-2.5 font-medium">{r.name || <span className="text-neutral-400">—</span>}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{pretty(r.phone)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-neutral-500">{fmtDate(r.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <a href={`https://wa.me/${r.phone}`} target="_blank" rel="noreferrer" className="mr-3 inline-flex items-center gap-1 text-xs font-semibold text-green-700"><MessageCircle className="h-3.5 w-3.5" /> Chat</a>
                    <button onClick={() => remove(r)} className="inline-flex items-center gap-1 text-xs font-semibold text-red-700"><Trash2 className="h-3.5 w-3.5" /> Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
