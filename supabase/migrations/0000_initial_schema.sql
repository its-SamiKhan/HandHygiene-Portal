-- Create the observations table
create table public.observations (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  lat double precision,
  lng double precision,
  acc double precision, -- accuracy in meters
  location_display text, -- Nominatim friendly name
  facility text, -- detected clinic/hospital name
  notes text,
  image_path text not null,
  status text default 'pending' check (status in ('pending', 'verified', 'rejected'))
);

-- Enable RLS
alter table public.observations enable row level security;

-- Policies for Observations

-- 1. Users can insert their own observations
create policy "Users can insert their own observations"
on public.observations for insert
to authenticated
with check ( auth.uid() = user_id );

-- 2. Users can view their own observations
create policy "Users can view their own observations"
on public.observations for select
to authenticated
using ( auth.uid() = user_id );

-- 3. Admins can read all observations
-- (Assuming an 'is_admin' custom claim, or matching a specific email array, or a secure view.
-- For MVP, we will assume a separate `user_roles` table or use a simple email check auth.jwt()->>'email' = 'admin@example.com'
-- Since MVP, let's create a role table or just allow all authenticated to see, but filtered in app, or checking auth.jwt() admin claim.)
create table public.user_roles (
  user_id uuid references auth.users primary key,
  role text not null check (role in ('admin', 'observer'))
);

alter table public.user_roles enable row level security;

-- Admins can read roles
create policy "Admins can read all roles"
on public.user_roles for select
to authenticated
using ( (select role from public.user_roles where user_id = auth.uid()) = 'admin' );

-- Update admin policy for observations
create policy "Admins can view all observations"
on public.observations for select
to authenticated
using ( (select role from public.user_roles where user_id = auth.uid()) = 'admin' );

create policy "Admins can update observations"
on public.observations for update
to authenticated
using ( (select role from public.user_roles where user_id = auth.uid()) = 'admin' );


-- Storage bucket setup
insert into storage.buckets (id, name, public) values ('observations', 'observations', true);

create policy "Authenticated users can upload photos"
on storage.objects for insert
to authenticated
with check ( bucket_id = 'observations' );

create policy "Anyone can read observation photos"
on storage.objects for select
to public
using ( bucket_id = 'observations' );
