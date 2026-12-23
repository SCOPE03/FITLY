-- ============================================================================
-- FiTLY — Supabase PostgreSQL schema (production target)
--
-- NOT yet connected to the running app: the runtime ships on a local SQLite database
-- (web/src/lib/db.ts) because no Supabase project credentials were available. This
-- migration is the production schema: relational tables, constraints, indexes,
-- Row Level Security and a private Storage bucket. Apply it with the Supabase CLI:
--
--   supabase db push            (or paste into the Supabase SQL editor)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Reference data: clothing categories
-- ---------------------------------------------------------------------------
create table if not exists public.clothing_categories (
  id text primary key,
  label text not null,
  role text not null check (role in ('top', 'bottom', 'outer', 'shoes', 'accessory', 'other')),
  sort_order integer not null default 0
);

insert into public.clothing_categories (id, label, role, sort_order) values
  ('tshirt', 'T-shirt', 'top', 1),
  ('shirt', 'Shirt', 'top', 2),
  ('hoodie', 'Hoodie', 'top', 3),
  ('sweater', 'Sweater', 'top', 4),
  ('jacket', 'Jacket', 'outer', 5),
  ('coat', 'Coat', 'outer', 6),
  ('pants', 'Pants', 'bottom', 7),
  ('jeans', 'Jeans', 'bottom', 8),
  ('shorts', 'Shorts', 'bottom', 9),
  ('shoes', 'Shoes', 'shoes', 10),
  ('sneakers', 'Sneakers', 'shoes', 11),
  ('boots', 'Boots', 'shoes', 12),
  ('accessory', 'Accessory', 'accessory', 13),
  ('other', 'Other clothing', 'other', 14)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Users (auth.users) -> profiles, preferences, wardrobe
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  city text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_fashion_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  preferred_styles text[] not null default '{}',
  favorite_colors text[] not null default '{}',
  avoided_colors text[] not null default '{}',
  preferred_fits text[] not null default '{}',
  preferred_occasions text[] not null default '{}',
  inspiration text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.wardrobes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'My Wardrobe',
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.clothing_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  wardrobe_id uuid not null references public.wardrobes (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null references public.clothing_categories (id),
  color_name text not null default 'grey',
  color_hex text not null default '#8a8f98' check (color_hex ~ '^#[0-9a-f]{6}$'),
  secondary_colors text[] not null default '{}',
  pattern text not null default 'solid',
  material text not null default 'unknown',
  styles text[] not null default '{}',
  seasons text[] not null default '{}',
  warmth numeric(3, 1) not null default 3 check (warmth between 1 and 5),
  formality numeric(3, 1) not null default 2.5 check (formality between 1 and 5),
  fit text not null default 'regular' check (fit in ('slim', 'regular', 'relaxed', 'oversized')),
  notes text not null default '',
  favorite boolean not null default false,
  wear_count integer not null default 0 check (wear_count >= 0),
  last_worn_at date,
  analysis_source text not null default 'category_prior'
    check (analysis_source in ('ai', 'local_cv', 'category_prior', 'manual')),
  analysis_provider text not null default '',
  ai_confidence numeric(4, 3) check (ai_confidence is null or ai_confidence between 0 and 1),
  image_hash text,
  image_full_path text,
  image_thumb_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_items_user on public.clothing_items (user_id);
create index if not exists idx_items_user_category on public.clothing_items (user_id, category);
create unique index if not exists uq_items_user_hash on public.clothing_items (user_id, image_hash) where image_hash is not null;

create table if not exists public.clothing_metadata (
  item_id uuid primary key references public.clothing_items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  description text not null default '',
  matching_tips text not null default '',
  palette jsonb not null default '[]'::jsonb,
  possible_matches uuid[] not null default '{}',
  raw_ai jsonb not null default '{}'::jsonb
);

-- ---------------------------------------------------------------------------
-- Outfits and relationships
-- ---------------------------------------------------------------------------
create table if not exists public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text not null default '',
  score numeric(5, 2) not null default 0 check (score between 0 and 100),
  breakdown jsonb not null default '{}'::jsonb,
  explanation text not null default '',
  style text not null default '',
  occasion text not null default '',
  season text not null default '',
  weather text not null default '',
  source text not null default 'generator' check (source in ('generator', 'stylist', 'daily', 'manual')),
  created_at timestamptz not null default now()
);

