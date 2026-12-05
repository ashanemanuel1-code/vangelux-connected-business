-- =====================================================================
-- VANGELUX — Chatbot + countdowns that publish products
--
-- * launches.product_ids: unpublished products linked to a countdown. When the
--   countdown ends they are published automatically (once).
-- * bot_answers: your answers for the website chatbot (Admin → Chatbot).
-- * bot_questions: questions the chatbot couldn't answer, waiting for you.
--   Visitors can only ADD a question (through log_bot_question).
--
-- Safe to run more than once. Existing data is kept.
-- =====================================================================

-- ---------- Countdowns that publish products ----------
alter table public.launches add column if not exists product_ids uuid[] not null default '{}';
alter table public.launches add column if not exists products_published_at timestamptz;

create or replace function public.publish_due_launches()
returns int language plpgsql volatile security definer set search_path = public as $$
declare l record; n int := 0; k int;
begin
  for l in select id, product_ids from public.launches
           where is_active and launch_at <= now() and products_published_at is null and cardinality(product_ids) > 0
           for update skip locked
  loop
    update public.products set status = 'published' where id = any(l.product_ids) and status = 'draft';
    get diagnostics k = row_count; n := n + k;
    update public.launches set products_published_at = now() where id = l.id;
  end loop;
  return n;
end $$;
revoke all on function public.publish_due_launches() from public;
grant execute on function public.publish_due_launches() to anon, authenticated;

-- Also check every minute in the background (Supabase pg_cron), so products go live on time
-- even if nobody has the website open. Skipped quietly where pg_cron isn't available.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'vgx-publish-launches';
  perform cron.schedule('vgx-publish-launches', '* * * * *', 'select public.publish_due_launches()');
exception when others then
  raise notice 'pg_cron not available (%). Products still publish when the website is opened.', sqlerrm;
end $$;

