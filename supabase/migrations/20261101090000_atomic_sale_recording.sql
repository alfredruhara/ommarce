-- Record a sale, its payment, and its stock effects in one transaction.
-- The client must not persist these three effects independently: a partial
-- write could otherwise reduce stock while leaving no visible sale record.
CREATE OR REPLACE FUNCTION public.primo_create_sale(
  p_customer text,
  p_sale_items jsonb,
  p_amount_paid numeric DEFAULT 0,
  p_payment_method text DEFAULT NULL,
  p_location text DEFAULT NULL,
  p_staff text DEFAULT '',
  p_payment_date date DEFAULT NULL,
  p_payment_reference text DEFAULT NULL,
  p_delivery_address text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sale_id text := 'SAL-' || gen_random_uuid();
  item jsonb;
  product_row public.products;
  product_id text;
  quantity integer;
  unit_price numeric;
  computed_total numeric := 0;
  paid_amount numeric := GREATEST(0, COALESCE(p_amount_paid, 0));
  normalized_items jsonb := '[]'::jsonb;
BEGIN
  IF public.primo_role() NOT IN ('Super Admin', 'Manager') THEN
    RAISE EXCEPTION 'Sales access required' USING ERRCODE = '42501';
  END IF;
  IF NULLIF(trim(p_customer), '') IS NULL THEN
    RAISE EXCEPTION 'Choose a customer';
  END IF;
  IF NULLIF(trim(p_location), '') IS NULL OR NOT public.primo_location_allowed(p_location) THEN
    RAISE EXCEPTION 'Sale branch is outside your authorized scope' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_sale_items) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_sale_items) = 0 THEN
    RAISE EXCEPTION 'Add at least one product';
  END IF;
  IF p_amount_paid IS NOT NULL AND p_amount_paid < 0 THEN
    RAISE EXCEPTION 'Initial payment cannot be negative';
  END IF;

  PERFORM set_config('primo.stock_event', 'Sale', true);
  PERFORM set_config('primo.stock_source', p_location, true);
  PERFORM set_config('primo.stock_reference', sale_id, true);

  -- Lock every product row before changing it. This serializes concurrent sales
  -- against the same stock and makes insufficient-stock checks authoritative.
  FOR item IN
    SELECT value
    FROM jsonb_array_elements(p_sale_items)
    ORDER BY value->>'productId'
  LOOP
    product_id := NULLIF(item->>'productId', '');
    quantity := NULLIF(item->>'qty', '')::integer;
    IF product_id IS NULL OR quantity IS NULL OR quantity <= 0 THEN
      RAISE EXCEPTION 'Sale contains an invalid product line';
    END IF;

    SELECT * INTO product_row
    FROM public.products
    WHERE public.products.id = product_id
    FOR UPDATE;

    IF product_row.id IS NULL
       OR product_row.location IS DISTINCT FROM p_location
       OR product_row.active IS FALSE THEN
      RAISE EXCEPTION 'Product is unavailable in the selected branch';
    END IF;
    IF product_row.stock < quantity THEN
      RAISE EXCEPTION 'Insufficient stock for %', product_row.name;
    END IF;

    unit_price := ROUND(COALESCE(
      NULLIF(item->>'price', '')::numeric,
      product_row.price * (1 - product_row.discount / 100)
    ), 2);
    IF unit_price IS NULL OR unit_price < 0 OR unit_price::text IN ('NaN', 'Infinity', '-Infinity') THEN
      RAISE EXCEPTION 'Sale contains an invalid product price';
    END IF;

    computed_total := computed_total + (unit_price * quantity);
    normalized_items := normalized_items || jsonb_build_array(
      jsonb_build_object(
        'productId', product_row.id,
        'name', product_row.name,
        'qty', quantity,
        'price', unit_price
      )
    );

    UPDATE public.products
    SET stock = stock - quantity
    WHERE public.products.id = product_row.id;

    INSERT INTO public.stock_movements(id, product, type, qty, location)
    VALUES('MOV-' || gen_random_uuid(), product_row.name, 'Sale', -quantity, product_row.location);
  END LOOP;

  computed_total := ROUND(computed_total, 2);
  paid_amount := ROUND(paid_amount, 2);
  IF computed_total <= 0 THEN
    RAISE EXCEPTION 'Sale total must be greater than zero';
  END IF;
  IF paid_amount > computed_total THEN
    RAISE EXCEPTION 'Initial payment cannot exceed the sale total';
  END IF;
  IF paid_amount > 0 AND NULLIF(trim(p_payment_method), '') IS NULL THEN
    RAISE EXCEPTION 'Choose a payment method for the initial payment';
  END IF;

  INSERT INTO public.sales(
    id, customer, items, total, paid, payment_status, fulfillment, location,
    staff, status, payment_date, payment_reference, delivery_address, notes
  )
  VALUES(
    sale_id, trim(p_customer), normalized_items, computed_total, paid_amount,
    'Unpaid', 'Not Collected', p_location, COALESCE(p_staff, ''), 'Recorded',
    p_payment_date, NULLIF(trim(p_payment_reference), ''),
    NULLIF(trim(p_delivery_address), ''), NULLIF(trim(p_notes), '')
  );

  IF paid_amount > 0 THEN
    INSERT INTO public.payments(id, sale_id, transfer_id, customer, amount, method)
    VALUES('PAY-' || gen_random_uuid(), sale_id, NULL, trim(p_customer), paid_amount, trim(p_payment_method));
  END IF;

  PERFORM set_config('primo.stock_event', '', true);
  PERFORM set_config('primo.stock_source', '', true);
  PERFORM set_config('primo.stock_reference', '', true);
  RETURN sale_id;
END;
$$;

REVOKE ALL ON FUNCTION public.primo_create_sale(text, jsonb, numeric, text, text, text, date, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.primo_create_sale(text, jsonb, numeric, text, text, text, date, text, text, text) TO authenticated;
