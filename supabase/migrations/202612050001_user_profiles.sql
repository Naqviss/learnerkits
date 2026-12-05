-- Registration details every signed-in user gives once, right after Google sign-in
-- (components/onboarding/OnboardingDialog.tsx). Server-key only, like the classroom tables: the
-- browser reads and writes it through POST /api/classroom ("profile" and "saveProfile").
begin;

create table public.user_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text,
  role text not null check (role in ('student', 'parent', 'teacher', 'institute')),
  country text not null,
  city text not null,
  language text not null,
  level text,
  institution text,
  exam_board text not null,
  exam_board_other text,
  newsletter boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
revoke all on public.user_profiles from anon, authenticated;
grant select, insert, update, delete on public.user_profiles to service_role;

commit;
