-- Subject streak leaderboard. Apply in the Supabase SQL Editor or with `supabase db push`.
-- The table is closed to clients; they go through the three functions below, which allow at most one
-- streak day per real day. Nicknames are generated, so no name, email or typed text is ever shown.
begin;
create table public.subject_streaks (
  user_id uuid not null references auth.users (id) on delete cascade,
  subject text not null check (subject in ('space','physics','geography','environmental-science','biology','chemistry','mathematics')),
  streak int not null default 0,
  xp int not null default 0,
  last_day date not null,
  restored_on date,
  primary key (user_id, subject)
);
create index subject_streaks_rank_idx on public.subject_streaks (subject, streak desc, xp desc);
alter table public.subject_streaks enable row level security;
revoke all on public.subject_streaks from anon, authenticated;
grant select, insert, update, delete on public.subject_streaks to service_role;

create function public.record_streak_lesson(p_subject text, p_day date, p_xp int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  -- One day of leeway either side covers every time zone.
  if p_day < current_date - 1 or p_day > current_date + 1 then raise exception 'day out of range'; end if;
  insert into public.subject_streaks as s (user_id, subject, streak, xp, last_day)
    values (auth.uid(), p_subject, 1, least(greatest(p_xp, 0), 100), p_day)
  on conflict (user_id, subject) do update set
    streak = case when s.last_day = excluded.last_day - 1 then s.streak + 1 else 1 end,
    xp = s.xp + excluded.xp,
    last_day = excluded.last_day
  where excluded.last_day > s.last_day;
end $$;

-- Repairs one or two missed days, once a week. The database cannot verify that an ad was watched.
create function public.restore_streak(p_subject text, p_day date)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in required'; end if;
  if p_day < current_date - 1 or p_day > current_date + 1 then raise exception 'day out of range'; end if;
  update public.subject_streaks set
    streak = streak + (p_day - last_day - 1),
    last_day = p_day - 1,
    restored_on = p_day
  where user_id = auth.uid() and subject = p_subject
    and p_day - last_day between 2 and 3
    and (restored_on is null or restored_on <= p_day - 7);
end $$;

create function public.streak_leaderboard(p_subject text)
returns table (place bigint, nickname text, streak int, xp int, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with alive as (
    select s.user_id, s.streak, s.xp, rank() over (order by s.streak desc, s.xp desc) as place
    from public.subject_streaks s
    where s.subject = p_subject and s.last_day >= current_date - 2
  )
  select a.place,
    (array['Turbo','Sneaky','Cosmic','Fizzy','Mighty','Curious','Jolly','Quantum','Speedy','Brave'])[1 + ('x' || substr(md5(a.user_id::text), 1, 4))::bit(16)::int % 10]
      || ' ' ||
    (array['Otter','Panda','Comet','Falcon','Axolotl','Narwhal','Gecko','Badger','Quokka','Octopus'])[1 + ('x' || substr(md5(a.user_id::text), 5, 4))::bit(16)::int % 10]
      || ' ' || upper(substr(md5(a.user_id::text), 9, 3)),
    a.streak, a.xp, a.user_id = auth.uid()
  from alive a
  where auth.uid() is not null and (a.place <= 50 or a.user_id = auth.uid())
  order by a.place
  limit 60
$$;

revoke all on function public.record_streak_lesson(text, date, int), public.restore_streak(text, date), public.streak_leaderboard(text) from public, anon;
grant execute on function public.record_streak_lesson(text, date, int), public.restore_streak(text, date), public.streak_leaderboard(text) to authenticated;
commit;
