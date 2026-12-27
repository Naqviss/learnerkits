-- Exam Prep purchases: subject passes (a whole subject, for a board) and no-board packages (chosen topics), paid once or monthly.
-- One row per purchased item. A one-time purchase is keyed by its Paddle transaction (txn_...); a monthly one by its
-- subscription (sub_...), and several subjects bought together share one source but each has its own price (pri_...).
-- The existing `subscriptions` table keeps LearnerKits Premium; the two never mix, because the webhook sends each Paddle
-- price to the table it belongs to (lib/billing/paddle.ts).
-- Apply in the Supabase SQL Editor (or `supabase db push`) BEFORE deploying the Worker code that writes to it.
begin;

create table public.study_entitlements (
  id uuid primary key default gen_random_uuid(),
  -- Sandbox (test card) purchases never unlock anything once the site runs on live payments.
  environment text not null check (environment in ('sandbox', 'live')),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('pass', 'package')),
  billing text not null check (billing in ('once', 'monthly')),
  subject text not null check (subject ~ '^[a-z]{3,20}$'),
  -- A pass records the board and level it was bought for. They are information only: a pass opens the whole subject.
  board text check (board ~ '^[a-z0-9-]{1,40}$'),
  level text check (level ~ '^[a-z0-9-]{1,40}$'),
  -- A package opens exactly the topics (concept ids) that were chosen when it was bought.
  package_size text check (package_size in ('starter', 'standard', 'library')),
  package_name text check (char_length(package_name) <= 60),
  topics text[] check (cardinality(topics) between 1 and 400),
  source text not null check (source ~ '^(txn|sub)_[a-z0-9]+$'),
  provider_price_id text not null check (provider_price_id ~ '^pri_[a-z0-9]+$'),
  provider_customer_id text,
  status text not null check (status in ('active', 'trialing', 'past_due', 'paused', 'canceled', 'refunded')),
  starts_at timestamptz not null,
  -- When access stops: the end of the chosen exam series, six months after a package was bought, or the date a
  -- monthly plan was cancelled. Empty while a monthly plan simply renews.
  ends_at timestamptz,
  provider_updated_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (environment, source, provider_price_id),
  check ((kind = 'package') = (topics is not null)),
  check ((kind = 'package') = (package_size is not null))
);
create index study_entitlements_user_idx on public.study_entitlements (user_id, environment);
create index study_entitlements_source_idx on public.study_entitlements (environment, source);

alter table public.study_entitlements enable row level security;
revoke all on public.study_entitlements from anon, authenticated;
-- Signed-in students may read only their own rows (the browser uses this to unlock what they bought).
grant select on public.study_entitlements to authenticated;
create policy study_entitlements_select_own on public.study_entitlements for select to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.study_entitlements to service_role;

-- Called only by the verified Paddle webhook (server key). Events can arrive out of order, so an older event never
-- overwrites a newer one, and a refund is final: nothing brings a refunded purchase back.
create function public.upsert_study_entitlement(
  p_environment text, p_user_id uuid, p_kind text, p_billing text, p_subject text, p_board text, p_level text,
  p_package_size text, p_package_name text, p_topics text[], p_source text, p_price_id text, p_customer_id text,
  p_status text, p_starts_at timestamptz, p_ends_at timestamptz, p_updated_at timestamptz
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.study_entitlements as e (
    environment, user_id, kind, billing, subject, board, level, package_size, package_name, topics, source,
    provider_price_id, provider_customer_id, status, starts_at, ends_at, provider_updated_at
  ) values (
    p_environment, p_user_id, p_kind, p_billing, p_subject, p_board, p_level, p_package_size, p_package_name, p_topics, p_source,
    p_price_id, p_customer_id, p_status, p_starts_at, p_ends_at, p_updated_at
  )
  on conflict (environment, source, provider_price_id) do update
    set provider_customer_id = excluded.provider_customer_id, status = excluded.status, ends_at = excluded.ends_at,
        provider_updated_at = excluded.provider_updated_at
    where e.provider_updated_at <= excluded.provider_updated_at and e.status <> 'refunded';
end;
$$;
revoke all on function public.upsert_study_entitlement(text, uuid, text, text, text, text, text, text, text, text[], text, text, text, text, timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.upsert_study_entitlement(text, uuid, text, text, text, text, text, text, text, text[], text, text, text, text, timestamptz, timestamptz, timestamptz) to service_role;

-- Changes the state of everything bought under one transaction or subscription: a subscription event that carries no
-- user id, a cancellation, or a full refund or chargeback. Same ordering rule as above.
create function public.set_study_entitlement_state(
  p_environment text, p_source text, p_status text, p_ends_at timestamptz, p_updated_at timestamptz
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.study_entitlements
    set status = p_status, ends_at = p_ends_at, provider_updated_at = p_updated_at
    where environment = p_environment and source = p_source
      and provider_updated_at <= p_updated_at and status <> 'refunded';
end;
$$;
revoke all on function public.set_study_entitlement_state(text, text, text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.set_study_entitlement_state(text, text, text, timestamptz, timestamptz) to service_role;

commit;
