-- The dashboard is authenticated. Keep the business tables inaccessible to
-- anonymous clients while allowing signed-in team members to use the app.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'products',
    'customers',
    'sales',
    'payments',
    'transfers',
    'members',
    'stock_movements',
    'branches'
  ] LOOP
    IF to_regclass(format('public.%s', table_name)) IS NOT NULL THEN
      EXECUTE format('REVOKE SELECT, INSERT, UPDATE, DELETE ON public.%I FROM anon', table_name);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', table_name);
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
      EXECUTE format('DROP POLICY IF EXISTS "Open access for now" ON public.%I', table_name);
      EXECUTE format('DROP POLICY IF EXISTS "Authenticated access" ON public.%I', table_name);
      EXECUTE format(
        'CREATE POLICY "Authenticated access" ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)',
        table_name
      );
    END IF;
  END LOOP;
END $$;
