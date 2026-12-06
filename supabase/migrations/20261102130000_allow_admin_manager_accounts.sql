-- Admin is Primo's subadmin role. Allow it to create and manage Manager
-- accounts while keeping Super Admin-only role changes protected.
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
  IF public.primo_role() NOT IN ('Super Admin', 'Admin') THEN
    RAISE EXCEPTION 'Account management access required' USING ERRCODE = '42501';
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

CREATE OR REPLACE FUNCTION public.primo_set_access(
  target uuid,
  new_role public.primo_role,
  is_active boolean,
  assignments jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role public.primo_role := public.primo_role();
  existing_role public.primo_role;
  requested_assignments jsonb := COALESCE(assignments, '[]'::jsonb);
BEGIN
  IF caller_role NOT IN ('Super Admin', 'Admin') THEN
    RAISE EXCEPTION 'Account management access required' USING ERRCODE = '42501';
  END IF;

  IF caller_role = 'Admin' AND new_role <> 'Manager' THEN
    RAISE EXCEPTION 'Subadmins can only manage Manager accounts' USING ERRCODE = '42501';
  END IF;

  SELECT role INTO existing_role
  FROM public.user_roles
  WHERE user_id = target;

  IF caller_role = 'Admin' AND existing_role IS NOT NULL AND existing_role <> 'Manager' THEN
    RAISE EXCEPTION 'Subadmins cannot change this account' USING ERRCODE = '42501';
  END IF;

  IF target = auth.uid() AND (new_role <> 'Super Admin' OR NOT is_active) THEN
    RAISE EXCEPTION 'You cannot remove your own Super Admin access';
  END IF;

  IF new_role = 'Manager' AND jsonb_array_length(requested_assignments) = 0 THEN
    RAISE EXCEPTION 'Assign at least one branch';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(requested_assignments) item
    LEFT JOIN public.branches b ON b.id = item->>'branchId'
    WHERE b.id IS NULL OR NOT b.active
  ) THEN
    RAISE EXCEPTION 'Choose valid active branches';
  END IF;

  INSERT INTO public.user_roles(user_id, role, active)
  VALUES (target, new_role, is_active)
  ON CONFLICT(user_id) DO UPDATE
    SET role = EXCLUDED.role,
        active = EXCLUDED.active;

  DELETE FROM public.user_branch_assignments WHERE user_id = target;
  INSERT INTO public.user_branch_assignments(user_id, branch_id, can_send, can_receive)
  SELECT
    target,
    item->>'branchId',
    COALESCE((item->>'canSend')::boolean, true),
    COALESCE((item->>'canReceive')::boolean, true)
  FROM jsonb_array_elements(requested_assignments) item;
END;
$$;

REVOKE ALL ON FUNCTION public.primo_access_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.primo_access_users() TO authenticated;
REVOKE ALL ON FUNCTION public.primo_set_access(uuid, public.primo_role, boolean, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.primo_set_access(uuid, public.primo_role, boolean, jsonb) TO authenticated;
