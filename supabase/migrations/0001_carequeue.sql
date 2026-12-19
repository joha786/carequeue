-- =====================================================================
-- CareQueue database schema
-- Run this whole file in Supabase: Dashboard > SQL Editor > New query > Run
-- It is safe to run again after an update: it only adds or replaces things.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table if not exists public.clinics (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users(id) on delete cascade,
  name          text not null,
  slug          text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{1,40}[a-z0-9])$'),
  address       text,
  phone         text,
  timezone      text not null default 'Asia/Dhaka',
  about         text,
  near_alert_positions int not null default 3,
  created_at    timestamptz not null default now()
);

create table if not exists public.doctors (
  id               uuid primary key default gen_random_uuid(),
  clinic_id        uuid not null references public.clinics(id) on delete cascade,
  name             text not null,
  specialty        text not null default 'General Physician',
  room             text,
  fee              numeric(10,2),
  avg_consult_min  numeric(6,2) not null default 10,
  status           text not null default 'available' check (status in ('available','on_break','off')),
  is_active        boolean not null default true,
  color            text not null default '#0d9488',
  created_at       timestamptz not null default now()
);

create table if not exists public.doctor_schedules (
  id          uuid primary key default gen_random_uuid(),
  doctor_id   uuid not null references public.doctors(id) on delete cascade,
  weekday     int  not null check (weekday between 0 and 6), -- 0 = Sunday
  start_time  time not null,
  end_time    time not null,
  slot_min    int  not null default 15 check (slot_min between 5 and 120),
  check (end_time > start_time)
);

