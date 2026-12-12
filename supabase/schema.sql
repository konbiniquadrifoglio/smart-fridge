-- みんなの冷蔵庫: Supabase スキーマ
-- Supabase ダッシュボード > SQL Editor に貼り付けて実行してください（何度実行しても安全）。
-- IDはアプリ側で生成する文字列、日時は timestamptz です。

create table if not exists public.members (
  id          text primary key,
  emoji       text not null,
  name        text not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.inventory_items (
  id          text primary key,
  name        text not null,
  category    text not null check (category in ('肉・魚','野菜・果物','乳製品・卵','調味料・その他')),
  storage     text not null check (storage in ('冷蔵','冷凍','野菜室')),
  expires_on  date not null,
  quantity    integer not null default 1,
  unit        text not null default '個',
  added_by    text not null,
  created_at  timestamptz not null default now()
);
create index if not exists inventory_items_expires_idx on public.inventory_items (expires_on);

create table if not exists public.shopping_items (
  id               text primary key,
  name             text not null,
  added_by         text not null,
  created_at       timestamptz not null default now(),
  quantity         integer not null default 1,
  unit             text not null default '個',
  price            integer,
  store            text,
  done             boolean not null default false,
  bought_by        text,
  bought_at        timestamptz,
  moved_to_fridge  boolean not null default false
);

create table if not exists public.activity_logs (
  id            text primary key,
  type          text not null check (type in ('shop_added','bought','fridge_added','used_up','frozen','fridge')),
  member_id     text not null,
  member_emoji  text not null,
  member_name   text not null,
  item          text not null,
  at            timestamptz not null default now()
);
create index if not exists activity_logs_at_idx on public.activity_logs (at desc);

-- Row Level Security
-- このアプリはログイン不要のため、anonキーで読み書きできるポリシーにしています。
-- 注意: URLとanonキーを知っている人は誰でも読み書きできます。家族内利用向けです。
-- 外部公開する場合は Supabase Auth（匿名サインイン等）＋ household_id でのポリシーに強化してください。
alter table public.members         enable row level security;
alter table public.inventory_items enable row level security;
alter table public.shopping_items  enable row level security;
alter table public.activity_logs   enable row level security;

do $$
declare t text;
begin
  foreach t in array array['members','inventory_items','shopping_items','activity_logs'] loop
    execute format('drop policy if exists "family_all" on public.%I', t);
    execute format('create policy "family_all" on public.%I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Data API（アプリからの読み書き）の許可
-- 新しいSupabaseプロジェクトは、SQLで作ったテーブルを自動では公開しないため、明示的に許可する
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.members, public.inventory_items, public.shopping_items, public.activity_logs
  to anon, authenticated;

-- Realtime（他端末への即時反映）
do $$
declare t text;
begin
  foreach t in array array['members','inventory_items','shopping_items','activity_logs'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- 既存のDBを更新する場合: ログの種類を増やした（買い物追加・冷蔵庫に入れた・使い切った・冷凍に移した）
alter table public.activity_logs drop constraint if exists activity_logs_type_check;
alter table public.activity_logs add constraint activity_logs_type_check
  check (type in ('shop_added','bought','fridge_added','used_up','frozen','fridge'));

-- 既存のDBを更新する場合: 個数の列を追加
alter table public.inventory_items add column if not exists quantity integer not null default 1;
alter table public.shopping_items add column if not exists quantity integer not null default 1;
alter table public.shopping_items add column if not exists price integer;
alter table public.shopping_items add column if not exists store text;
alter table public.inventory_items add column if not exists unit text not null default '個';
alter table public.shopping_items add column if not exists unit text not null default '個';
