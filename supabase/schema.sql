-- Φαράγγια Ελλάδας: βάση για check-in / αναφορές κατάστασης.
-- Τρέχει ΜΙΑ φορά στο Supabase: SQL Editor → New query → επικόλληση → Run.
-- Μπορεί να ξανατρέξει χωρίς πρόβλημα.

-- 1. Admins (όσοι εγκρίνουν αναφορές)
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

drop policy if exists "admins see admins" on public.admins;
create policy "admins see admins" on public.admins for select using (public.is_admin() or user_id = auth.uid());

-- 2. Αναφορές (check-ins)
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  canyon_id text not null check (canyon_id ~ '^[a-z0-9-]{1,60}$'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 40),
  descent_date date not null check (descent_date <= current_date + 1 and descent_date >= current_date - 400),
  completed boolean not null default true,
  water_level text not null check (water_level in ('dry', 'low', 'normal', 'high', 'dangerous')),
  anchors text not null check (anchors in ('good', 'worn', 'missing', 'unknown')),
  obstacles text check (char_length(obstacles) <= 500),
  comment text check (char_length(comment) <= 1000),
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id)
);
create index if not exists checkins_canyon_idx on public.checkins (canyon_id, status, descent_date desc);
alter table public.checkins enable row level security;

-- Όλοι βλέπουν τις εγκεκριμένες. Ο συντάκτης βλέπει και τις δικές του. Οι admins βλέπουν όλες.
drop policy if exists "read approved or own" on public.checkins;
create policy "read approved or own" on public.checkins for select
  using (status = 'approved' or user_id = auth.uid() or public.is_admin());

-- Μόνο συνδεδεμένοι χρήστες, μόνο για τον εαυτό τους, μόνο ως «σε αναμονή».
drop policy if exists "insert own pending" on public.checkins;
create policy "insert own pending" on public.checkins for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and reviewed_at is null and reviewed_by is null);

-- Έγκριση/απόρριψη μόνο από admins.
drop policy if exists "admins update" on public.checkins;
create policy "admins update" on public.checkins for update using (public.is_admin()) with check (public.is_admin());

-- Διαγραφή: admins, ή ο συντάκτης όσο είναι σε αναμονή.
drop policy if exists "delete own pending or admin" on public.checkins;
create policy "delete own pending or admin" on public.checkins for delete
  using (public.is_admin() or (user_id = auth.uid() and status = 'pending'));

-- Όριο: έως 5 αναφορές ανά χρήστη ανά 24 ώρες (κατά του spam).
create or replace function public.checkins_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.checkins where user_id = new.user_id and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'Πολλές αναφορές σε 24 ώρες. Δοκίμασε αργότερα.';
  end if;
  return new;
end;
$$;
drop trigger if exists checkins_rate_limit on public.checkins;
create trigger checkins_rate_limit before insert on public.checkins
  for each row execute function public.checkins_rate_limit();

-- 3. Φωτογραφίες: bucket «checkin-photos», έως 5 MB, μόνο εικόνες.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkin-photos', 'checkin-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Ο καθένας ανεβάζει μόνο στον δικό του φάκελο (<user id>/...).
drop policy if exists "upload own folder" on storage.objects;
create policy "upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'checkin-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "delete own or admin photos" on storage.objects;
create policy "delete own or admin photos" on storage.objects for delete
  using (bucket_id = 'checkin-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 4. Κάνε τον εαυτό σου admin (ΜΕΤΑ την πρώτη σου σύνδεση στον χάρτη).
-- Αντικατέστησε το email και τρέξε μόνο αυτή τη γραμμή:
-- insert into public.admins (user_id) select id from auth.users where email = 'TO-EMAIL-SOU@example.com' on conflict do nothing;
