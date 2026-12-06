-- Customer ownership is defined by branch, not by the user who created the row.
DROP POLICY IF EXISTS customer_access ON public.customers;
CREATE POLICY customer_access ON public.customers
  FOR ALL TO authenticated
  USING (
    public.primo_role() IN ('Super Admin', 'Admin')
    OR (
      public.primo_role() = 'Manager'
      AND public.primo_location_allowed(location)
    )
  )
  WITH CHECK (
    (
      public.primo_role() IN ('Super Admin', 'Admin')
      AND EXISTS (
        SELECT 1
        FROM public.branches b
        WHERE b.name = location
          AND b.active
      )
    )
    OR (
      public.primo_role() = 'Manager'
      AND public.primo_location_allowed(location)
      AND EXISTS (
        SELECT 1
        FROM public.branches b
        WHERE b.name = location
          AND b.active
      )
    )
  );

CREATE OR REPLACE FUNCTION primo_private.primo_workspace_scoped()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  w jsonb;
  r public.primo_role := public.primo_role();
BEGIN
  IF r IS NULL THEN
    RAISE EXCEPTION 'No active role assigned' USING ERRCODE = '42501';
  END IF;

  w := primo_private.primo_workspace_base();
  w := jsonb_set(
    w,
    '{customers}',
    COALESCE((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY c.created_at, c.id)
      FROM public.customers c
      WHERE r IN ('Super Admin', 'Admin')
         OR (
           r = 'Manager'
           AND public.primo_location_allowed(c.location)
         )
    ), '[]'::jsonb)
  );
  w := jsonb_set(
    w,
    '{branches}',
    COALESCE((
      SELECT jsonb_agg(
        CASE
          WHEN r = 'Admin' THEN jsonb_build_object('id', b.id, 'name', b.name, 'active', b.active)
          ELSE to_jsonb(b)
        END
        ORDER BY b.name
      )
      FROM public.branches b
      WHERE r <> 'Manager' OR public.primo_location_allowed(b.name)
    ), '[]'::jsonb)
  );
  w := w || jsonb_build_object(
    'transfer_branches', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'active', b.active) ORDER BY b.name)
      FROM public.branches b
      WHERE b.active
    ), '[]'::jsonb),
    'stock_history', COALESCE((
      SELECT jsonb_agg(to_jsonb(h) ORDER BY h.created_at, h.id)
      FROM public.branch_stock_history h
      WHERE public.primo_location_allowed(h.location)
    ), '[]'::jsonb)
  );
  RETURN w;
END;
$$;

REVOKE ALL ON FUNCTION primo_private.primo_workspace_scoped() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION primo_private.primo_workspace_scoped() TO authenticated;
