-- Nova: database setup
-- Supabase dashboard > SQL Editor > New query > paste all of this > Run.
-- Safe to run more than once.

-- ---------- Tables ----------

create table if not exists public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  name               text not null default 'Student' check (char_length(name) between 1 and 60),
  daily_goal_minutes int  not null default 120 check (daily_goal_minutes between 5 and 960),
  created_at         timestamptz not null default now()
);

create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text not null default '' check (char_length(description) <= 5000),
  category     text not null default 'College'
               check (category in ('College','Personal','Projects','Coding','Work','Other')),
  priority     text not null default 'Medium' check (priority in ('High','Medium','Low')),
  status       text not null default 'todo'   check (status in ('todo','doing','done')),
  due_date     date,
  due_time     time,
  subtasks     jsonb not null default '[]'::jsonb check (jsonb_typeof(subtasks) = 'array'),
  completed_at timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  kind       text not null default 'Class'
             check (kind in ('Class','Exam','Assignment','Study','Personal')),
  event_date date not null,
  start_time time,
  end_time   time,
  notes      text not null default '' check (char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  check (end_time is null or (start_time is not null and end_time > start_time))
);

create table if not exists public.study_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject    text not null default 'General' check (char_length(subject) between 1 and 80),
  minutes    int  not null check (minutes between 1 and 600),
  ended_at   timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null default '' check (char_length(title) <= 200),
  body       text not null default '' check (char_length(body) <= 50000),
  pinned     boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.roadmaps (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  topics     jsonb not null default '[]'::jsonb check (jsonb_typeof(topics) = 'array'),
  created_at timestamptz not null default now()
);

create table if not exists public.habits (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  days       jsonb not null default '[]'::jsonb check (jsonb_typeof(days) = 'array'),
  created_at timestamptz not null default now()
);

create table if not exists public.reminders (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  remind_at  timestamptz not null,
  repeat     text not null default 'none' check (repeat in ('none','daily','weekly','monthly')),
  done       boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  due_date   date,
  milestones jsonb not null default '[]'::jsonb check (jsonb_typeof(milestones) = 'array'),
  links      jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array'),
  notes      text not null default '' check (char_length(notes) <= 20000),
  created_at timestamptz not null default now()
);

create table if not exists public.goals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  period     text not null check (period in ('Weekly','Monthly','Yearly')),
  metric     text not null check (metric in ('minutes','sessions','tasks','manual')),
  target     int  not null check (target between 1 and 1000000),
  log        jsonb not null default '{}'::jsonb check (jsonb_typeof(log) = 'object'),
  created_at timestamptz not null default now()
);

create table if not exists public.letters (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 120),
  body       text not null check (char_length(body) between 1 and 20000),
  open_on    date not null,
  created_at timestamptz not null default now()
);

create table if not exists public.decks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  cards      jsonb not null default '[]'::jsonb check (jsonb_typeof(cards) = 'array'),
  created_at timestamptz not null default now()
);

-- Tasks can belong to a project. If the project is deleted, the task simply stops showing it.
alter table public.tasks add column if not exists project_id uuid;
alter table public.profiles add column if not exists theme jsonb;

-- Repeating tasks, and reminders that skip weekends.
alter table public.tasks add column if not exists repeat text not null default 'none';
alter table public.tasks drop constraint if exists tasks_repeat_check;
alter table public.tasks add constraint tasks_repeat_check check (repeat in ('none','daily','weekdays','weekly','monthly'));
alter table public.reminders drop constraint if exists reminders_repeat_check;
alter table public.reminders add constraint reminders_repeat_check check (repeat in ('none','daily','weekdays','weekly','monthly'));

-- KIRA messages used per person per day. Only the function below can touch it.
create table if not exists public.kira_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  used    int  not null default 0,
  primary key (user_id, day)
);
alter table public.kira_usage enable row level security;
revoke all on public.kira_usage from anon, authenticated;

create index if not exists notes_user    on public.notes (user_id);
create index if not exists roadmaps_user on public.roadmaps (user_id);
create index if not exists habits_user   on public.habits (user_id);
create index if not exists reminders_user on public.reminders (user_id);
create index if not exists projects_user on public.projects (user_id);
create index if not exists goals_user on public.goals (user_id);
create index if not exists letters_user on public.letters (user_id);
create index if not exists decks_user on public.decks (user_id);
create index if not exists tasks_user_due      on public.tasks (user_id, due_date);
create index if not exists events_user_date    on public.events (user_id, event_date);
create index if not exists sessions_user_ended on public.study_sessions (user_id, ended_at);

-- ---------- Row Level Security: each person sees only their own rows ----------

alter table public.profiles       enable row level security;
alter table public.tasks          enable row level security;
alter table public.events         enable row level security;
alter table public.study_sessions enable row level security;
alter table public.notes          enable row level security;
alter table public.roadmaps       enable row level security;
alter table public.habits         enable row level security;
alter table public.reminders enable row level security;
alter table public.projects enable row level security;
alter table public.goals enable row level security;
alter table public.letters enable row level security;
alter table public.decks enable row level security;

drop policy if exists "own profile"  on public.profiles;
drop policy if exists "own tasks"    on public.tasks;
drop policy if exists "own events"   on public.events;
drop policy if exists "own sessions" on public.study_sessions;
drop policy if exists "own notes"    on public.notes;
drop policy if exists "own roadmaps" on public.roadmaps;
drop policy if exists "own habits"   on public.habits;

create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "own tasks" on public.tasks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own events" on public.events for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own sessions" on public.study_sessions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own notes" on public.notes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own roadmaps" on public.roadmaps for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own habits" on public.habits for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own reminders" on public.reminders;
create policy "own reminders" on public.reminders for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own projects" on public.projects;
create policy "own projects" on public.projects for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own goals" on public.goals;
create policy "own goals" on public.goals for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own letters" on public.letters;
create policy "own letters" on public.letters for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "own decks" on public.decks;
create policy "own decks" on public.decks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Signed-in people can use the tables (RLS still limits the rows). Visitors get nothing.
revoke all on public.profiles, public.tasks, public.events, public.study_sessions,
  public.notes, public.roadmaps, public.habits, public.reminders, public.projects, public.goals, public.letters, public.decks from anon;
grant select, insert, update, delete
  on public.profiles, public.tasks, public.events, public.study_sessions,
     public.notes, public.roadmaps, public.habits, public.reminders, public.projects, public.goals, public.letters, public.decks to authenticated;

-- ---------- Create a profile automatically at sign-up ----------

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data ->> 'name'), 60), ''), 'Student'))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- KIRA's daily limit ----------
-- Counts one message and returns how many are left today, or -1 when the limit is reached.
-- To change the limit, edit 30 and run this file again. The day starts at midnight in India.

create or replace function public.use_kira()
returns int language plpgsql security definer set search_path = '' as $$
declare
  daily_limit constant int := 30;
  today date := (now() at time zone 'Asia/Kolkata')::date;
  n int;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from public.kira_usage where user_id = auth.uid() and day < today;
  insert into public.kira_usage as k (user_id, day, used) values (auth.uid(), today, 1)
  on conflict (user_id, day) do update set used = k.used + 1 where k.used < daily_limit
  returning k.used into n;
  return case when n is null then -1 else daily_limit - n end;
end;
$$;
revoke execute on function public.use_kira() from public, anon;
grant execute on function public.use_kira() to authenticated;

-- ---------- Delete my account ----------
-- Removes the signed-in person's own login. Everything they saved goes with it.

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
