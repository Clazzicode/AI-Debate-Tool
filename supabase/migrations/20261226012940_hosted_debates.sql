-- User-owned API connections and hosted comparison runs.
create table public.provider_connections (
  owner_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('openai', 'anthropic')),
  encrypted_key text not null,
  key_hint text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, provider)
);

create table public.debate_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null,
  prompt text not null check (char_length(prompt) between 1 and 10000),
  status text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed')),
  openai_answer text,
  anthropic_answer text,
  openai_error text,
  anthropic_error text,
  openai_model text,
  anthropic_model text,
  usage jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (conversation_id, owner_id)
    references public.conversations(id, owner_id) on delete cascade
);

create index debate_runs_conversation_created_idx on public.debate_runs(conversation_id, created_at);
create index debate_runs_owner_status_idx on public.debate_runs(owner_id, status, created_at desc);

alter table public.provider_connections enable row level security;
alter table public.debate_runs enable row level security;
revoke all on public.provider_connections, public.debate_runs from anon, authenticated;
grant select, insert, update, delete on public.provider_connections, public.debate_runs to authenticated;

create policy provider_connections_own on public.provider_connections
  for all to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy debate_runs_own on public.debate_runs
  for all to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
