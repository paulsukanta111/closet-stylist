-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create extension if not exists "pgcrypto";

-- One row per piece of clothing you upload.
create table if not exists items (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  image_path   text not null,             -- path inside the "clothes" storage bucket
  name         text not null,             -- e.g. "Light-wash slim jeans"
  category     text not null,             -- top | bottom | dress | outerwear | shoes | accessory
  subcategory  text,                      -- e.g. "t-shirt", "chinos", "sneakers"
  colors       text[] not null default '{}',
  pattern      text,                      -- solid, striped, plaid, floral...
  material     text,
  formality    int,                       -- 1 (very casual) .. 5 (formal)
  seasons      text[] not null default '{}',
  style_tags   text[] not null default '{}',
  notes        text
);

-- Outfits you liked and saved.
create table if not exists saved_outfits (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  request       text,                     -- what you asked for ("office Monday")
  title         text not null,
  item_ids      uuid[] not null default '{}',
  new_items     jsonb not null default '[]'::jsonb,  -- suggested pieces you don't own
  explanation   text,
  styling_tips  text
);

-- Lock the tables down: the app talks to them only from the server with the
-- service-role key, which bypasses RLS. No policies = no public access.
alter table items enable row level security;
alter table saved_outfits enable row level security;

-- Private bucket for the photos. The server hands out short-lived signed URLs.
insert into storage.buckets (id, name, public)
values ('clothes', 'clothes', false)
on conflict (id) do nothing;
