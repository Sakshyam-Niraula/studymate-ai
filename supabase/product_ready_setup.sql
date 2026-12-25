-- StudyMate AI: complete workspace data schema.
-- Run once in the SQL Editor of the StudyMate Supabase project.
-- All application writes use the server-side service-role key. Never expose it in browser code.

create extension if not exists pgcrypto;

create table if not exists public.study_sessions (
    user_id uuid primary key,
    filename text not null,
    extracted_text text not null,
    page_count integer not null default 0,
    storage_path text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
alter table public.study_sessions add column if not exists storage_path text;
alter table public.study_sessions enable row level security;
revoke all on public.study_sessions from anon, authenticated;
create index if not exists study_sessions_updated_at_idx
    on public.study_sessions (updated_at desc);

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
create index if not exists user_feedback_user_created_idx
    on public.user_feedback (user_id, created_at desc);

create table if not exists public.study_activity (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    activity_type text not null,
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);
alter table public.study_activity drop constraint if exists study_activity_activity_type_check;
alter table public.study_activity add constraint study_activity_activity_type_check
    check (activity_type in (
        'pdf_uploaded', 'tutor_question', 'quiz_generated', 'quiz_completed',
        'flashcards_generated', 'notes_generated', 'summary_generated',
        'neb_resource_generated', 'ai_request_succeeded', 'ai_request_failed'
    ));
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

create table if not exists public.study_resources (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null,
    resource_type text not null,
    title text not null,
    content jsonb not null,
    metadata jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);
alter table public.study_resources enable row level security;
revoke all on public.study_resources from anon, authenticated;
create index if not exists study_resources_user_created_idx
    on public.study_resources (user_id, created_at desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studymate-pdfs', 'studymate-pdfs', false, 20971520, array['application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = 20971520,
    allowed_mime_types = array['application/pdf'];

-- The Flask server uses the service role for private data operations.
-- No direct student browser access is granted to these tables.
grant usage on schema public to service_role;
grant all privileges on public.study_sessions, public.user_feedback,
    public.study_activity, public.focus_sessions, public.study_resources
to service_role;
