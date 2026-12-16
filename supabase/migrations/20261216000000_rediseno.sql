-- Diego OS · Rediseño (dic 2026): peso a mano, entrenos marcados a mano y foco por proyecto.

create table public.weights (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  kg          numeric(5, 2) not null check (kg > 20 and kg < 300),
  created_at  timestamptz not null default now()
);

create table public.training (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  kind        text not null check (kind in ('gym', 'padel')),
  created_at  timestamptz not null default now(),
  unique (user_id, date, kind)
);

create table public.focus (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null,
  project     text not null check (project in ('tiktok', 'dashboards', 'desempeno')),
  minutes     integer not null check (minutes > 0 and minutes <= 960),
  created_at  timestamptz not null default now()
);

alter table public.weights enable row level security;
alter table public.training enable row level security;
alter table public.focus enable row level security;

create policy "weights: dueño" on public.weights for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "training: dueño" on public.training for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "focus: dueño" on public.focus for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
