---
name: new-migration
description: Create a Supabase migration for Worn with its RLS policy, regenerate TypeScript types, and update DATA_MODEL.md.
disable-model-invocation: true
---

# New Supabase Migration

Creates a migration without leaving the three follow-up steps undone. Skipping the
RLS policy is the single most expensive bug in this project (`.claude/MISTAKES.md` #3):
a table with RLS enabled and no policy returns **zero rows with no error**.

## Steps

**1. Read the current schema**

Read `.claude/DATA_MODEL.md` and every file in `supabase/migrations/`. Confirm the
change is not already applied and that you have the real column names.

**2. Create the file**

```bash
npx supabase migration new <descriptive_snake_case_name>
```

**3. Write the SQL — policy in the same file as the table**

New table:

```sql
create table <table> (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,
  -- columns here
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table <table> enable row level security;
create policy "Users own their <table>" on <table>
  for all using (auth.uid() = user_id);

create index <table>_user_id_idx on <table> (user_id);
```

Altering an existing table — always additive, always idempotent:

```sql
alter table <table> add column if not exists <column> <type>;
```

Rules:
- `enable row level security` and `create policy` go in the **same file**, adjacent lines
- Never edit a migration that has already been applied — add a new one
- A new `not null` column needs a default or a backfill, or it breaks existing rows
- Index anything you will filter or sort on
- Every foreign key gets an explicit `on delete` behaviour

**4. Apply and regenerate types**

```bash
npx supabase db reset
npx supabase gen types typescript --local > src/types/supabase.ts
```

**5. Update the docs and the client layer**

- Add the table or column to `.claude/DATA_MODEL.md` — it is the source of truth and
  goes stale fast
- If the app reads or writes the new shape, update `src/lib/supabase/*.ts` and
  `src/types/index.ts` to match

**6. Verify**

```bash
npx tsc --noEmit -p tsconfig.app.json
```

Then run the `supabase-migration-auditor` subagent over the result.