create index if not exists idx_outfits_user on public.outfits (user_id, created_at desc);

create table if not exists public.outfit_items (
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  item_id uuid not null references public.clothing_items (id) on delete cascade,
  role text not null default 'other' check (role in ('top', 'bottom', 'outer', 'shoes', 'accessory', 'other')),
  primary key (outfit_id, item_id)
);

create table if not exists public.saved_outfits (
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, outfit_id)
);

create table if not exists public.outfit_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  worn_on date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_history_user_date on public.outfit_history (user_id, worn_on desc);

create table if not exists public.outfit_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  rating smallint not null check (rating in (-1, 0, 1)),
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.daily_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create table if not exists public.calendar_plan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  occasion text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table if not exists public.collection_outfits (
  collection_id uuid not null references public.collections (id) on delete cascade,
  outfit_id uuid not null references public.outfits (id) on delete cascade,
  primary key (collection_id, outfit_id)
);

-- ---------------------------------------------------------------------------
-- Style Wall (community): looks members choose to share from their wardrobe
-- ---------------------------------------------------------------------------
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_id uuid references public.outfits (id) on delete set null,
  caption text not null default '' check (char_length(caption) <= 280),
  style text not null default '',
  occasion text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_community_posts_created on public.community_posts (created_at desc);

create table if not exists public.community_post_items (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  item_id uuid not null references public.clothing_items (id) on delete cascade,
  position integer not null default 0,
  primary key (post_id, item_id)
);
create index if not exists idx_community_post_items_item on public.community_post_items (item_id);

create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 240),
  created_at timestamptz not null default now()
);
create index if not exists idx_community_comments_post on public.community_comments (post_id, created_at);

-- Safety: one report per member per post or comment. Three different reporters hide the content.
create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'harassment', 'unsafe', 'stolen', 'other')),
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
create index if not exists idx_community_reports_target on public.community_reports (target_type, target_id);

-- Safety: a member can hide a post or comment from their own view only.
create table if not exists public.community_hides (
  user_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

-- ---------------------------------------------------------------------------
-- Stylist, try-on, usage
-- ---------------------------------------------------------------------------
create table if not exists public.stylist_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  outfits jsonb not null default '[]'::jsonb,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_stylist_user on public.stylist_messages (user_id, created_at);

create table if not exists public.tryon_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  outfit_id uuid references public.outfits (id) on delete set null,
  preset jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  provider text not null default '',
  model text not null default '',
  image_path text,
  error text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  model text not null default '',
  operation text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_user_created on public.ai_usage (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Triggers: onboarding rows + updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_preferences_updated on public.user_fashion_preferences;
create trigger trg_preferences_updated before update on public.user_fashion_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists trg_items_updated on public.clothing_items;
create trigger trg_items_updated before update on public.clothing_items
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  new_wardrobe uuid;
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  insert into public.user_fashion_preferences (user_id) values (new.id) on conflict do nothing;
  insert into public.wardrobes (user_id, name) values (new.id, 'My Wardrobe') returning id into new_wardrobe;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.clothing_categories enable row level security;
alter table public.profiles enable row level security;
alter table public.user_fashion_preferences enable row level security;
alter table public.wardrobes enable row level security;
alter table public.clothing_items enable row level security;
alter table public.clothing_metadata enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;
alter table public.saved_outfits enable row level security;
alter table public.outfit_history enable row level security;
alter table public.outfit_feedback enable row level security;
alter table public.daily_recommendations enable row level security;
alter table public.calendar_plan enable row level security;
alter table public.collections enable row level security;
alter table public.collection_outfits enable row level security;
alter table public.stylist_messages enable row level security;
alter table public.tryon_generations enable row level security;
alter table public.ai_usage enable row level security;

create policy "categories_read" on public.clothing_categories for select to authenticated using (true);

-- Profiles / preferences are keyed by the user's own id.
create policy "profiles_own" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "preferences_own" on public.user_fashion_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Tables keyed by user_id: one owner-only policy for every operation.
do $$
declare
  t text;
begin
  foreach t in array array[
    'wardrobes', 'clothing_items', 'clothing_metadata', 'outfits', 'saved_outfits', 'outfit_history',
    'outfit_feedback', 'daily_recommendations', 'calendar_plan', 'collections', 'stylist_messages',
    'tryon_generations', 'ai_usage'
  ]
  loop
    execute format(
      'create policy %I on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
      t || '_owner', t
    );
  end loop;
end;
$$;

-- Join tables: access only through outfits / collections owned by the caller.
create policy "outfit_items_own" on public.outfit_items for all to authenticated
  using (exists (select 1 from public.outfits o where o.id = outfit_items.outfit_id and o.user_id = auth.uid()))
  with check (
    exists (select 1 from public.outfits o where o.id = outfit_items.outfit_id and o.user_id = auth.uid())
    and exists (select 1 from public.clothing_items i where i.id = outfit_items.item_id and i.user_id = auth.uid())
  );

create policy "collection_outfits_own" on public.collection_outfits for all to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_outfits.collection_id and c.user_id = auth.uid()))
  with check (
    exists (select 1 from public.collections c where c.id = collection_outfits.collection_id and c.user_id = auth.uid())
    and exists (select 1 from public.outfits o where o.id = collection_outfits.outfit_id and o.user_id = auth.uid())
  );

