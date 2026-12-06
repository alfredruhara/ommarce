CREATE OR REPLACE FUNCTION primo_private.primo_adjust_stock(
  product_id text,
  delta integer,
  event_type text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
DECLARE
  product_row public.products;
BEGIN
  SELECT *
  INTO product_row
  FROM public.products
  WHERE public.products.id = product_id
  FOR UPDATE;

  IF product_row.id IS NULL OR NOT public.primo_location_allowed(product_row.location) THEN
    RAISE EXCEPTION 'Assigned branch access required' USING ERRCODE='42501';
  END IF;

  IF delta IS NULL
     OR delta = 0
     OR product_row.stock + delta < 0
     OR event_type NOT IN ('Received', 'Adjustment', 'Out of stock')
     OR (event_type = 'Received' AND delta < 0) THEN
    RAISE EXCEPTION 'Invalid stock adjustment';
  END IF;

  PERFORM set_config('primo.stock_event', event_type, true);
  PERFORM set_config('primo.stock_reference', 'ADJ-' || gen_random_uuid(), true);
  UPDATE public.products
  SET stock = stock + delta
  WHERE public.products.id = product_row.id;
  PERFORM set_config('primo.stock_event', '', true);
  PERFORM set_config('primo.stock_reference', '', true);
END;
$$;

REVOKE ALL ON FUNCTION primo_private.primo_adjust_stock(text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION primo_private.primo_adjust_stock(text, integer, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.primo_adjust_stock(
  product_id text,
  delta integer,
  event_type text
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path=public
AS $$
  SELECT primo_private.primo_adjust_stock(product_id, delta, event_type)
$$;

REVOKE ALL ON FUNCTION public.primo_adjust_stock(text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.primo_adjust_stock(text, integer, text) TO authenticated;
