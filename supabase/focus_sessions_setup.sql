-- Run once in the StudyMate AI Supabase SQL Editor.
-- Focus history is private and written only by the server using its service-role key.
create table if not exists public.focus_sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    session_type text not null check (session_type in ('focus', 'short_break', 'long_break')),
    duration_minutes integer not null check (duration_minutes between 1 and 120),
    created_at timestamptz not null default now()
);

alter table public.focus_sessions enable row level security;
revoke all on public.focus_sessions from anon, authenticated;

create index if not exists focus_sessions_user_created_idx
on public.focus_sessions (user_id, created_at desc);
