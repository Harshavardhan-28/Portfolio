-- 0001_init: portfolio content tables.
--
-- Re-runnable: every statement is "if not exists", so applying it to a branch
-- that already has the schema is a no-op. Apply with `npm run db:migrate`
-- (scripts/migrate-to-neon.mjs), which runs this over the direct connection.
--
-- Image columns hold the *site path* of an object in the `images` bucket,
-- e.g. '/media/projects/prism/dashboard.png' (served by app/media/[...key]).
-- The keys of the *_captions maps use the same paths.
--
-- Every table has a stable primary key, an explicit `position` for ordering
-- (where order matters) and `updated_at`, so an admin dashboard can edit rows
-- in place, reorder them and show when they last changed. The app does not
-- rely on triggers: writers set `updated_at = now()` themselves.

create table if not exists projects (
  slug                  text primary key,
  title                 text not null,
  tagline               text not null default '',
  category              text not null default '',
  tags                  text[] not null default '{}',
  image                 text,                -- null: card falls back to a placeholder
  logo                  text,
  logo_fit              text check (logo_fit in ('contain', 'cover')),
  summary               text not null default '',
  description           text[] not null default '{}',
  gallery               text[],
  gallery_captions      jsonb,               -- { "<image path>": "caption" }
  architecture          text[],
  architecture_captions jsonb,               -- { "<image path>": "caption" }
  github_url            text,
  live_url              text,
  youtube_url           text,
  whitepaper_url        text,
  position              int not null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists projects_position_idx on projects (position);

create table if not exists achievements (
  slug             text primary key,
  title            text not null,
  tag              text not null default '',
  date             text not null default '',  -- display string, e.g. 'July 2025'
  location         text,
  image            text not null,
  hero_position    text,
  preview_image    text,
  preview_position text,
  gallery          text[],
  gallery_captions jsonb,                     -- { "<image path>": "caption" }
  summary          text not null default '',
  body             text[] not null default '{}',
  facts            jsonb,                     -- { result?, built?, team?, stack? }
  repo_url         text,
  project_slug     text references projects (slug) on update cascade on delete set null,
  external_url     text,
  position         int not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists achievements_position_idx on achievements (position);

-- The social gallery on the home page (array order = fan order, left to right).
create table if not exists photos (
  id         int generated always as identity primary key,
  src        text not null unique,
  alt        text not null default '',
  position   int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists photos_position_idx on photos (position);

-- One row per object in the `images` bucket, so the dashboard can list and
-- reuse uploads. `key` is the bucket key (no leading slash, no '/media').
create table if not exists media (
  key          text primary key,
  content_type text not null,
  bytes        int not null,
  width        int,
  height       int,
  created_at   timestamptz not null default now()
);
