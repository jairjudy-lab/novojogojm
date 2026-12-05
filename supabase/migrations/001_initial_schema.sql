-- JM DRUMS CHALLENGE V2.0 - PostgreSQL / Supabase Migration
-- Execute no SQL Editor do seu projeto Supabase antes de conectar as variáveis de ambiente.

create extension if not exists "pgcrypto";

create table if not exists public.site_settings (
  id text primary key default 'default',
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.players (
  id text primary key,
  nickname text not null,
  xp integer not null default 0,
  virtual_points integer not null default 0,
  achievements jsonb not null default '[]'::jsonb,
  unlocked_collection_ids jsonb not null default '[]'::jsonb,
  selected_scene text not null default 'garagem',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.game_sessions (
  id text primary key,
  player_id text not null,
  mode text not null,
  chart_id text not null,
  difficulty text not null,
  style text not null,
  championship_id text,
  max_theoretical_score integer not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists public.rankings (
  id uuid primary key default gen_random_uuid(),
  player_id text not null,
  nickname text not null,
  category text not null,
  mode text,
  difficulty text,
  score integer not null check (score >= 0),
  accuracy numeric(5,2),
  max_combo integer,
  championship_id text,
  validated boolean not null default true,
  source text not null default 'online',
  created_at timestamptz not null default now()
);

create index if not exists idx_rankings_category_score on public.rankings (category, score desc);
create index if not exists idx_rankings_championship on public.rankings (championship_id, score desc);

create table if not exists public.championships (
  id text primary key,
  name text not null,
  description text not null,
  rules text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  style text not null,
  difficulty text not null,
  challenge_scope text not null,
  scoring_criteria text not null,
  prize_description text,
  prize_authorized boolean not null default false,
  status text not null default 'Agendado',
  participants_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  category text not null,
  brand text not null,
  model text not null,
  description text not null,
  specs text not null default '',
  price numeric(12,2),
  price_label text,
  condition text not null,
  availability text not null,
  commercial_url text,
  whatsapp_number text,
  image_urls jsonb not null default '[]'::jsonb,
  featured boolean not null default false,
  collection_item_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.collections (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_questions (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.guess_questions (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.coupons (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.challenges (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  target_type text not null,
  target_id text,
  summary text not null,
  actor text not null default 'admin',
  created_at timestamptz not null default now()
);

create table if not exists public.rate_limits (
  rate_key text primary key,
  count integer not null default 0,
  window_start timestamptz not null default now()
);

-- Row Level Security (RLS)
alter table public.site_settings enable row level security;
alter table public.players enable row level security;
alter table public.game_sessions enable row level security;
alter table public.rankings enable row level security;
alter table public.championships enable row level security;
alter table public.products enable row level security;
alter table public.collections enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.guess_questions enable row level security;
alter table public.campaigns enable row level security;
alter table public.coupons enable row level security;
alter table public.challenges enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.rate_limits enable row level security;

-- Public read-only access for non-sensitive public catalog/leaderboard tables;
-- All writes & private admin tables strictly require server service_role.
create policy "Public read rankings" on public.rankings for select using (validated = true);
create policy "Public read championships" on public.championships for select using (true);
create policy "Public read products" on public.products for select using (true);
create policy "Public read site settings" on public.site_settings for select using (true);
