-- Migration to create an RPC function for administrators to fetch observations with user details

CREATE OR REPLACE FUNCTION public.get_admin_observations()
RETURNS TABLE (
    id uuid,
    user_id uuid,
    created_at timestamptz,
    lat float8,
    lng float8,
    acc float8,
    location_display text,
    facility text,
    notes text,
    image_path text,
    status text,
    role text,
    submission_type text,
    image_public_url text,
    structured_data jsonb,
    compliance_percent numeric,
    submitter_email text,
    submitter_name text,
    submitter_avatar text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check if the calling user is an admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admin_emails 
        WHERE email = (SELECT auth.jwt() ->> 'email')
    ) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    RETURN QUERY
    SELECT 
        o.id,
        o.user_id,
        o.created_at,
        o.lat,
        o.lng,
        o.acc,
        o.location_display,
        o.facility,
        o.notes,
        o.image_path,
        o.status,
        o.role,
        o.submission_type,
        o.image_public_url,
        o.structured_data,
        o.compliance_percent,
        u.email::text as submitter_email,
        (u.raw_user_meta_data->>'full_name')::text as submitter_name,
        (u.raw_user_meta_data->>'avatar_url')::text as submitter_avatar
    FROM public.observations o
    LEFT JOIN auth.users u ON o.user_id = u.id
    ORDER BY o.created_at DESC;
END;
$$;

-- Grant execution to authenticated users (the function itself checks admin table)
GRANT EXECUTE ON FUNCTION public.get_admin_observations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_observations() TO service_role;
