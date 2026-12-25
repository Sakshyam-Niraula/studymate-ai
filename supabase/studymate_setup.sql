-- Run this once in the StudyMate AI Supabase project's SQL Editor.
-- This creates private, server-managed storage. Do not add public bucket access.
create table if not exists public.study_sessions (
    user_id uuid primary key,
    filename text not null,
    extracted_text text not null,
    page_count integer not null default 0,
    storage_path text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.study_sessions enable row level security;
revoke all on public.study_sessions from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studymate-pdfs', 'studymate-pdfs', false, 20971520, array['application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = 20971520,
    allowed_mime_types = array['application/pdf'];

create index if not exists study_sessions_updated_at_idx
on public.study_sessions (updated_at desc);
