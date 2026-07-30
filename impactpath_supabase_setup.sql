-- =====================================================================
-- ImpactPath Africa — PostgreSQL / Supabase setup
-- ---------------------------------------------------------------------
-- Run this whole file in the Supabase SQL Editor (see the step-by-step
-- in the chat). It is SAFE TO RE-RUN: it drops and recreates everything.
--
-- Creates the full schema (mirrors the SRS data model) and seeds demo
-- data so the app has content immediately.
--
-- Seeded demo logins (password shown -> stored as a bcrypt hash):
--   admin@staff.com    Admin1234
--   talent@greenfarm.co       Employer1234   (approved)
--   hr@medlink.io             Employer1234   (pending approval)
--   student@student.com       Student1234
-- =====================================================================

create extension if not exists pgcrypto;   -- provides gen_random_uuid()

-- ---- Clean slate (drop in reverse dependency order) ----
drop table if exists
  audit_log, email_tokens, notifications, matches, applications,
  opportunity_skills, opportunity_sectors, opportunities,
  student_skills, student_sectors, employer_profiles, student_profiles,
  skills, impact_sectors, users
cascade;

-- =====================================================================
-- SCHEMA
-- =====================================================================

create table users (
  user_id       uuid primary key default gen_random_uuid(),
  email         text unique not null,
  password_hash text not null,
  role          text not null check (role in ('STUDENT','EMPLOYER','ADMIN')),
  is_verified   boolean not null default false,
  -- Staff/admin only: full_name has no dedicated profile table the way
  -- students/employers do. is_approved gates ADMIN access (see requireRole);
  -- self-registered staff start unapproved until an existing admin approves them.
  full_name     text,
  is_approved   boolean not null default true,
  created_at    timestamptz not null default now()
);

create table student_profiles (
  student_id           uuid primary key references users(user_id) on delete cascade,
  full_name            text not null default '',
  mission_statement    text not null default '',
  location_preference  text not null default 'ANY'
                       check (location_preference in ('ONSITE','REMOTE','HYBRID','ANY')),
  portfolio_url        text,
  github_url           text,
  linkedin_url         text,
  profile_completeness integer not null default 0
);

create table employer_profiles (
  employer_id  uuid primary key references users(user_id) on delete cascade,
  company_name text not null default '',
  sector       text not null default '',
  description  text not null default '',
  is_approved  boolean not null default false
);

create table impact_sectors (
  sector_id integer generated always as identity primary key,
  name      text unique not null
);

create table skills (
  skill_id integer generated always as identity primary key,
  name     text unique not null
);

create table student_sectors (
  student_id uuid    not null references student_profiles(student_id) on delete cascade,
  sector_id  integer not null references impact_sectors(sector_id) on delete cascade,
  primary key (student_id, sector_id)
);

create table student_skills (
  student_id  uuid    not null references student_profiles(student_id) on delete cascade,
  skill_id    integer not null references skills(skill_id) on delete cascade,
  proficiency text    not null check (proficiency in ('BEGINNER','INTERMEDIATE','ADVANCED')),
  primary key (student_id, skill_id)
);

create table opportunities (
  opportunity_id uuid primary key default gen_random_uuid(),
  employer_id    uuid not null references employer_profiles(employer_id) on delete cascade,
  title          text not null,
  description    text not null default '',
  mission_tags   text not null default '',
  type           text not null check (type in ('INTERNSHIP','FULL_TIME','PART_TIME')),
  location       text not null check (location in ('ONSITE','REMOTE','HYBRID')),
  compensation   text not null default '',
  deadline       date,
  status         text not null default 'ACTIVE'
                 check (status in ('ACTIVE','CLOSED','UNDER_REVIEW')),
  created_at     timestamptz not null default now()
);

create table opportunity_sectors (
  opportunity_id uuid    not null references opportunities(opportunity_id) on delete cascade,
  sector_id      integer not null references impact_sectors(sector_id) on delete cascade,
  primary key (opportunity_id, sector_id)
);

create table opportunity_skills (
  opportunity_id uuid    not null references opportunities(opportunity_id) on delete cascade,
  skill_id       integer not null references skills(skill_id) on delete cascade,
  primary key (opportunity_id, skill_id)
);

create table applications (
  application_id uuid primary key default gen_random_uuid(),
  student_id     uuid not null references student_profiles(student_id) on delete cascade,
  opportunity_id uuid not null references opportunities(opportunity_id) on delete cascade,
  status         text not null default 'SUBMITTED'
                 check (status in ('SUBMITTED','UNDER_REVIEW','SHORTLISTED','INTERVIEW','ACCEPTED','REJECTED')),
  cover_note     text not null default '',
  notes          text not null default '',
  submitted_at   timestamptz not null default now(),
  unique (student_id, opportunity_id)
);

