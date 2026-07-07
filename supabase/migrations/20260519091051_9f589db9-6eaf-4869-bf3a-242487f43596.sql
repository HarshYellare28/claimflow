
-- Audit trail (append-only)
create table public.audit_entries (
  id uuid primary key default gen_random_uuid(),
  actor text not null,
  actor_name text,
  action text not null,
  target text not null,
  target_type text not null,
  meta text,
  created_at timestamptz not null default now()
);
create index audit_entries_created_at_idx on public.audit_entries (created_at desc);
create index audit_entries_target_idx on public.audit_entries (target);

alter table public.audit_entries enable row level security;
create policy "audit read all" on public.audit_entries for select using (true);
create policy "audit insert all" on public.audit_entries for insert with check (true);
-- no update / delete policies => append-only

-- Sources / attachments
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('CASE','REFUND','TICKET','ENTITY')),
  entity_id text not null,
  gstin text,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null,
  storage_path text not null,
  uploaded_by text not null,
  uploaded_by_name text,
  note text,
  created_at timestamptz not null default now()
);
create index sources_entity_idx on public.sources (entity_type, entity_id);

alter table public.sources enable row level security;
create policy "sources read all" on public.sources for select using (true);
create policy "sources insert all" on public.sources for insert with check (true);
create policy "sources delete all" on public.sources for delete using (true);

-- Storage bucket (public for demo)
insert into storage.buckets (id, name, public) values ('sources','sources', true)
on conflict (id) do nothing;

create policy "sources bucket read" on storage.objects for select using (bucket_id = 'sources');
create policy "sources bucket write" on storage.objects for insert with check (bucket_id = 'sources');
create policy "sources bucket delete" on storage.objects for delete using (bucket_id = 'sources');
