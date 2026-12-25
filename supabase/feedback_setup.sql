-- Run once in the StudyMate AI Supabase SQL Editor.
-- Stores product feedback durably; student-facing clients have no direct table access.
create table if not exists public.user_feedback (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    feedback_type text not null check (
        feedback_type in ('helpful', 'incorrect', 'report', 'suggestion', 'bug', 'other')
    ),
    details text not null default '',
    page text not null default '/',
    created_at timestamptz not null default now()
);

alter table public.user_feedback enable row level security;
revoke all on public.user_feedback from anon, authenticated;

create index if not exists user_feedback_created_at_idx
on public.user_feedback (created_at desc);
