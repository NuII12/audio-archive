-- =====================================================================
-- AudioArchive: complete database setup. Paste into Supabase SQL Editor and run once.
-- Safe to re-run (idempotent where possible).
-- =====================================================================
create extension if not exists pg_trgm with schema extensions;

-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  role text not null default 'user' check (role in ('user','admin')),
  banned boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_ci on public.profiles (lower(username));

create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  require_review boolean not null default false   -- true => every new submission waits for admin approval
);
insert into public.app_settings (id) values (1) on conflict do nothing;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 1 and 40),
  kind text not null check (kind in ('music','sfx')),
  description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.audios (
  id uuid primary key default gen_random_uuid(),
  roblox_id bigint not null unique check (roblox_id > 0),
  name text not null check (char_length(name) between 1 and 120),
  artist text check (char_length(artist) <= 120),
  category_id uuid references public.categories on delete set null,
  kind text not null default 'music' check (kind in ('music','sfx')),
  tags text[] not null default '{}' check (cardinality(tags) <= 8),
  thumbnail_url text check (thumbnail_url is null or thumbnail_url ~* '^https://'),
  preview_url text check (preview_url is null or preview_url ~* '^https://'),
  description text check (char_length(description) <= 1000),
  duration_seconds int check (duration_seconds is null or duration_seconds between 0 and 36000),
  status text not null default 'approved' check (status in ('pending','approved','rejected')),
  featured boolean not null default false,
  loud boolean not null default false,
  play_count bigint not null default 0,
  save_count int not null default 0,
  trend_rank double precision not null default -1e9,  -- decayed play score (2-day half-life-ish), see log_rank()
  week_rank double precision not null default -1e9,   -- decayed play score (7-day)
  submitted_by uuid references public.profiles on delete set null,
  uploader_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists audios_status_created on public.audios (status, created_at desc);
create index if not exists audios_trend on public.audios (trend_rank desc);
create index if not exists audios_week on public.audios (week_rank desc);
create index if not exists audios_plays on public.audios (play_count desc);
create index if not exists audios_saves on public.audios (save_count desc);
create index if not exists audios_cat on public.audios (category_id);
create index if not exists audios_tags on public.audios using gin (tags);
create index if not exists audios_name_trgm on public.audios using gin (name extensions.gin_trgm_ops);
create index if not exists audios_artist_trgm on public.audios using gin (artist extensions.gin_trgm_ops);

create table if not exists public.saved_audios (
  user_id uuid not null references public.profiles on delete cascade,
  audio_id uuid not null references public.audios on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, audio_id)
);
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
create table if not exists public.collection_items (
  collection_id uuid not null references public.collections on delete cascade,
  audio_id uuid not null references public.audios on delete cascade,
  created_at timestamptz not null default now(),
  primary key (collection_id, audio_id)
);
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  audio_id uuid not null references public.audios on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  reason text not null check (reason in ('inappropriate','broken','duplicate','spam','other')),
  details text check (char_length(details) <= 500),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (audio_id, user_id, reason)
);

-- ---------- helpers ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and not banned)
$$;

-- log-space decayed counter: ln(exp(a)+exp(b)) without overflow
create or replace function public.log_rank(a double precision, b double precision) returns double precision
language sql immutable as $$ select greatest(a,b) + ln(1 + exp(-abs(a-b))) $$;
create or replace function public.rank_t(tau double precision) returns double precision
language sql stable as $$ select extract(epoch from now() - timestamptz '2026-01-01') / tau $$;

-- ---------- triggers ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; uname text; n int := 0;
begin
  base := regexp_replace(coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1)), '[^A-Za-z0-9_]', '', 'g');
  if char_length(base) < 3 then base := base || 'user'; end if;
  base := left(base, 16); uname := base;
  while exists (select 1 from profiles where lower(username) = lower(uname)) loop n := n + 1; uname := base || n; end loop;
  insert into profiles (id, username) values (new.id, uname);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.banned is distinct from old.banned)
     and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only administrators can change roles or bans';
  end if;
  if new.username is distinct from old.username then
    update audios set uploader_name = new.username where submitted_by = new.id;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

