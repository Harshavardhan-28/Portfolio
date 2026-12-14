-- 0002_status_drafts: visibility and drafts for projects and achievements.
--
-- Re-runnable: every statement checks before it changes anything. Apply with
-- `npm run db:schema` (scripts/db-schema.mjs, schema only — it never touches
-- content rows apart from the one-off published_at backfill below).
--
--   status            'published' (public) or 'hidden' (not on the site at all)
--   published_at      when it first went public; null = never published ("Draft")
--   draft             pending edits to a published row, as a JSON object keyed
--                     by column name; the live columns stay untouched until
--                     "Publish changes" copies it over and clears it
--   draft_updated_at  when `draft` was last saved
--
-- Existing rows default to 'published', so the public site is unchanged.

alter table projects add column if not exists status text not null default 'published';
alter table projects add column if not exists published_at timestamptz;
alter table projects add column if not exists draft jsonb;
alter table projects add column if not exists draft_updated_at timestamptz;

alter table achievements add column if not exists status text not null default 'published';
alter table achievements add column if not exists published_at timestamptz;
alter table achievements add column if not exists draft jsonb;
alter table achievements add column if not exists draft_updated_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'projects_status_check') then
    alter table projects add constraint projects_status_check check (status in ('published', 'hidden'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'achievements_status_check') then
    alter table achievements add constraint achievements_status_check check (status in ('published', 'hidden'));
  end if;
end $$;

-- A hackathon saved as a draft may not have its hero image yet; a published
-- one always does.
alter table achievements alter column image drop not null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'achievements_published_image_check') then
    alter table achievements add constraint achievements_published_image_check
      check (status <> 'published' or image is not null);
  end if;
end $$;

-- Rows that were public before this migration count as published since they
-- were created. (Only published rows without a date: a never-published draft
-- made in the dashboard keeps its null.)
update projects set published_at = created_at where status = 'published' and published_at is null;
update achievements set published_at = created_at where status = 'published' and published_at is null;
