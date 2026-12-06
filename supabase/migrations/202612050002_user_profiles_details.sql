-- More registration details: phone, subjects a teacher teaches, and an institute's size.
-- Safe to run whether or not 202612050001_user_profiles.sql has already been applied.
begin;

alter table public.user_profiles add column if not exists phone text;
alter table public.user_profiles add column if not exists subjects text[] not null default '{}';
alter table public.user_profiles add column if not exists student_count integer check (student_count is null or student_count between 0 and 1000000);
alter table public.user_profiles add column if not exists teacher_count integer check (teacher_count is null or teacher_count between 0 and 100000);

commit;