create table matches (
  match_id       uuid primary key default gen_random_uuid(),
  student_id     uuid not null references student_profiles(student_id) on delete cascade,
  opportunity_id uuid not null references opportunities(opportunity_id) on delete cascade,
  match_score    integer not null,
  computed_at    timestamptz not null default now(),
  unique (student_id, opportunity_id)
);

create table notifications (
  notification_id uuid primary key default gen_random_uuid(),
  user_id         uuid not null references users(user_id) on delete cascade,
  type            text not null check (type in ('NEW_MATCH','APP_STATUS','NEW_APPLICATION')),
  message         text not null,
  is_read         boolean not null default false,
  -- column name kept as "timestamp" to match the app's queries
  "timestamp"     timestamptz not null default now()
);

create table email_tokens (
  token      uuid primary key,
  user_id    uuid not null references users(user_id) on delete cascade,
  purpose    text not null check (purpose in ('VERIFY','RESET')),
  expires_at timestamptz not null
);

create table audit_log (
  id          bigint generated always as identity primary key,
  user_id     uuid,
  action      text not null,
  detail      text not null default '',
  "timestamp" timestamptz not null default now()
);

-- Helpful indexes
create index idx_opportunities_status on opportunities(status);
create index idx_applications_student on applications(student_id);
create index idx_applications_opportunity on applications(opportunity_id);
create index idx_notifications_user on notifications(user_id);

-- =====================================================================
-- SEED DATA
-- =====================================================================

-- Controlled vocabularies (order defines their generated ids)
insert into impact_sectors (name) values
  ('Healthcare'), ('FinTech'), ('AgriTech'),
  ('Education'), ('Clean Energy'), ('Governance');

insert into skills (name) values
  ('Python'), ('JavaScript'), ('Data Analysis'), ('Machine Learning'),
  ('Mobile Development'), ('UX Design'), ('Project Management'),
  ('Product Management'), ('Financial Modeling'), ('Public Speaking'),
  ('Community Outreach'), ('Research');

-- Users (bcrypt hashes correspond to the passwords in the header)
insert into users (user_id, email, password_hash, role, is_verified) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@alueducation.com',
     '$2a$10$FddfJpcHHtYPITqabeEAQucViRS5D7yPp4oETD/ftC.kxKg5Hjjcy', 'ADMIN', true),
  ('eeeeeeee-0000-0000-0000-000000000001', 'talent@greenfarm.co',
     '$2a$10$4lXpfJvMnUNXLQkoYhQSJurMxdOErKFOXVjwzOdBJWR3vHLurGGgC', 'EMPLOYER', true),
  ('eeeeeeee-0000-0000-0000-000000000002', 'hr@medlink.io',
     '$2a$10$4lXpfJvMnUNXLQkoYhQSJurMxdOErKFOXVjwzOdBJWR3vHLurGGgC', 'EMPLOYER', true),
  ('55555555-0000-0000-0000-000000000001', 'student@student.com',
     '$2a$10$UWR4/3PgwIiVKrVMl8s4BesBq.KkS3pnRdMVc.1LsIZSj6EpEsolG', 'STUDENT', true);

-- Employer profiles
insert into employer_profiles (employer_id, company_name, sector, description, is_approved) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'GreenFarm AgriTech', 'AgriTech',
     'Building climate-smart farming tools for smallholder farmers across East Africa.', true),
  ('eeeeeeee-0000-0000-0000-000000000002', 'MedLink Health', 'Healthcare',
     'Telemedicine platform expanding access to primary care in rural communities.', false);

-- Student profile
insert into student_profiles
  (student_id, full_name, mission_statement, location_preference,
   portfolio_url, github_url, linkedin_url, profile_completeness)
values
  ('55555555-0000-0000-0000-000000000001', 'Amara Okoye',
   $ms$I want to use technology to make sustainable agriculture and clean energy accessible to rural communities across Africa. Growing up in a farming family, I saw first-hand how unpredictable weather and limited market access hurt smallholder farmers. I am building skills in data analysis and software so I can create tools that help farmers make better decisions, reduce waste, and increase their incomes while protecting the environment. My goal is to work at the intersection of climate, food security, and education.$ms$,
   'REMOTE', 'https://amara.dev', 'https://github.com/amaraokoye',
   'https://linkedin.com/in/amaraokoye', 100);

-- Student sectors (by name)
insert into student_sectors (student_id, sector_id)
select '55555555-0000-0000-0000-000000000001', sector_id
from impact_sectors where name in ('AgriTech', 'Clean Energy', 'Education');

