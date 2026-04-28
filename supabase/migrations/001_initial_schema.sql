-- items
create table items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade,
  name          text not null,
  brand         text,
  source_url    text,
  image_url     text,
  color         text[],
  pattern       text,
  material      text,
  fit           text,
  category      text not null,
  style_tags    text[],
  season        text[],
  occasion_tags text[],
  care          text,
  wash_state    text default 'clean',
  wear_count    int default 0,
  last_worn_at  timestamptz,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

alter table items enable row level security;
create policy "Users own their items" on items for all using (auth.uid() = user_id);
create index items_user_id_idx on items (user_id);
create index items_wash_state_idx on items (user_id, wash_state);

-- outfits
create table outfits (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade,
  name          text not null,
  item_ids      uuid[],
  occasion_tags text[],
  notes         text,
  rating        numeric(2,1),
  wear_count    int default 0,
  last_worn_at  timestamptz,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

alter table outfits enable row level security;
create policy "Users own their outfits" on outfits for all using (auth.uid() = user_id);
create index outfits_user_id_idx on outfits (user_id);

-- wear_logs
create table wear_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade,
  outfit_id     uuid references outfits(id) on delete set null,
  item_ids      uuid[],
  worn_at       timestamptz default now(),
  occasion      text,
  weather_temp  int,
  weather_desc  text,
  rating        numeric(2,1),
  skipped       boolean default false,
  notes         text
);

alter table wear_logs enable row level security;
create policy "Users own their wear logs" on wear_logs for all using (auth.uid() = user_id);
create index wear_logs_user_id_idx on wear_logs (user_id, worn_at desc);

-- wishlist
create table wishlist (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references auth.users(id) on delete cascade,
  name           text,
  brand          text,
  source_url     text,
  image_url      text,
  price          numeric(10,2),
  currency       text default 'INR',
  candidate_item jsonb,
  analysis       jsonb,
  status         text default 'considering',
  skip_reason    text,
  created_at     timestamptz default now(),
  updated_at     timestamptz default now()
);

alter table wishlist enable row level security;
create policy "Users own their wishlist" on wishlist for all using (auth.uid() = user_id);
create index wishlist_user_id_idx on wishlist (user_id, status);

-- updated_at triggers
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger items_updated_at before update on items for each row execute procedure set_updated_at();
create trigger outfits_updated_at before update on outfits for each row execute procedure set_updated_at();
create trigger wishlist_updated_at before update on wishlist for each row execute procedure set_updated_at();

-- Storage bucket
insert into storage.buckets (id, name, public) values ('item-images', 'item-images', true)
  on conflict do nothing;

create policy "Users can upload item images"
  on storage.objects for insert
  with check (bucket_id = 'item-images' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Item images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'item-images');

create policy "Users can delete their item images"
  on storage.objects for delete
  using (bucket_id = 'item-images' and auth.uid()::text = (storage.foldername(name))[1]);
