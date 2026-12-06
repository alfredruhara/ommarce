-- A transfer is completed at creation time: source stock is reserved,
-- destination stock is received, and the transfer is recorded as Received.
ALTER TABLE public.transfers
  ALTER COLUMN status SET DEFAULT 'Received';

-- Complete existing protected transfers that were waiting in the old
-- Pending/In Transit states. Transfers with stock_reserved=true already have
-- their source stock removed, so only the destination side is applied here.
DO $$
DECLARE
  t public.transfers;
  source_product public.products;
  destination_product_id text;
BEGIN
  FOR t IN
    SELECT *
    FROM public.transfers
    WHERE status IN ('Pending', 'In Transit')
      AND stock_reserved
    ORDER BY created_at, id
  LOOP
    SELECT * INTO source_product
    FROM public.products
    WHERE id = t.product_id
       OR (t.product_id IS NULL AND name = t.product AND location = t."from")
    ORDER BY id
    LIMIT 1
    FOR UPDATE;

    IF source_product.id IS NULL THEN
      RAISE EXCEPTION 'Source product not found for transfer %', t.id;
    END IF;

    PERFORM pg_advisory_xact_lock(hashtextextended(source_product.code || ':' || t."to", 0));
    SELECT id INTO destination_product_id
    FROM public.products
    WHERE code = source_product.code
      AND location = t."to"
    ORDER BY id
    LIMIT 1
    FOR UPDATE;

    PERFORM set_config('primo.stock_event', 'Transfer received', true);
    PERFORM set_config('primo.stock_source', t."from", true);
    PERFORM set_config('primo.stock_destination', t."to", true);
    PERFORM set_config('primo.stock_reference', t.id, true);

    IF destination_product_id IS NULL THEN
      INSERT INTO public.products(
        id, name, code, category, stock, buy, price, discount,
        location, threshold, image_urls, active
      ) VALUES (
        'P-' || gen_random_uuid(), source_product.name, source_product.code,
        source_product.category, t.qty, source_product.buy, source_product.price,
        source_product.discount, t."to", source_product.threshold,
        source_product.image_urls, source_product.active
      );
    ELSE
      UPDATE public.products
      SET stock = stock + t.qty
      WHERE id = destination_product_id;
    END IF;

    UPDATE public.transfers
    SET status = 'Received'
    WHERE id = t.id;
  END LOOP;

  PERFORM set_config('primo.stock_event', '', true);
  PERFORM set_config('primo.stock_source', '', true);
  PERFORM set_config('primo.stock_destination', '', true);
  PERFORM set_config('primo.stock_reference', '', true);
END;
$$;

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
  destination_product_id text;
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

  PERFORM set_config('primo.stock_source', source_branch, true);
  PERFORM set_config('primo.stock_destination', destination, true);
  PERFORM set_config('primo.stock_reference', transfer_id, true);
  PERFORM set_config('primo.stock_event', 'Transfer sent', true);
  UPDATE public.products SET stock = stock - quantity WHERE id = p.id;

  PERFORM pg_advisory_xact_lock(hashtextextended(p.code || ':' || destination, 0));
  SELECT id INTO destination_product_id
  FROM public.products
  WHERE code = p.code
    AND location = destination
  ORDER BY id
  LIMIT 1
  FOR UPDATE;

  INSERT INTO public.transfers(
    id, product, product_id, qty, "from", "to", status, stock_reserved,
    transfer_value, estimated_value, paid, payment_method, expected_clearance_date
  ) VALUES (
    transfer_id, p.name, p.id, quantity, source_branch, destination,
    'Received', true, transfer_value, estimated_value, paid_amount,
    NULLIF(payment_method, 'Not paid'), expected_clearance_date
  );

  PERFORM set_config('primo.stock_event', 'Transfer received', true);
  IF destination_product_id IS NULL THEN
    INSERT INTO public.products(
      id, name, code, category, stock, buy, price, discount,
      location, threshold, image_urls, active
    ) VALUES (
      'P-' || gen_random_uuid(), p.name, p.code, p.category, quantity,
      p.buy, p.price, p.discount, destination, p.threshold, p.image_urls, p.active
    );
  ELSE
    UPDATE public.products
    SET stock = stock + quantity
    WHERE id = destination_product_id;
  END IF;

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
