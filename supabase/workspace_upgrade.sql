-- StudyMate workspace upgrade: private learning activity + Pomodoro history.
-- Run this entire script once in the StudyMate AI Supabase SQL Editor.
-- The application writes through its server-side service-role key. Never expose that key in the browser.

create table if not exists public.study_activity (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    activity_type text not null check (
        activity_type in (
            'pdf_uploaded', 'tutor_question', 'quiz_generated', 'quiz_completed',
            'flashcards_generated', 'notes_generated', 'summary_generated'
        )
    ),
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);
alter table public.study_activity enable row level security;
revoke all on public.study_activity from anon, authenticated;
create index if not exists study_activity_user_created_idx
    on public.study_activity (user_id, created_at desc);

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