-- Style Wall: every signed-in member can read shared looks, but only the owner can publish or remove them.
alter table public.community_posts enable row level security;
alter table public.community_post_items enable row level security;
alter table public.community_likes enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_reports enable row level security;
alter table public.community_hides enable row level security;

create policy "community_posts_read" on public.community_posts for select to authenticated using (true);
create policy "community_posts_insert_own" on public.community_posts for insert to authenticated with check (user_id = auth.uid());
create policy "community_posts_update_own" on public.community_posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "community_posts_delete_own" on public.community_posts for delete to authenticated using (user_id = auth.uid());

create policy "community_post_items_read" on public.community_post_items for select to authenticated using (true);
create policy "community_post_items_insert_own" on public.community_post_items for insert to authenticated
  with check (
    exists (select 1 from public.community_posts p where p.id = community_post_items.post_id and p.user_id = auth.uid())
    and exists (select 1 from public.clothing_items i where i.id = community_post_items.item_id and i.user_id = auth.uid())
  );
create policy "community_post_items_delete_own" on public.community_post_items for delete to authenticated
  using (exists (select 1 from public.community_posts p where p.id = community_post_items.post_id and p.user_id = auth.uid()));

create policy "community_likes_read" on public.community_likes for select to authenticated using (true);
create policy "community_likes_insert_own" on public.community_likes for insert to authenticated with check (user_id = auth.uid());
create policy "community_likes_delete_own" on public.community_likes for delete to authenticated using (user_id = auth.uid());

create policy "community_comments_read" on public.community_comments for select to authenticated using (true);
create policy "community_comments_insert_own" on public.community_comments for insert to authenticated with check (user_id = auth.uid());
create policy "community_comments_delete_own" on public.community_comments for delete to authenticated using (user_id = auth.uid());

create policy "community_reports_insert_own" on public.community_reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "community_reports_read_own" on public.community_reports for select to authenticated using (reporter_id = auth.uid());

create policy "community_hides_read_own" on public.community_hides for select to authenticated using (user_id = auth.uid());
create policy "community_hides_insert_own" on public.community_hides for insert to authenticated with check (user_id = auth.uid());
create policy "community_hides_delete_own" on public.community_hides for delete to authenticated using (user_id = auth.uid());

-- Privacy: public reads must never join users directly or return full names, emails or ids of authors.
-- In the Supabase adapter, resolve authors through a narrow view or RPC that returns only
-- (user_id, first_name) and compute report counts / auto-hide in a security definer function or RPC.
-- Deleting a clothing item must delete every community_posts row whose community_post_items include it
-- (trigger on public.clothing_items after delete, or in the adapter transaction).

-- ---------------------------------------------------------------------------
-- Private Storage bucket for clothing photos
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('wardrobe', 'wardrobe', false)
on conflict (id) do nothing;

create policy "wardrobe_read_own" on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wardrobe_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wardrobe_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wardrobe_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