-- Student skills (with proficiency)
insert into student_skills (student_id, skill_id, proficiency) values
  ('55555555-0000-0000-0000-000000000001', (select skill_id from skills where name='Python'),            'ADVANCED'),
  ('55555555-0000-0000-0000-000000000001', (select skill_id from skills where name='Data Analysis'),     'INTERMEDIATE'),
  ('55555555-0000-0000-0000-000000000001', (select skill_id from skills where name='Community Outreach'),'INTERMEDIATE'),
  ('55555555-0000-0000-0000-000000000001', (select skill_id from skills where name='Public Speaking'),   'BEGINNER');

-- Opportunities (GreenFarm approved -> ACTIVE; MedLink pending -> UNDER_REVIEW)
insert into opportunities
  (opportunity_id, employer_id, title, description, mission_tags, type, location, compensation, deadline, status)
values
  ('cccccccc-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001',
   'AgriTech Data Analyst Intern',
   'Analyse farm sensor and yield data to help smallholder farmers make climate-smart decisions.',
   'sustainable agriculture, climate, food security, data for good',
   'INTERNSHIP', 'REMOTE', '$800/month stipend', DATE '2026-09-30', 'ACTIVE'),
  ('cccccccc-0000-0000-0000-000000000002', 'eeeeeeee-0000-0000-0000-000000000001',
   'Community Impact Coordinator',
   'Run farmer training programmes and gather feedback from rural cooperatives.',
   'community, education, rural development, outreach',
   'FULL_TIME', 'ONSITE', 'Competitive', DATE '2026-10-15', 'ACTIVE'),
  ('cccccccc-0000-0000-0000-000000000003', 'eeeeeeee-0000-0000-0000-000000000001',
   'Clean Energy Product Intern',
   'Support the rollout of solar-powered irrigation kits and track adoption metrics.',
   'clean energy, solar, sustainability, climate',
   'INTERNSHIP', 'HYBRID', '$700/month stipend', DATE '2026-11-01', 'ACTIVE'),
  ('cccccccc-0000-0000-0000-000000000004', 'eeeeeeee-0000-0000-0000-000000000002',
   'Health Data Research Assistant',
   'Help analyse anonymised patient access data for a rural telemedicine study.',
   'healthcare, access, research, data',
   'PART_TIME', 'REMOTE', '$500/month stipend', DATE '2026-10-20', 'UNDER_REVIEW');

-- Opportunity sectors (by name)
insert into opportunity_sectors (opportunity_id, sector_id)
select 'cccccccc-0000-0000-0000-000000000001', sector_id from impact_sectors where name in ('AgriTech','Clean Energy');
insert into opportunity_sectors (opportunity_id, sector_id)
select 'cccccccc-0000-0000-0000-000000000002', sector_id from impact_sectors where name in ('Education','Governance');
insert into opportunity_sectors (opportunity_id, sector_id)
select 'cccccccc-0000-0000-0000-000000000003', sector_id from impact_sectors where name in ('Clean Energy','AgriTech');
insert into opportunity_sectors (opportunity_id, sector_id)
select 'cccccccc-0000-0000-0000-000000000004', sector_id from impact_sectors where name in ('Healthcare');

-- Opportunity skills (by name)
insert into opportunity_skills (opportunity_id, skill_id)
select 'cccccccc-0000-0000-0000-000000000001', skill_id from skills where name in ('Python','Data Analysis');
insert into opportunity_skills (opportunity_id, skill_id)
select 'cccccccc-0000-0000-0000-000000000002', skill_id from skills where name in ('Community Outreach','Public Speaking');
insert into opportunity_skills (opportunity_id, skill_id)
select 'cccccccc-0000-0000-0000-000000000003', skill_id from skills where name in ('Data Analysis','Project Management');
insert into opportunity_skills (opportunity_id, skill_id)
select 'cccccccc-0000-0000-0000-000000000004', skill_id from skills where name in ('Research','Data Analysis');

-- One seeded application (student -> AgriTech Data Analyst Intern)
insert into applications (student_id, opportunity_id, status, cover_note) values
  ('55555555-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 'SUBMITTED',
   $cn$I'm excited about using data to support climate-smart farming and would love to contribute.$cn$);

-- Demo notifications
insert into notifications (user_id, type, message) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'NEW_APPLICATION',
   $m$New application received for 'AgriTech Data Analyst Intern'.$m$),
  ('55555555-0000-0000-0000-000000000001', 'NEW_MATCH',
   $m$New opportunity 'AgriTech Data Analyst Intern' is a strong match for your profile.$m$);

-- Done. You should see rows in the Table Editor for each table above.
