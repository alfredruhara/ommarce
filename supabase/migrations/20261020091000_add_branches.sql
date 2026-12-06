CREATE TABLE IF NOT EXISTS public.branches (
  id text PRIMARY KEY,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  image_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.branches'::regclass
      AND conname = 'branches_name_key'
  ) THEN
    ALTER TABLE public.branches ADD CONSTRAINT branches_name_key UNIQUE (name);
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.branches TO authenticated;
GRANT ALL ON public.branches TO service_role;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'branches'
      AND policyname = 'Authenticated access'
  ) THEN
    CREATE POLICY "Authenticated access"
      ON public.branches
      FOR ALL
      TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

INSERT INTO public.branches (id, name, active)
VALUES
  ('BR-MAIN', 'Main Branch', true),
  ('BR-EAST', 'East Market Store', true),
  ('BR-NORTH', 'North Point', true)
ON CONFLICT (name) DO NOTHING;
