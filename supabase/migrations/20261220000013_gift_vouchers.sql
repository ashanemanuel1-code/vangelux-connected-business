-- =====================================================================
-- VANGELUX — Gift vouchers
--
-- * gift_vouchers: virtual vouchers you create in Admin → Gift vouchers.
--   Every voucher gets its own unique code (VGX-XXXX-XXXX) — printed as text,
--   a QR code and a barcode on the voucher picture.
-- * voucher_redemptions: each time (part of) a voucher is used. A voucher can be
--   used in several orders until its balance is 0.
-- * check_voucher(code): the only thing visitors can do — see if a code is valid
--   and how much is left (used by the QR code page). Nobody else can list vouchers.
--
-- Safe to run more than once. Existing data is kept.
-- =====================================================================

create table if not exists public.gift_vouchers (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique check (code ~ '^VGX-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  amount         numeric(12,2) not null check (amount > 0),
  balance        numeric(12,2) not null check (balance >= 0),
  recipient_name text,
  from_name      text,
  message        text,
  buyer_name     text,
  buyer_phone    text,
  price_paid     numeric(12,2) not null default 0 check (price_paid >= 0),
  theme          text not null default 'christmas' check (theme in ('christmas','classic','ivory')),
  status         text not null default 'active' check (status in ('active','void')),
  expires_on     date,
  note           text,
  created_by     uuid default auth.uid(),
  created_at     timestamptz not null default now(),
  check (balance <= amount)
);
alter table public.gift_vouchers enable row level security;
drop policy if exists staff_read on public.gift_vouchers;
drop policy if exists staff_write on public.gift_vouchers;
drop policy if exists owner_delete on public.gift_vouchers;
create policy staff_read  on public.gift_vouchers for select to authenticated using (public.is_staff());
create policy staff_write on public.gift_vouchers for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy owner_delete on public.gift_vouchers for delete to authenticated using (public.is_owner_or_admin());
grant select, update, delete on public.gift_vouchers to authenticated;
revoke all on public.gift_vouchers from anon;

create table if not exists public.voucher_redemptions (
  id         uuid primary key default gen_random_uuid(),
  voucher_id uuid not null references public.gift_vouchers(id) on delete cascade,
  amount     numeric(12,2) not null check (amount > 0),
  sale_id    uuid references public.sales(id) on delete set null,
  note       text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists voucher_redemptions_voucher on public.voucher_redemptions (voucher_id);
alter table public.voucher_redemptions enable row level security;
drop policy if exists staff_read on public.voucher_redemptions;
create policy staff_read on public.voucher_redemptions for select to authenticated using (public.is_staff());
grant select on public.voucher_redemptions to authenticated;
revoke all on public.voucher_redemptions from anon;

-- ---------- unique codes ----------
create or replace function public.new_voucher_code()
returns text language plpgsql volatile as $$
declare abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- no 0/O/1/I, easy to read out
        b bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
        s text := ''; i int;
begin
  for i in 0..7 loop s := s || substr(abc, (get_byte(b, i) % 32) + 1, 1); end loop;
  return 'VGX-' || substr(s, 1, 4) || '-' || substr(s, 5, 4);
end $$;

-- Create one or more vouchers. Each gets a different code.
create or replace function public.create_gift_vouchers(
  p_count int, p_amount numeric, p_recipient text default null, p_from text default null, p_message text default null,
  p_buyer_name text default null, p_buyer_phone text default null, p_price_paid numeric default null,
  p_theme text default 'christmas', p_expires_on date default null, p_note text default null)
returns setof public.gift_vouchers language plpgsql volatile security definer set search_path = public as $$
declare n int; v public.gift_vouchers; tries int;
begin
  if not public.is_staff() then raise exception 'Only the VANGELUX team can create vouchers'; end if;
  if p_count is null or p_count < 1 or p_count > 100 then raise exception 'Create between 1 and 100 vouchers at a time'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter the voucher value'; end if;
  for n in 1..p_count loop
    tries := 0;
    loop
      begin
        insert into public.gift_vouchers (code, amount, balance, recipient_name, from_name, message, buyer_name, buyer_phone, price_paid, theme, expires_on, note)
        values (public.new_voucher_code(), p_amount, p_amount, nullif(btrim(p_recipient), ''), nullif(btrim(p_from), ''), nullif(btrim(p_message), ''),
                nullif(btrim(p_buyer_name), ''), nullif(btrim(p_buyer_phone), ''), coalesce(p_price_paid, p_amount), coalesce(p_theme, 'christmas'), p_expires_on, nullif(btrim(p_note), ''))
        returning * into v;
        exit;
      exception when unique_violation then
        tries := tries + 1;
        if tries > 10 then raise; end if;
      end;
    end loop;
    return next v;
  end loop;
end $$;
revoke all on function public.create_gift_vouchers(int, numeric, text, text, text, text, text, numeric, text, date, text) from public;
grant execute on function public.create_gift_vouchers(int, numeric, text, text, text, text, text, numeric, text, date, text) to authenticated;

-- Use (part of) a voucher. Optionally counts it as a payment on an invoice.
create or replace function public.redeem_voucher(p_code text, p_amount numeric, p_sale_id uuid default null, p_note text default null)
returns public.gift_vouchers language plpgsql volatile security definer set search_path = public as $$
declare v public.gift_vouchers; total numeric; s public.sales;
begin
  if not public.is_staff() then raise exception 'Only the VANGELUX team can use vouchers'; end if;
  select * into v from public.gift_vouchers where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'No voucher with this code'; end if;
  if v.status = 'void' then raise exception 'This voucher was cancelled'; end if;
  if v.expires_on is not null and v.expires_on < current_date then raise exception 'This voucher expired on %', to_char(v.expires_on, 'DD Mon YYYY'); end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter the amount to use'; end if;
  if p_amount > v.balance then raise exception 'Only LKR % is left on this voucher', to_char(v.balance, 'FM999,999,990.00'); end if;

  insert into public.voucher_redemptions (voucher_id, amount, sale_id, note) values (v.id, p_amount, p_sale_id, nullif(btrim(p_note), ''));
  update public.gift_vouchers set balance = balance - p_amount where id = v.id returning * into v;

  if p_sale_id is not null then
    select * into s from public.sales where id = p_sale_id for update;
    if found then
      select coalesce(sum(i.quantity * i.unit_price - i.discount_amount), 0) - s.discount_amount + s.delivery_fee into total
      from public.sale_items i where i.sale_id = s.id;
      update public.sales set
        amount_paid = least(greatest(total, 0), s.amount_paid + p_amount),
        payment_status = case when s.amount_paid + p_amount >= total then 'paid' else 'partial' end,
        notes = concat_ws(E'\n', nullif(s.notes, ''), format('Gift voucher %s: LKR %s', v.code, to_char(p_amount, 'FM999,999,990.00')))
      where id = s.id;
    end if;
  end if;
  return v;
end $$;
revoke all on function public.redeem_voucher(text, numeric, uuid, text) from public;
grant execute on function public.redeem_voucher(text, numeric, uuid, text) to authenticated;

-- Undo a use that was a mistake (puts the money back on the voucher).
create or replace function public.undo_voucher_redemption(p_id uuid)
returns public.gift_vouchers language plpgsql volatile security definer set search_path = public as $$
declare r public.voucher_redemptions; v public.gift_vouchers;
begin
  if not public.is_staff() then raise exception 'Only the VANGELUX team can do this'; end if;
  select * into r from public.voucher_redemptions where id = p_id for update;
  if not found then raise exception 'Already undone'; end if;
  delete from public.voucher_redemptions where id = r.id;
  update public.gift_vouchers set balance = least(amount, balance + r.amount) where id = r.voucher_id returning * into v;
  return v;
end $$;
revoke all on function public.undo_voucher_redemption(uuid) from public;
grant execute on function public.undo_voucher_redemption(uuid) to authenticated;

-- ---------- public check (QR code page) ----------
create table if not exists public.voucher_check_log (at timestamptz not null default now());
alter table public.voucher_check_log enable row level security;
revoke all on public.voucher_check_log from anon, authenticated;

create or replace function public.check_voucher(p_code text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v public.gift_vouchers; st text;
begin
  -- slow down anyone trying to guess codes
  if (select count(*) from public.voucher_check_log where at > now() - interval '1 minute') >= 60 then
    return jsonb_build_object('found', false, 'busy', true);
  end if;
  insert into public.voucher_check_log default values;
  delete from public.voucher_check_log where at < now() - interval '1 hour';

  select * into v from public.gift_vouchers where code = upper(btrim(coalesce(p_code, '')));
  if not found then return jsonb_build_object('found', false); end if;
  st := case when v.status = 'void' then 'void'
             when v.expires_on is not null and v.expires_on < current_date then 'expired'
             when v.balance <= 0 then 'used'
             else 'active' end;
  return jsonb_build_object('found', true, 'code', v.code, 'amount', v.amount, 'balance', v.balance, 'status', st,
    'expires_on', v.expires_on, 'recipient_name', v.recipient_name, 'from_name', v.from_name, 'message', v.message, 'theme', v.theme);
end $$;
revoke all on function public.check_voucher(text) from public;
grant execute on function public.check_voucher(text) to anon, authenticated;
