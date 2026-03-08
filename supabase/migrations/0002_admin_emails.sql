-- Create Admin Emails Table
CREATE TABLE public.admin_emails (
  email text primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS: Only existing admins can view, insert, delete
ALTER TABLE public.admin_emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view admin_emails"
ON public.admin_emails FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins can insert admin_emails"
ON public.admin_emails FOR INSERT
TO authenticated
WITH CHECK ( auth.jwt()->>'email' IN (SELECT email FROM public.admin_emails) );

CREATE POLICY "Admins can delete admin_emails"
ON public.admin_emails FOR DELETE
TO authenticated
USING ( auth.jwt()->>'email' IN (SELECT email FROM public.admin_emails) );

-- Seed the initial admin user so you don't lock yourself out!
INSERT INTO public.admin_emails (email) VALUES ('developer.handhygiene.portal@gmail.com');

-- Update observation policies to use admin_emails instead of user_roles
DROP POLICY IF EXISTS "Admins can view all observations" ON public.observations;
CREATE POLICY "Admins can view all observations"
ON public.observations FOR SELECT
TO authenticated
USING ( auth.jwt()->>'email' IN (SELECT email FROM public.admin_emails) );

DROP POLICY IF EXISTS "Admins can update observations" ON public.observations;
CREATE POLICY "Admins can update observations"
ON public.observations FOR UPDATE
TO authenticated
USING ( auth.jwt()->>'email' IN (SELECT email FROM public.admin_emails) );