create or replace function public.audios_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare req boolean; k text;
begin
  if auth.uid() is not null then
    if not public.is_admin() then
      if exists (select 1 from profiles where id = auth.uid() and banned) then raise exception 'Your account is banned'; end if;
      if (select count(*) from audios where submitted_by = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
        raise exception 'Rate limit reached: max 10 submissions per hour';
      end if;
      select require_review into req from app_settings where id = 1;
      new.status := case when coalesce(req,false) then 'pending' else 'approved' end;
      new.featured := false; new.play_count := 0; new.save_count := 0;
    end if;
    new.submitted_by := auth.uid();
  end if;
  select username into new.uploader_name from profiles where id = new.submitted_by;
  select kind into k from categories where id = new.category_id;
  if k is not null then new.kind := k; end if;
  new.trend_rank := public.rank_t(172800);
  new.week_rank := public.rank_t(604800);
  return new;
end $$;
drop trigger if exists audios_before_insert on public.audios;
create trigger audios_before_insert before insert on public.audios for each row execute function public.audios_before_insert();

create or replace function public.audios_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  select kind into k from categories where id = new.category_id;
  if k is not null then new.kind := k; end if;
  if row(new.name,new.artist,new.category_id,new.tags,new.description,new.thumbnail_url,new.preview_url,new.status,new.featured,new.loud)
     is distinct from row(old.name,old.artist,old.category_id,old.tags,old.description,old.thumbnail_url,old.preview_url,old.status,old.featured,old.loud)
  then new.updated_at := now(); end if;
  return new;
end $$;
drop trigger if exists audios_before_update on public.audios;
create trigger audios_before_update before update on public.audios for each row execute function public.audios_before_update();

create or replace function public.saves_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update audios set save_count = save_count + 1 where id = new.audio_id;
  else update audios set save_count = greatest(save_count - 1, 0) where id = old.audio_id; end if;
  return null;
end $$;
drop trigger if exists saves_count on public.saved_audios;
create trigger saves_count after insert or delete on public.saved_audios for each row execute function public.saves_count();

-- ---------- RPC ----------
create or replace function public.increment_play(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update audios set play_count = play_count + 1,
    trend_rank = log_rank(trend_rank, rank_t(172800)),
    week_rank = log_rank(week_rank, rank_t(604800))
  where id = p_id and status = 'approved';
end $$;

create or replace function public.site_stats() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'songs', (select count(*) from audios where status='approved' and kind='music'),
    'sfx', (select count(*) from audios where status='approved' and kind='sfx'),
    'submissions', (select count(*) from audios),
    'pending', (select count(*) from audios where status='pending'),
    'contributors', (select count(distinct submitted_by) from audios where status='approved'),
    'categories', (select count(*) from categories),
    'plays', (select coalesce(sum(play_count),0) from audios))
$$;

create or replace function public.top_contributors(lim int default 10)
returns table (username text, submissions bigint, plays bigint)
language sql stable security definer set search_path = public as $$
  select p.username, count(*), coalesce(sum(a.play_count),0)
  from audios a join profiles p on p.id = a.submitted_by
  where a.status = 'approved' group by p.username order by 2 desc, 3 desc limit lim
$$;

create or replace function public.category_counts() returns table (category_id uuid, n bigint)
language sql stable security definer set search_path = public as $$
  select category_id, count(*) from audios where status='approved' and category_id is not null group by category_id
$$;

create or replace function public.tag_counts() returns table (tag text, n bigint)
language sql stable security definer set search_path = public as $$
  select t, count(*) from audios, unnest(tags) t where status='approved' group by t order by 2 desc limit 300
$$;

create or replace function public.admin_rename_tag(old_tag text, new_tag text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if coalesce(trim(new_tag),'') = '' then
    update audios set tags = array_remove(tags, old_tag) where old_tag = any(tags);
  else
    update audios set tags = (select coalesce(array_agg(distinct x), '{}') from unnest(array_replace(tags, old_tag, lower(trim(new_tag)))) x)
    where old_tag = any(tags);
  end if;
end $$;

grant execute on function public.increment_play(uuid), public.site_stats(), public.top_contributors(int),
  public.category_counts(), public.tag_counts(), public.admin_rename_tag(text,text), public.is_admin() to anon, authenticated;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.categories enable row level security;
alter table public.audios enable row level security;
alter table public.saved_audios enable row level security;
alter table public.collections enable row level security;
alter table public.collection_items enable row level security;
alter table public.reports enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select using (true);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

drop policy if exists "settings read" on public.app_settings;
create policy "settings read" on public.app_settings for select using (true);
drop policy if exists "settings admin write" on public.app_settings;
create policy "settings admin write" on public.app_settings for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "categories read" on public.categories;
create policy "categories read" on public.categories for select using (true);
drop policy if exists "categories admin write" on public.categories;
create policy "categories admin write" on public.categories for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "audios read" on public.audios;
create policy "audios read" on public.audios for select using (status = 'approved' or submitted_by = auth.uid() or public.is_admin());
drop policy if exists "audios insert" on public.audios;
create policy "audios insert" on public.audios for insert with check (auth.uid() is not null and submitted_by = auth.uid());
drop policy if exists "audios admin update" on public.audios;
create policy "audios admin update" on public.audios for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "audios admin delete" on public.audios;
create policy "audios admin delete" on public.audios for delete using (public.is_admin());

drop policy if exists "saved own" on public.saved_audios;
create policy "saved own" on public.saved_audios for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "collections own" on public.collections;
create policy "collections own" on public.collections for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "collection items own" on public.collection_items;
create policy "collection items own" on public.collection_items for all
  using (exists (select 1 from collections c where c.id = collection_id and c.user_id = auth.uid()))
  with check (exists (select 1 from collections c where c.id = collection_id and c.user_id = auth.uid()));

drop policy if exists "reports insert" on public.reports;
create policy "reports insert" on public.reports for insert with check (user_id = auth.uid());
drop policy if exists "reports admin read" on public.reports;
create policy "reports admin read" on public.reports for select using (public.is_admin());
drop policy if exists "reports admin write" on public.reports;
create policy "reports admin write" on public.reports for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "reports admin delete" on public.reports;
create policy "reports admin delete" on public.reports for delete using (public.is_admin());

-- ---------- Realtime ----------
do $$ declare t text; begin
  foreach t in array array['audios','categories','saved_audios','collections','collection_items','reports'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;

-- ---------- starter categories ----------
insert into public.categories (slug, name, kind, description, sort_order) values
 ('phonk','Phonk','music','Drifting cowbells, distorted 808s and Memphis-rap samples.',1),
 ('electronic','Electronic','music','Synth-driven tracks from house to synthwave.',2),
 ('edm','EDM','music','Festival-size drops, big builds and club energy.',3),
 ('hip-hop','Hip-Hop','music','Beats and bars: boom bap, trap and everything in between.',4),
 ('rap','Rap','music','Vocal-forward tracks and rap classics.',5),
 ('pop','Pop','music','Chart-friendly songs and hooks you already know.',6),
 ('rock','Rock','music','Guitars, drums and attitude.',7),
 ('classical','Classical','music','Orchestral and piano pieces.',8),
 ('ambient','Ambient','music','Slow, atmospheric textures for exploring and building.',9),
 ('horror','Horror','music','Dread-heavy tracks for scary games.',10),
 ('meme-music','Meme Music','music','Internet classics and viral audio.',11),
 ('anime','Anime','music','Openings, endings and soundtrack cuts.',12),
 ('game-soundtracks','Game Soundtracks','music','Music from video games.',13),
 ('background-music','Background Music','music','Low-key loops that sit under gameplay.',14),
 ('explosions','Explosions','sfx','Blasts, booms and debris.',20),
 ('footsteps','Footsteps','sfx','Steps on every surface.',21),
 ('weapons','Weapons','sfx','Gunshots, swords, reloads and impacts.',22),
 ('ui-sounds','UI Sounds','sfx','Clicks, hovers, toggles and menu sounds.',23),
 ('animals','Animals','sfx','Barks, roars, chirps and growls.',24),
 ('nature','Nature','sfx','Wind, rain, water and fire.',25),
 ('mechanical','Mechanical','sfx','Engines, doors, gears and machines.',26),
 ('horror-sounds','Horror Sounds','sfx','Jumpscares, whispers and creaks.',27),
 ('notifications','Notifications','sfx','Pings, alerts and chimes.',28),
 ('voice-sounds','Voice Sounds','sfx','Shouts, laughs and spoken lines.',29)
on conflict (slug) do nothing;

-- ---------- make yourself admin (run AFTER you sign up on the site) ----------
-- update public.profiles set role = 'admin' where lower(username) = lower('YOUR_USERNAME');
