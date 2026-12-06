-- A created transfer has already reserved stock and is on its way to the
-- destination. Pending is no longer part of the normal transfer lifecycle.
ALTER TABLE public.transfers
  ALTER COLUMN status SET DEFAULT 'In Transit';

-- Normalize transfers created before this lifecycle change. Keep other
-- statuses untouched so received and cancelled history remains accurate.
UPDATE public.transfers
SET status = 'In Transit'
WHERE status = 'Pending';

-- Explicitly set the status in the protected creation RPC as well. This keeps
-- the behavior correct even if a future schema change restores the default.
CREATE OR REPLACE FUNCTION public.primo_create_transfer(
  product_id text,
  quantity integer,
  destination text,
  source_branch text,
  transfer_value numeric DEFAULT NULL,
  estimated_value numeric DEFAULT NULL,
  paid numeric DEFAULT 0,
  payment_method text DEFAULT NULL,
  expected_clearance_date date DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p public.products;
  transfer_id text := 'TRF-' || gen_random_uuid();
  paid_amount numeric := COALESCE(paid, 0);
  receivable numeric := COALESCE(estimated_value, transfer_value, 0);
BEGIN
  IF public.primo_role() = 'Admin' AND (
    transfer_value IS NOT NULL OR estimated_value IS NOT NULL OR paid_amount > 0
    OR payment_method IS NOT NULL OR expected_clearance_date IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Financial access required' USING ERRCODE = '42501';
  END IF;
  IF transfer_value IS NOT NULL AND transfer_value < 0 THEN
    RAISE EXCEPTION 'Transfer value cannot be negative';
  END IF;
  IF estimated_value IS NOT NULL AND estimated_value < 0 THEN
    RAISE EXCEPTION 'Estimated sale value cannot be negative';
  END IF;
  IF paid_amount < 0 OR paid_amount > receivable THEN
    RAISE EXCEPTION 'Amount paid cannot exceed the transfer amount';
  END IF;
  IF paid_amount > 0 AND NULLIF(payment_method, '') IS NULL THEN
    RAISE EXCEPTION 'Choose a payment method for the amount paid';
  END IF;

  SELECT * INTO p FROM public.products WHERE id = product_id FOR UPDATE;
  IF p.id IS NULL OR source_branch IS DISTINCT FROM p.location OR NOT public.primo_transfer_allowed(source_branch, 'send') THEN
    RAISE EXCEPTION 'Transfer source must be your authorized current branch' USING ERRCODE = '42501';
  END IF;
  IF quantity <= 0 OR quantity > p.stock OR NOT p.active THEN
    RAISE EXCEPTION 'Invalid quantity or insufficient stock';
  END IF;
  IF destination = source_branch OR NOT EXISTS (SELECT 1 FROM public.branches WHERE name = destination AND active) THEN
    RAISE EXCEPTION 'Choose another active destination branch';
  END IF;

  PERFORM set_config('primo.stock_event', 'Transfer sent', true);
  PERFORM set_config('primo.stock_source', source_branch, true);
  PERFORM set_config('primo.stock_destination', destination, true);
  PERFORM set_config('primo.stock_reference', transfer_id, true);
  UPDATE public.products SET stock = stock - quantity WHERE id = p.id;
  INSERT INTO public.transfers(
    id, product, product_id, qty, "from", "to", status, stock_reserved,
    transfer_value, estimated_value, paid, payment_method, expected_clearance_date
  ) VALUES (
    transfer_id, p.name, p.id, quantity, source_branch, destination, 'In Transit', true,
    transfer_value, estimated_value, paid_amount, NULLIF(payment_method, 'Not paid'), expected_clearance_date
  );
  IF paid_amount > 0 THEN
    INSERT INTO public.payments(id, sale_id, transfer_id, customer, amount, method)
    VALUES ('PAY-' || gen_random_uuid(), NULL, transfer_id, destination, paid_amount, payment_method);
  END IF;
  PERFORM set_config('primo.stock_event', '', true);
  PERFORM set_config('primo.stock_source', '', true);
  PERFORM set_config('primo.stock_destination', '', true);
  PERFORM set_config('primo.stock_reference', '', true);
  RETURN transfer_id;
END;
$$;

REVOKE ALL ON FUNCTION public.primo_create_transfer(text, integer, text, text, numeric, numeric, numeric, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.primo_create_transfer(text, integer, text, text, numeric, numeric, numeric, text, date) TO authenticated;
