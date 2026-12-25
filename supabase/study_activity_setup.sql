-- Run once in the StudyMate AI Supabase SQL Editor.
-- Records event counts for the signed browser session; never stores prompts or PDF text.
create table if not exists public.study_activity (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    activity_type text not null check (
        activity_type in (
            'pdf_uploaded',
            'tutor_question',
            'quiz_generated',
            'quiz_completed',
            'flashcards_generated',
            'notes_generated',
            'summary_generated'
        )
    ),
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);

alter table public.study_activity enable row level security;
revoke all on public.study_activity from anon, authenticated;

create index if not exists study_activity_user_created_idx
on public.study_activity (user_id, created_at desc);
