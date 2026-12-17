-- 現場手配マネージャー スキーマ（Supabase SQL Editor で実行）
create extension if not exists "pgcrypto";

create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text not null default '',
  phone text not null default '',
  role text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.dispatches (
  id uuid primary key default gen_random_uuid(),
  status text not null default '未手配' check (status in ('未手配','調整中','手配済')),
  site_name text not null default '',
  address text not null default '',
  work_date timestamptz,
  client_name text not null default '',
  source text not null default '手動' check (source in ('LINE','メール','PDF','SMS','手動')),
  parking_status text not null default '要確認' check (parking_status in ('あり','なし','要確認')),
  parking_note text not null default '',
  materials jsonb not null default '[]'::jsonb,
  notes text not null default '',
  summary text not null default '',
  assigned_worker_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists dispatches_work_date_idx on public.dispatches (work_date);
create index if not exists dispatches_status_idx on public.dispatches (status);

create or replace function public.set_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

drop trigger if exists dispatches_set_updated_at on public.dispatches;
create trigger dispatches_set_updated_at before update on public.dispatches
  for each row execute function public.set_updated_at();

-- RLS: ログイン無しの個人/社内利用向けに anon へ全権を許可。
-- URL と anon キーを知る人は誰でも読み書きできます。公開運用する場合は Supabase Auth と
-- ユーザー別ポリシーに差し替えてください。
alter table public.workers enable row level security;
alter table public.dispatches enable row level security;

drop policy if exists "anon all workers" on public.workers;
create policy "anon all workers" on public.workers for all to anon using (true) with check (true);
drop policy if exists "anon all dispatches" on public.dispatches;
create policy "anon all dispatches" on public.dispatches for all to anon using (true) with check (true);
