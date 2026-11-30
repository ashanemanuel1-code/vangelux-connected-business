-- =====================================================================
-- VANGELUX — Tithe (10% of profit)
--
-- * Admin → Tithe works out 10% of the profit on every sale you have been
--   paid for (sale price after discounts, minus product cost; delivery fees
--   are not counted as profit).
-- * This table records each time you GIVE your tithe, so the app can show
--   what is still due.
--
-- Safe to run more than once. Existing data is kept.
-- =====================================================================

create table if not exists public.tithe_payments (
  id         uuid primary key default gen_random_uuid(),
  given_on   date not null default current_date,
  amount     numeric(12,2) not null check (amount > 0),
  given_to   text,
  note       text,
  created_at timestamptz not null default now()
);

alter table public.tithe_payments enable row level security;
drop policy if exists owner_admin_all on public.tithe_payments;
create policy owner_admin_all on public.tithe_payments for all to authenticated
  using (public.is_owner_or_admin()) with check (public.is_owner_or_admin());
grant select, insert, update, delete on public.tithe_payments to authenticated;
revoke all on public.tithe_payments from anon;
