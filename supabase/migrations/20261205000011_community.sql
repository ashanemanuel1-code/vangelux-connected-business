-- =====================================================================
-- VANGELUX — Community: "Wear the Word" customer wall + drop alerts sign-up
--
-- * customer_photos: photos of customers wearing VANGELUX (you add them in
--   Admin → Community). Shown on the website in the "Wear the Word" section.
-- * drop_alerts: people who signed up on the website for WhatsApp drop alerts.
--   Visitors can only ADD themselves (through join_drop_alerts); only you can see the list.
--
-- Safe to run more than once. Existing data is kept.
-- =====================================================================

create table if not exists public.customer_photos (
  id           uuid primary key default gen_random_uuid(),
  image_path   text not null,
  name         text,
  caption      text,
  instagram    text,
  product_id   uuid references public.products(id) on delete set null,
  is_published boolean not null default true,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);
alter table public.customer_photos enable row level security;
drop policy if exists staff_all on public.customer_photos;
create policy staff_all on public.customer_photos for all to authenticated using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.customer_photos to authenticated;
revoke all on public.customer_photos from anon;
drop trigger if exists catalog_bump on public.customer_photos;
create trigger catalog_bump after insert or update or delete on public.customer_photos for each statement execute function public.bump_catalog_signal();

create table if not exists public.drop_alerts (
  id         uuid primary key default gen_random_uuid(),
  name       text,
  phone      text not null unique,
  source     text,
  created_at timestamptz not null default now()
);
alter table public.drop_alerts enable row level security;
drop policy if exists staff_all on public.drop_alerts;
create policy staff_all on public.drop_alerts for all to authenticated using (public.is_staff()) with check (public.is_staff());
grant select, insert, update, delete on public.drop_alerts to authenticated;
revoke all on public.drop_alerts from anon;

-- Website sign-up. Cleans the number (07X… → 947X…), ignores repeats, and refuses floods.
create or replace function public.join_drop_alerts(p_name text, p_phone text, p_source text default 'website')
returns boolean language plpgsql security definer set search_path = public as $$
declare d text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if d like '00%' then d := substr(d, 3); end if;
  if length(d) = 10 and d like '0%' then d := '94' || substr(d, 2);
  elsif length(d) = 9 then d := '94' || d; end if;
  if length(d) < 10 or length(d) > 15 then raise exception 'Please enter a valid WhatsApp number'; end if;
  if (select count(*) from public.drop_alerts where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Too many sign-ups right now — please try again in a minute';
  end if;
  insert into public.drop_alerts (name, phone, source)
  values (nullif(left(btrim(coalesce(p_name, '')), 60), ''), d, left(coalesce(p_source, 'website'), 30))
  on conflict (phone) do update set name = coalesce(excluded.name, public.drop_alerts.name);
  return true;
end $$;
revoke all on function public.join_drop_alerts(text, text, text) from public;
grant execute on function public.join_drop_alerts(text, text, text) to anon, authenticated;

-- Public catalogue now also returns the customer wall.
create or replace function public.get_showroom_catalog()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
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
                         'ended_text', l.ended_text, 'show_banner', l.show_banner)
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
$$;

grant execute on function public.get_showroom_catalog() to anon, authenticated;
