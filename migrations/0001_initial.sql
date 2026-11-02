-- Worn schema for Cloudflare D1 (SQLite).
--
-- SQLite has no array, jsonb, boolean or timestamptz types, so:
--   arrays / objects -> TEXT holding JSON (the Worker parses them on the way out)
--   booleans         -> INTEGER 0/1       (the Worker turns them back into true/false)
--   timestamps       -> TEXT, ISO-8601 UTC like 2026-11-02T10:00:00.000Z - the format
--                       Date.toISOString() produces, so text comparison is time order
--
-- user_id is the Cloudflare Access email. There is no RLS: every query the Worker runs
-- filters on user_id itself.

create table items (
  id            text primary key,
  user_id       text not null,
  name          text not null,
  brand         text,
  source_url    text,
  image_url     text,
  color         text not null default '[]',
  pattern       text,
  material      text,
  fit           text,
  size          text,
  category      text not null,
  style_tags    text not null default '[]',
  season        text not null default '[]',
  occasion_tags text not null default '[]',
  care          text,
  wash_state    text not null default 'clean',
  wear_count    integer not null default 0,
  last_worn_at  text,
  created_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index items_user_idx on items (user_id, created_at desc);

create table outfits (
  id            text primary key,
  user_id       text not null,
  name          text not null,
  item_ids      text not null default '[]',
  occasion_tags text not null default '[]',
  notes         text,
  rating        real,
  wear_count    integer not null default 0,
  last_worn_at  text,
  created_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index outfits_user_idx on outfits (user_id, created_at desc);

create table wear_logs (
  id            text primary key,
  user_id       text not null,
  outfit_id     text references outfits(id) on delete set null,
  item_ids      text not null default '[]',
  worn_at       text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  occasion      text,
  weather_temp  integer,
  weather_desc  text,
  rating        real,
  skipped       integer not null default 0,
  notes         text
);
create index wear_logs_user_idx on wear_logs (user_id, worn_at desc);
create index wear_logs_outfit_idx on wear_logs (outfit_id);

create table wishlist (
  id             text primary key,
  user_id        text not null,
  name           text,
  brand          text,
  source_url     text,
  image_url      text,
  price          real,
  currency       text not null default 'INR',
  candidate_item text,
  analysis       text,
  status         text not null default 'considering',
  skip_reason    text,
  created_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at     text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index wishlist_user_idx on wishlist (user_id, created_at desc);
