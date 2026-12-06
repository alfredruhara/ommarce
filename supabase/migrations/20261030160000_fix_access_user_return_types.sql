-- auth.users.email is varchar in some Supabase projects. Cast the projected
-- fields so the SECURITY DEFINER function matches its declared text columns.
CREATE OR REPLACE FUNCTION public.primo_access_users()
RETURNS TABLE (
  id uuid,
  email text,
  name text,
  role public.primo_role,
  active boolean,
  assignments jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, auth
AS $$
BEGIN
  IF public.primo_role() IS DISTINCT FROM 'Super Admin' THEN
    RAISE EXCEPTION 'Super Admin access required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    COALESCE(u.email, '')::text,
    COALESCE(NULLIF(u.raw_user_meta_data->>'name', ''), u.email, '')::text,
    r.role,
    COALESCE(r.active, false),
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'branchId', a.branch_id,
            'canSend', a.can_send,
            'canReceive', a.can_receive
          )
          ORDER BY a.branch_id
        )
        FROM public.user_branch_assignments a
        WHERE a.user_id = u.id
      ),
      '[]'::jsonb
    )
  FROM auth.users u
  LEFT JOIN public.user_roles r ON r.user_id = u.id
  ORDER BY lower(COALESCE(u.email, ''));
END;
$$;

REVOKE ALL ON FUNCTION public.primo_access_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.primo_access_users() TO authenticated;
