---
name: new-migration
description: Create a D1 migration for Worn, wire the new shape through worker/data.ts and src/types, and update DATA_MODEL.md.
disable-model-invocation: true
---

# New D1 Migration

Creates a migration without leaving the follow-up steps undone. The expensive misses in
this project are silent: a query without `user_id = ?` leaks other users' rows
(`.claude/MISTAKES.md` #3), and a column left out of the `TABLES` spec in
`worker/data.ts` is dropped on write or comes back unparsed (#9).

## Steps

**1. Read the current schema**

Read `.claude/DATA_MODEL.md` and every file in `migrations/`. Confirm the change is not
already applied and that you have the real column names.

**2. Create the file**

```bash
npx wrangler d1 migrations create worn <descriptive_snake_case_name>
```

**3. Write the SQL — SQLite, following the conventions in DATA_MODEL.md**

New table:

```sql
create table <table> (
  id         text primary key,
  user_id    text not null,
  -- columns here: JSON as text, booleans as integer 0/1, timestamps as ISO text
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create index <table>_user_idx on <table> (user_id, created_at desc);
```

Altering an existing table — additive only:

```sql
alter table <table> add column <column> <type>;
```

Rules:
- Every table has `user_id text not null`, and its index leads with `user_id`
- Never `CURRENT_TIMESTAMP` — it has no `T`/`Z` and breaks text comparison with ISO strings
- Never edit a migration that has already been applied — add a new one
- A new `not null` column needs a default, or it breaks existing rows
- Every foreign key gets an explicit `on delete` behaviour

**4. Wire it through the Worker**

In `worker/data.ts`, add the table to `TABLES` (or the column to its entry):
`writable`, plus `json` / `bool` if it holds JSON or a boolean, and any list filters.
Hand-written queries must filter `user_id = ?` on reads **and** writes.

**5. Apply locally**

```bash
npx wrangler d1 migrations apply worn --local
```

Production is `--remote`, run after the code that uses it is deployed.

**6. Update the docs and the client layer**

- Add the table or column to `.claude/DATA_MODEL.md`
- If the app reads or writes the new shape, update `src/lib/data/*.ts` and
  `src/types/index.ts` to match

**7. Verify**

```bash
npx tsc -b
```

Then run the `d1-migration-auditor` subagent over the result.
