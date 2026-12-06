CREATE OR REPLACE FUNCTION public.primo_validate_sale_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.primo_role() = 'Manager'
    AND EXISTS (
      SELECT 1
      FROM jsonb_array_elements(COALESCE(NEW.items, '[]'::jsonb)) item
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.products p
        WHERE p.id = item->>'productId'
          AND p.location = NEW.location
      )
    )
  THEN
    RAISE EXCEPTION 'Sale products must belong to the assigned sale branch'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.primo_validate_sale_scope() FROM PUBLIC, anon, authenticated;
