-- Model Debate: private conversations and branching messages.
-- Every client-accessible row belongs to one authenticated user.

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  owner_id uuid not null,
  parent_id uuid,
  role text not null check (role in ('user', 'assistant')),
  provider text check (provider in ('openai', 'anthropic')),
  model text,
  content text not null check (char_length(content) between 1 and 100000),
  saved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, conversation_id, owner_id),
  foreign key (conversation_id, owner_id)
    references public.conversations(id, owner_id) on delete cascade,
  foreign key (parent_id, conversation_id, owner_id)
    references public.messages(id, conversation_id, owner_id),
  check (role = 'assistant' or (provider is null and model is null and saved_at is null))
);

create index conversations_owner_created_idx on public.conversations(owner_id, created_at desc);
create index messages_conversation_created_idx on public.messages(conversation_id, created_at);
create index messages_owner_saved_idx on public.messages(owner_id, saved_at desc) where saved_at is not null;

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

revoke all on table public.conversations, public.messages from anon, authenticated;
grant select, insert, update, delete on table public.conversations to authenticated;
grant select, insert on table public.messages to authenticated;
grant update (saved_at) on table public.messages to authenticated;

create policy conversations_select_own on public.conversations
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy conversations_insert_own on public.conversations
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy conversations_update_own on public.conversations
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy conversations_delete_own on public.conversations
  for delete to authenticated using ((select auth.uid()) = owner_id);

create policy messages_select_own on public.messages
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy messages_insert_own on public.messages
  for insert to authenticated with check ((select auth.uid()) = owner_id and role = 'user');
create policy messages_update_own on public.messages
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id and role = 'assistant');
