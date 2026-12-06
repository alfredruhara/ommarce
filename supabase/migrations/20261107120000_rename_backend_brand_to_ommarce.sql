-- Keep existing installations in step with the application rename while
-- preserving function grants and the row-level security dependencies.
DO $migration$
DECLARE
  function_row record;
  target_signature text;
  function_definition text;
BEGIN
  IF to_regtype('public.primo_role') IS NOT NULL
     AND to_regtype('public.ommarce_role') IS NULL THEN
    ALTER TYPE public.primo_role RENAME TO ommarce_role;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'primo_private')
     AND NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'ommarce_private') THEN
    ALTER SCHEMA primo_private RENAME TO ommarce_private;
  END IF;

  FOR function_row IN
    SELECT
      namespace.nspname,
      procedure.proname,
      pg_get_function_identity_arguments(procedure.oid) AS identity_arguments
    FROM pg_proc AS procedure
    JOIN pg_namespace AS namespace ON namespace.oid = procedure.pronamespace
    WHERE namespace.nspname IN ('public', 'ommarce_private')
      AND procedure.proname LIKE 'primo\_%' ESCAPE '\'
    ORDER BY namespace.nspname, procedure.proname, identity_arguments
  LOOP
    target_signature := format(
      '%I.%I(%s)',
      function_row.nspname,
      replace(function_row.proname, 'primo_', 'ommarce_'),
      function_row.identity_arguments
    );

    IF to_regprocedure(target_signature) IS NULL THEN
      EXECUTE format(
        'ALTER FUNCTION %I.%I(%s) RENAME TO %I',
        function_row.nspname,
        function_row.proname,
        function_row.identity_arguments,
        replace(function_row.proname, 'primo_', 'ommarce_')
      );
    END IF;
  END LOOP;

  -- PostgreSQL keeps PL/pgSQL function bodies as source text, so update their
  -- internal calls and custom transaction settings after renaming the objects.
  FOR function_row IN
    SELECT procedure.oid
    FROM pg_proc AS procedure
    JOIN pg_namespace AS namespace ON namespace.oid = procedure.pronamespace
    WHERE namespace.nspname IN ('public', 'ommarce_private')
      AND procedure.proname LIKE 'ommarce\_%' ESCAPE '\'
      AND procedure.prokind IN ('f', 'p')
  LOOP
    function_definition := pg_get_functiondef(function_row.oid);
    function_definition := replace(function_definition, 'primo_private', 'ommarce_private');
    function_definition := replace(function_definition, 'primo_', 'ommarce_');
    function_definition := replace(function_definition, 'primo.', 'ommarce.');
    function_definition := replace(function_definition, 'Primo', 'Ommarce');
    function_definition := replace(function_definition, 'PRIMO', 'OMMARCE');

    IF function_definition <> pg_get_functiondef(function_row.oid) THEN
      EXECUTE function_definition;
    END IF;
  END LOOP;
END
$migration$;

NOTIFY pgrst, 'reload schema';