-- ---------- Chatbot ----------
create table if not exists public.bot_answers (
  id         uuid primary key default gen_random_uuid(),
  question   text not null,
  phrases    text[] not null default '{}',
  answer     text not null,
  link_url   text,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.bot_answers enable row level security;
drop policy if exists staff_all on public.bot_answers;
create policy staff_all on public.bot_answers for all to authenticated using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.bot_answers to authenticated;
revoke all on public.bot_answers from anon;
drop trigger if exists catalog_bump on public.bot_answers;
create trigger catalog_bump after insert or update or delete on public.bot_answers for each statement execute function public.bump_catalog_signal();

create table if not exists public.bot_questions (
  id             uuid primary key default gen_random_uuid(),
  question       text not null,
  qkey           text not null unique,
  times_asked    int not null default 1,
  first_asked_at timestamptz not null default now(),
  last_asked_at  timestamptz not null default now(),
  status         text not null default 'open' check (status in ('open','answered','ignored')),
  answer_id      uuid references public.bot_answers(id) on delete set null
);
alter table public.bot_questions enable row level security;
drop policy if exists staff_all on public.bot_questions;
create policy staff_all on public.bot_questions for all to authenticated using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.bot_questions to authenticated;
revoke all on public.bot_questions from anon;

-- The chatbot sends questions it couldn't answer. Same question again = counted, not duplicated.
create or replace function public.log_bot_question(p_question text)
returns boolean language plpgsql security definer set search_path = public as $$
declare q text := left(btrim(regexp_replace(coalesce(p_question, ''), '\s+', ' ', 'g')), 300);
        k text;
begin
  k := btrim(regexp_replace(lower(q), '[^[:alnum:]]+', ' ', 'g'));
  if length(k) < 2 then return false; end if;
  if (select count(*) from public.bot_questions where last_asked_at > now() - interval '1 minute') >= 40 then
    return false;
  end if;
  insert into public.bot_questions (question, qkey) values (q, k)
  on conflict (qkey) do update set times_asked = public.bot_questions.times_asked + 1, last_asked_at = now(),
    status = case when public.bot_questions.status = 'answered' then 'open' else public.bot_questions.status end;
  return true;
end $$;
revoke all on function public.log_bot_question(text) from public;
grant execute on function public.log_bot_question(text) to anon, authenticated;

-- Public catalogue: adds chatbot answers + how many products each countdown will publish.
create or replace function public.get_showroom_catalog()
returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  -- countdowns that have ended publish their linked products (fast no-op when nothing is due)
  if exists (select 1 from public.launches where is_active and launch_at <= now() and products_published_at is null and cardinality(product_ids) > 0) then
    perform public.publish_due_launches();
  end if;
  return jsonb_build_object(
    'version', (select version from public.catalog_signal where id = 1),
    'collections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'volume_label', c.volume_label, 'name', c.name, 'tagline', c.tagline,
        'scripture', c.scripture, 'description', c.description, 'artwork_path', c.artwork_path,
        'status', c.status, 'sort_order', c.sort_order
      ) order by c.sort_order, c.created_at)
      from public.collections c where c.is_published
    ), '[]'::jsonb),
    'site', coalesce((select ss.content from public.site_settings ss where ss.id = 'main'), '{}'::jsonb),
    'launches', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'subtitle', l.subtitle, 'image_path', l.image_path,
                         'launch_at', l.launch_at, 'button_label', l.button_label, 'link_url', l.link_url,
                         'ended_text', l.ended_text, 'show_banner', l.show_banner, 'product_count', cardinality(l.product_ids))
                       order by l.launch_at)
      from public.launches l
      where l.is_active
        and (l.launch_at > now() or (coalesce(l.ended_text, '') <> '' and l.launch_at > now() - interval '14 days'))
    ), '[]'::jsonb),
    'wall', coalesce((
      select jsonb_agg(jsonb_build_object('id', w.id, 'image_path', w.image_path, 'name', w.name, 'caption', w.caption,
                         'instagram', w.instagram, 'product_id', w.product_id, 'product_name', p.name)
                       order by w.sort_order, w.created_at desc)
      from (select * from public.customer_photos where is_published order by sort_order, created_at desc limit 40) w
      left join public.products p on p.id = w.product_id and p.status = 'published'
    ), '[]'::jsonb),
    'faq', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'question', b.question, 'phrases', to_jsonb(b.phrases), 'answer', b.answer, 'link_url', b.link_url)
                       order by b.created_at)
      from public.bot_answers b where b.is_active
    ), '[]'::jsonb),
    'size_charts', coalesce((
      select jsonb_agg(jsonb_build_object('id', sc.id, 'name', sc.name, 'image_path', sc.image_path, 'notes', sc.notes)
                       order by sc.sort_order, sc.created_at)
      from public.size_charts sc where sc.is_published and sc.image_path is not null
    ), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'sku', p.sku, 'description', p.description,
        'collection_id', case when c.is_published then p.collection_id end,
        'collection_name', case when c.is_published then concat_ws(' — ', c.volume_label, c.name) end,
        'category', cat.name, 'fit_type', ft.name, 'target_customer', tc.name,
        'sizes', to_jsonb(p.sizes), 'colors', to_jsonb(p.colors),
        'selling_price', p.selling_price, 'discount_percent', p.discount_percent,
        'published_at', p.published_at, 'sort_order', p.sort_order,
        'size_chart_id', p.size_chart_id,
        'images', coalesce((
          select jsonb_agg(jsonb_build_object('path', i.storage_path, 'kind', i.kind, 'is_main', i.is_main, 'color', i.color)
                           order by i.is_main desc, i.sort_order, i.created_at)
          from public.product_images i where i.product_id = p.id), '[]'::jsonb),
        'tags', coalesce((
          select jsonb_agg(jsonb_build_object('name', t.name, 'color', t.color) order by t.sort_order, t.name)
          from public.product_tags pt join public.tags t on t.id = pt.tag_id
          where pt.product_id = p.id and t.is_public), '[]'::jsonb)
      ) order by p.sort_order, p.published_at desc nulls last)
      from public.products p
      left join public.collections c       on c.id = p.collection_id
      left join public.categories cat      on cat.id = p.category_id
      left join public.fit_types ft        on ft.id = p.fit_type_id
      left join public.target_customers tc on tc.id = p.target_customer_id
      where p.status = 'published'
    ), '[]'::jsonb)
  );
end $$;
revoke all on function public.get_showroom_catalog() from public;
grant execute on function public.get_showroom_catalog() to anon, authenticated;