create table if not exists public.staff (
  id          uuid primary key default gen_random_uuid(),
  clinic_id   uuid not null references public.clinics(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  email       text,
  role        text not null check (role in ('admin','receptionist','doctor')),
  doctor_id   uuid references public.doctors(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (clinic_id, user_id)
);

create table if not exists public.visits (
  id              uuid primary key default gen_random_uuid(),
  clinic_id       uuid not null references public.clinics(id) on delete cascade,
  doctor_id       uuid not null references public.doctors(id) on delete cascade,
  visit_date      date not null,
  token           int  not null,
  public_code     text not null unique default encode(gen_random_bytes(6), 'hex'),
  patient_name    text not null,
  patient_phone   text not null,
  patient_age     int,
  reason          text,
  source          text not null check (source in ('booking','walkin','reception')),
  priority        int  not null default 0 check (priority between 0 and 2), -- 0 normal, 1 elderly/pregnant/child, 2 urgent
  priority_reason text,
  scheduled_at    timestamptz,
  status          text not null default 'waiting'
                  check (status in ('booked','waiting','called','in_consult','done','no_show','cancelled')),
  checked_in_at   timestamptz,
  called_at       timestamptz,
  started_at      timestamptz,
  finished_at     timestamptz,
  travel_min      int,
  no_show_risk    numeric(4,3),
  ai_summary      jsonb,
  alerted_near    boolean not null default false,
  alerted_leave   boolean not null default false,
  last_eta_sent   int,
  telegram_chat_id bigint,
  created_at      timestamptz not null default now(),
  unique (doctor_id, visit_date, token)
);
-- Safe upgrade if you ran an older version of this file: adds new columns only.
alter table public.visits add column if not exists telegram_chat_id bigint;
create index if not exists visits_doctor_day_idx on public.visits (doctor_id, visit_date, status);
create index if not exists visits_clinic_day_idx on public.visits (clinic_id, visit_date);
create index if not exists visits_phone_idx on public.visits (clinic_id, patient_phone);

create table if not exists public.visit_events (
  id          bigint generated always as identity primary key,
  clinic_id   uuid not null references public.clinics(id) on delete cascade,
  visit_id    uuid references public.visits(id) on delete cascade,
  event       text not null,
  detail      text,
  actor       uuid,
  created_at  timestamptz not null default now()
);
create index if not exists visit_events_clinic_idx on public.visit_events (clinic_id, created_at desc);

create table if not exists public.notifications (
  id          bigint generated always as identity primary key,
  clinic_id   uuid not null references public.clinics(id) on delete cascade,
  visit_id    uuid references public.visits(id) on delete set null,
  channel     text not null default 'sms',
  to_phone    text not null,
  kind        text not null,
  body        text not null,
  status      text not null default 'queued', -- sent | simulated | failed
  error       text,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_clinic_idx on public.notifications (clinic_id, created_at desc);

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

create or replace function public.is_clinic_member(p_clinic uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where clinic_id = p_clinic and user_id = auth.uid());
$$;

create or replace function public.is_clinic_admin(p_clinic uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where clinic_id = p_clinic and user_id = auth.uid() and role = 'admin');
$$;

create or replace function public.clinic_today(p_clinic uuid)
returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone c.timezone)::date from clinics c where c.id = p_clinic;
$$;

-- Creating a clinic makes the creator its admin.
create or replace function public.on_clinic_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into staff (clinic_id, user_id, email, role)
  values (new.id, new.owner_id, (select email from auth.users where id = new.owner_id), 'admin')
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists trg_clinic_created on public.clinics;
create trigger trg_clinic_created after insert on public.clinics
for each row execute function public.on_clinic_created();

-- Learn each doctor's real consultation time (exponentially weighted average).
create or replace function public.on_visit_finished()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_minutes numeric;
begin
  if new.status = 'done' and old.status is distinct from 'done'
     and new.started_at is not null and new.finished_at is not null then
    v_minutes := extract(epoch from (new.finished_at - new.started_at)) / 60.0;
    if v_minutes between 1 and 90 then
      update doctors
         set avg_consult_min = round((avg_consult_min * 0.7 + v_minutes * 0.3)::numeric, 2)
       where id = new.doctor_id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_visit_finished on public.visits;
create trigger trg_visit_finished after update on public.visits
for each row execute function public.on_visit_finished();

-- Audit every status or priority change.
create or replace function public.on_visit_changed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into visit_events (clinic_id, visit_id, event, detail, actor)
    values (new.clinic_id, new.id, 'created', new.source || ' #' || new.token, auth.uid());
  else
    if new.status is distinct from old.status then
      insert into visit_events (clinic_id, visit_id, event, detail, actor)
      values (new.clinic_id, new.id, 'status', old.status || ' -> ' || new.status, auth.uid());
    end if;
    if new.priority is distinct from old.priority then
      insert into visit_events (clinic_id, visit_id, event, detail, actor)
      values (new.clinic_id, new.id, 'priority',
              old.priority || ' -> ' || new.priority || coalesce(' (' || new.priority_reason || ')', ''), auth.uid());
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_visit_changed on public.visits;
create trigger trg_visit_changed after insert or update on public.visits
for each row execute function public.on_visit_changed();

create or replace function public.next_token(p_doctor uuid, p_date date)
returns int language sql security definer set search_path = public as $$
  select coalesce(max(token), 0) + 1 from visits where doctor_id = p_doctor and visit_date = p_date;
$$;

-- Simple, explainable no-show risk (0..1) from the patient's history and booking pattern.
create or replace function public.estimate_no_show(p_clinic uuid, p_phone text, p_scheduled timestamptz)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare
  v_total int; v_missed int; v_days numeric; v_risk numeric := 0.08;
begin
  select count(*), count(*) filter (where status = 'no_show')
    into v_total, v_missed
    from visits where clinic_id = p_clinic and patient_phone = p_phone and status in ('done','no_show');
  if v_total > 0 then v_risk := v_risk + 0.6 * (v_missed::numeric / v_total); end if;
  if v_total = 0 then v_risk := v_risk + 0.07; end if;
  v_days := extract(epoch from (p_scheduled - now())) / 86400.0;
  if v_days > 7 then v_risk := v_risk + 0.12; elsif v_days > 2 then v_risk := v_risk + 0.06; end if;
  if extract(hour from p_scheduled) < 9 then v_risk := v_risk + 0.05; end if;
  return least(round(v_risk, 3), 0.95);
end $$;

-- ---------------------------------------------------------------------
-- The live queue and wait prediction
-- Order: priority first, then the time the patient "should" be seen:
-- a booked patient keeps their slot time, a walk-in uses arrival time.
-- So walk-ins naturally fill the gaps between booked appointments.
-- ---------------------------------------------------------------------

create or replace function public.queue_for_doctor(p_doctor uuid)
returns table (
  visit_id uuid, token int, patient_name text, status text, priority int,
  source text, scheduled_at timestamptz, checked_in_at timestamptz,
  queue_pos int, eta_min int
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_avg numeric; v_date date; v_clinic uuid; v_remaining numeric := 0; v_doc_status text;
begin
  select d.avg_consult_min, d.clinic_id, d.status into v_avg, v_clinic, v_doc_status from doctors d where d.id = p_doctor;
  if v_avg is null then return; end if;
  v_date := clinic_today(v_clinic);

  -- time left with the patient currently inside
  select greatest(v_avg - extract(epoch from (now() - coalesce(v.started_at, v.called_at))) / 60.0, 1)
    into v_remaining
    from visits v
   where v.doctor_id = p_doctor and v.visit_date = v_date and v.status in ('called','in_consult')
   order by v.called_at desc nulls last limit 1;
  v_remaining := coalesce(v_remaining, 0);
  if v_doc_status = 'on_break' then v_remaining := v_remaining + 10; end if;

  return query
  with line as (
    select v.*, row_number() over (
      order by v.priority desc, coalesce(v.scheduled_at, v.checked_in_at, v.created_at), v.token
    )::int as pos
    from visits v
    where v.doctor_id = p_doctor and v.visit_date = v_date and v.status = 'waiting'
  )
  select l.id, l.token, l.patient_name, l.status, l.priority, l.source, l.scheduled_at, l.checked_in_at,
         l.pos, ceil(v_remaining + (l.pos - 1) * v_avg)::int
    from line l order by l.pos;
end $$;

-- How far behind schedule a doctor is (minutes), used for delay alerts.
create or replace function public.doctor_delay(p_doctor uuid)
returns int language plpgsql stable security definer set search_path = public as $$
declare v_delay numeric := 0;
begin
  select coalesce(max(extract(epoch from ((now() + (q.eta_min || ' minutes')::interval) - q.scheduled_at)) / 60.0), 0)
    into v_delay
    from queue_for_doctor(p_doctor) q
   where q.scheduled_at is not null;
  return greatest(round(v_delay), 0)::int;
end $$;

-- ---------------------------------------------------------------------
-- Public (no sign-in) functions used by patients and the TV screen
-- ---------------------------------------------------------------------

create or replace function public.get_clinic_public(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', c.id, 'name', c.name, 'slug', c.slug, 'address', c.address, 'phone', c.phone,
    'about', c.about, 'timezone', c.timezone,
    'doctors', coalesce((
      select json_agg(json_build_object(
        'id', d.id, 'name', d.name, 'specialty', d.specialty, 'room', d.room, 'fee', d.fee,
        'status', d.status, 'color', d.color, 'avg_consult_min', d.avg_consult_min,
        'waiting', (select count(*) from visits v where v.doctor_id = d.id
                     and v.visit_date = (now() at time zone c.timezone)::date and v.status = 'waiting'),
        'schedule', coalesce((select json_agg(json_build_object('weekday', s.weekday, 'start', s.start_time, 'end', s.end_time) order by s.weekday, s.start_time)
                               from doctor_schedules s where s.doctor_id = d.id), '[]'::json)
      ) order by d.name)
      from doctors d where d.clinic_id = c.id and d.is_active), '[]'::json)
  ) from clinics c where c.slug = lower(p_slug);
$$;

create or replace function public.get_available_slots(p_doctor uuid, p_date date)
returns table (slot_at timestamptz, label text) language plpgsql stable security definer set search_path = public as $$
declare v_tz text; v_wd int;
begin
  select c.timezone into v_tz from doctors d join clinics c on c.id = d.clinic_id where d.id = p_doctor and d.is_active;
  if v_tz is null then return; end if;
  v_wd := extract(dow from p_date)::int;
  return query
  select (gs at time zone v_tz) as slot_at, to_char(gs, 'HH12:MI AM') as label
    from doctor_schedules s,
         generate_series(p_date + s.start_time, p_date + s.end_time - make_interval(mins => s.slot_min),
                         make_interval(mins => s.slot_min)) gs
   where s.doctor_id = p_doctor and s.weekday = v_wd
     and (gs at time zone v_tz) > now() + interval '15 minutes'
     and not exists (select 1 from visits v where v.doctor_id = p_doctor and v.scheduled_at = (gs at time zone v_tz)
                       and v.status not in ('cancelled','no_show'))
   order by 1;
end $$;

create or replace function public.book_visit(
  p_slug text, p_doctor uuid, p_slot timestamptz, p_name text, p_phone text, p_age int, p_reason text
) returns json language plpgsql security definer set search_path = public as $$
declare v_clinic clinics; v_date date; v_token int; v_code text; v_id uuid;
begin
  select * into v_clinic from clinics where slug = lower(p_slug);
  if v_clinic.id is null then raise exception 'Clinic not found'; end if;
  if not exists (select 1 from doctors where id = p_doctor and clinic_id = v_clinic.id and is_active) then
    raise exception 'Doctor not found';
  end if;
  if length(trim(p_name)) < 2 or length(regexp_replace(p_phone, '\D', '', 'g')) < 8 then
    raise exception 'Please enter a valid name and phone number';
  end if;
  if not exists (select 1 from get_available_slots(p_doctor, (p_slot at time zone v_clinic.timezone)::date) s where s.slot_at = p_slot) then
    raise exception 'That time is no longer available. Please pick another slot.';
  end if;
  v_date := (p_slot at time zone v_clinic.timezone)::date;
  perform pg_advisory_xact_lock(hashtext(p_doctor::text || v_date::text));
  v_token := next_token(p_doctor, v_date);
  insert into visits (clinic_id, doctor_id, visit_date, token, patient_name, patient_phone, patient_age, reason,
                      source, scheduled_at, status, no_show_risk)
  values (v_clinic.id, p_doctor, v_date, v_token, trim(p_name), trim(p_phone), p_age, nullif(trim(p_reason), ''),
          'booking', p_slot, 'booked', estimate_no_show(v_clinic.id, trim(p_phone), p_slot))
  returning id, public_code into v_id, v_code;
  return json_build_object('id', v_id, 'code', v_code, 'token', v_token);
end $$;

create or replace function public.join_walkin(
  p_slug text, p_doctor uuid, p_name text, p_phone text, p_age int, p_reason text
) returns json language plpgsql security definer set search_path = public as $$
declare v_clinic clinics; v_date date; v_token int; v_code text; v_id uuid; v_status text;
begin
  select * into v_clinic from clinics where slug = lower(p_slug);
  if v_clinic.id is null then raise exception 'Clinic not found'; end if;
  select status into v_status from doctors where id = p_doctor and clinic_id = v_clinic.id and is_active;
  if v_status is null then raise exception 'Doctor not found'; end if;
  if v_status = 'off' then raise exception 'This doctor is not seeing patients right now'; end if;
  if length(trim(p_name)) < 2 or length(regexp_replace(p_phone, '\D', '', 'g')) < 8 then
    raise exception 'Please enter a valid name and phone number';
  end if;
  v_date := (now() at time zone v_clinic.timezone)::date;
  perform pg_advisory_xact_lock(hashtext(p_doctor::text || v_date::text));
  v_token := next_token(p_doctor, v_date);
  insert into visits (clinic_id, doctor_id, visit_date, token, patient_name, patient_phone, patient_age, reason,
                      source, status, checked_in_at, priority, priority_reason)
  values (v_clinic.id, p_doctor, v_date, v_token, trim(p_name), trim(p_phone), p_age, nullif(trim(p_reason), ''),
          'walkin', 'waiting', now(),
          case when p_age >= 65 or p_age <= 5 then 1 else 0 end,
          case when p_age >= 65 then 'Senior patient' when p_age <= 5 then 'Young child' end)
  returning id, public_code into v_id, v_code;
  return json_build_object('id', v_id, 'code', v_code, 'token', v_token);
end $$;

-- A patient with a booking taps "I'm here".
create or replace function public.check_in(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare v visits; v_today date;
begin
  select * into v from visits where public_code = p_code;
  if v.id is null then raise exception 'Ticket not found'; end if;
  v_today := clinic_today(v.clinic_id);
  if v.visit_date <> v_today then raise exception 'You can check in on the day of your appointment'; end if;
  if v.status = 'booked' then
    update visits set status = 'waiting', checked_in_at = now() where id = v.id;
  end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.set_travel_time(p_code text, p_minutes int)
returns json language plpgsql security definer set search_path = public as $$
begin
  update visits set travel_min = greatest(least(p_minutes, 240), 0), alerted_leave = false
   where public_code = p_code and status in ('booked','waiting');
  return json_build_object('ok', true);
end $$;

create or replace function public.cancel_ticket(p_code text)
returns json language plpgsql security definer set search_path = public as $$
begin
  update visits set status = 'cancelled' where public_code = p_code and status in ('booked','waiting');
  return json_build_object('ok', true);
end $$;

-- Everything the patient's tracking page needs.
create or replace function public.get_ticket(p_code text)
returns json language plpgsql stable security definer set search_path = public as $$
declare v visits; d doctors; c clinics; q record; v_now_serving int; v_delay int; v_ahead int;
begin
  select * into v from visits where public_code = p_code;
  if v.id is null then return null; end if;
  select * into d from doctors where id = v.doctor_id;
  select * into c from clinics where id = v.clinic_id;
  select * into q from queue_for_doctor(v.doctor_id) where visit_id = v.id;
  select token into v_now_serving from visits
   where doctor_id = v.doctor_id and visit_date = v.visit_date and status in ('called','in_consult')
   order by called_at desc nulls last limit 1;
  v_delay := case when v.visit_date = clinic_today(v.clinic_id) then doctor_delay(v.doctor_id) else 0 end;
  select count(*) into v_ahead from queue_for_doctor(v.doctor_id) x where x.queue_pos < coalesce(q.queue_pos, 0);
  return json_build_object(
    'code', v.public_code, 'token', v.token, 'status', v.status, 'patient_name', v.patient_name,
    'visit_date', v.visit_date, 'scheduled_at', v.scheduled_at, 'source', v.source, 'priority', v.priority,
    'travel_min', v.travel_min, 'telegram_linked', v.telegram_chat_id is not null, 'position', q.queue_pos, 'ahead', v_ahead, 'eta_min', q.eta_min,
    'now_serving', v_now_serving, 'delay_min', v_delay,
    'doctor', json_build_object('name', d.name, 'specialty', d.specialty, 'room', d.room, 'status', d.status,
                                'avg_consult_min', d.avg_consult_min, 'color', d.color),
    'clinic', json_build_object('name', c.name, 'slug', c.slug, 'address', c.address, 'phone', c.phone, 'timezone', c.timezone)
  );
end $$;

-- Waiting-room TV screen.
create or replace function public.get_display(p_slug text)
returns json language plpgsql stable security definer set search_path = public as $$
declare c clinics;
begin
  select * into c from clinics where slug = lower(p_slug);
  if c.id is null then return null; end if;
  return json_build_object(
    'clinic', json_build_object('name', c.name, 'timezone', c.timezone),
    'doctors', coalesce((
      select json_agg(json_build_object(
        'id', d.id, 'name', d.name, 'specialty', d.specialty, 'room', d.room, 'status', d.status, 'color', d.color,
        'avg_consult_min', d.avg_consult_min,
        'serving', (select json_build_object('token', v.token, 'status', v.status, 'called_at', v.called_at)
                      from visits v where v.doctor_id = d.id and v.visit_date = clinic_today(c.id)
                       and v.status in ('called','in_consult') order by v.called_at desc nulls last limit 1),
        'next', coalesce((select json_agg(json_build_object('token', q.token, 'eta_min', q.eta_min, 'priority', q.priority) order by q.queue_pos)
                            from (select * from queue_for_doctor(d.id) limit 5) q), '[]'::json),
        'waiting', (select count(*) from queue_for_doctor(d.id))
      ) order by d.name) from doctors d where d.clinic_id = c.id and d.is_active), '[]'::json)
  );
end $$;

-- Staff: add a colleague who already has an account.
create or replace function public.add_staff_by_email(p_clinic uuid, p_email text, p_role text, p_doctor uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if not is_clinic_admin(p_clinic) then raise exception 'Only clinic admins can add staff'; end if;
  if p_role not in ('admin','receptionist','doctor') then raise exception 'Invalid role'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'No account with that email yet. Ask them to sign up first, then add them.'; end if;
  insert into staff (clinic_id, user_id, email, role, doctor_id)
  values (p_clinic, v_user, lower(trim(p_email)), p_role, p_doctor)
  on conflict (clinic_id, user_id) do update set role = excluded.role, doctor_id = excluded.doctor_id;
  return json_build_object('ok', true);
end $$;

-- Staff: add a patient at the front desk (phone call or walk-in without a phone).
create or replace function public.add_reception_visit(
  p_doctor uuid, p_name text, p_phone text, p_age int, p_reason text, p_priority int default 0, p_priority_reason text default null
) returns json language plpgsql security definer set search_path = public as $$
declare v_clinic uuid; v_date date; v_token int; v_code text; v_id uuid;
begin
  select clinic_id into v_clinic from doctors where id = p_doctor;
  if v_clinic is null or not is_clinic_member(v_clinic) then raise exception 'Not allowed'; end if;
  v_date := clinic_today(v_clinic);
  perform pg_advisory_xact_lock(hashtext(p_doctor::text || v_date::text));
  v_token := next_token(p_doctor, v_date);
  insert into visits (clinic_id, doctor_id, visit_date, token, patient_name, patient_phone, patient_age, reason,
                      source, status, checked_in_at, priority, priority_reason)
  values (v_clinic, p_doctor, v_date, v_token, trim(p_name), coalesce(nullif(trim(p_phone), ''), 'n/a'), p_age,
          nullif(trim(p_reason), ''), 'reception', 'waiting', now(), coalesce(p_priority, 0), p_priority_reason)
  returning id, public_code into v_id, v_code;
  return json_build_object('id', v_id, 'code', v_code, 'token', v_token);
end $$;

-- Staff: move a waiting patient to another doctor (gets a new token for that doctor).
create or replace function public.move_visit(p_visit uuid, p_doctor uuid)
returns json language plpgsql security definer set search_path = public as $$
declare v visits; v_token int;
begin
  select * into v from visits where id = p_visit;
  if v.id is null or not is_clinic_member(v.clinic_id) then raise exception 'Not allowed'; end if;
  if not exists (select 1 from doctors where id = p_doctor and clinic_id = v.clinic_id) then raise exception 'Doctor not found'; end if;
  perform pg_advisory_xact_lock(hashtext(p_doctor::text || v.visit_date::text));
  v_token := next_token(p_doctor, v.visit_date);
  update visits set doctor_id = p_doctor, token = v_token, alerted_near = false where id = p_visit;
  insert into visit_events (clinic_id, visit_id, event, detail, actor)
  values (v.clinic_id, v.id, 'moved', 'token ' || v.token || ' -> ' || v_token, auth.uid());
  return json_build_object('token', v_token);
end $$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------

alter table public.clinics          enable row level security;
alter table public.doctors          enable row level security;
alter table public.doctor_schedules enable row level security;
alter table public.staff            enable row level security;
alter table public.visits           enable row level security;
alter table public.visit_events     enable row level security;
alter table public.notifications    enable row level security;

drop policy if exists clinics_select on public.clinics;
create policy clinics_select on public.clinics for select to authenticated using (is_clinic_member(id) or owner_id = auth.uid());
drop policy if exists clinics_insert on public.clinics;
create policy clinics_insert on public.clinics for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists clinics_update on public.clinics;
create policy clinics_update on public.clinics for update to authenticated using (is_clinic_admin(id)) with check (is_clinic_admin(id));

drop policy if exists doctors_all on public.doctors;
drop policy if exists doctors_select on public.doctors;
create policy doctors_select on public.doctors for select to authenticated using (is_clinic_member(clinic_id));
drop policy if exists doctors_write on public.doctors;
create policy doctors_write on public.doctors for all to authenticated using (is_clinic_member(clinic_id)) with check (is_clinic_member(clinic_id));

drop policy if exists schedules_rw on public.doctor_schedules;
create policy schedules_rw on public.doctor_schedules for all to authenticated
  using (exists (select 1 from doctors d where d.id = doctor_id and is_clinic_member(d.clinic_id)))
  with check (exists (select 1 from doctors d where d.id = doctor_id and is_clinic_admin(d.clinic_id)));

drop policy if exists staff_select on public.staff;
create policy staff_select on public.staff for select to authenticated using (is_clinic_member(clinic_id));
drop policy if exists staff_delete on public.staff;
create policy staff_delete on public.staff for delete to authenticated using (is_clinic_admin(clinic_id) and user_id <> auth.uid());

drop policy if exists visits_rw on public.visits;
create policy visits_rw on public.visits for all to authenticated using (is_clinic_member(clinic_id)) with check (is_clinic_member(clinic_id));

drop policy if exists events_select on public.visit_events;
create policy events_select on public.visit_events for select to authenticated using (is_clinic_member(clinic_id));

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated using (is_clinic_member(clinic_id));

-- Public functions may be called without signing in.
grant execute on function public.get_clinic_public(text) to anon, authenticated;
grant execute on function public.get_available_slots(uuid, date) to anon, authenticated;
grant execute on function public.book_visit(text, uuid, timestamptz, text, text, int, text) to anon, authenticated;
grant execute on function public.join_walkin(text, uuid, text, text, int, text) to anon, authenticated;
grant execute on function public.check_in(text) to anon, authenticated;
grant execute on function public.set_travel_time(text, int) to anon, authenticated;
grant execute on function public.cancel_ticket(text) to anon, authenticated;
grant execute on function public.get_ticket(text) to anon, authenticated;
grant execute on function public.get_display(text) to anon, authenticated;

-- Internal helpers are not callable from the browser (they would expose patient data).
-- The server (service role) and the public functions above still use them.
revoke execute on function public.next_token(uuid, date) from anon, authenticated, public;
revoke execute on function public.estimate_no_show(uuid, text, timestamptz) from anon, authenticated, public;
revoke execute on function public.queue_for_doctor(uuid) from anon, authenticated, public;
revoke execute on function public.doctor_delay(uuid) from anon, authenticated, public;
grant execute on function public.queue_for_doctor(uuid) to service_role;
grant execute on function public.doctor_delay(uuid) to service_role;
grant execute on function public.next_token(uuid, date) to service_role;
grant execute on function public.estimate_no_show(uuid, text, timestamptz) to service_role;

-- ---------------------------------------------------------------------
-- Realtime: staff screens update instantly
-- ---------------------------------------------------------------------
do $$
begin
  begin alter publication supabase_realtime add table public.visits; exception when others then null; end;
  begin alter publication supabase_realtime add table public.doctors; exception when others then null; end;
  begin alter publication supabase_realtime add table public.notifications; exception when others then null; end;
end $$;
