ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Recorded',
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_by uuid,
  ADD COLUMN IF NOT EXISTS cancellation_reason text;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS voided_at timestamptz,
  ADD COLUMN IF NOT EXISTS voided_by uuid,
  ADD COLUMN IF NOT EXISTS voided_reason text;

CREATE OR REPLACE FUNCTION public.primo_record_payment(
  sale_id text,
  transfer_id text,
  amount numeric,
  method text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.sales;
  t public.transfers;
  due numeric;
  paid_amount numeric := COALESCE(amount, 0);
BEGIN
  IF (sale_id IS NULL) = (transfer_id IS NULL) THEN
    RAISE EXCEPTION 'Choose exactly one sale or transfer account';
  END IF;
  IF paid_amount <= 0 OR NULLIF(method, '') IS NULL THEN
    RAISE EXCEPTION 'A positive amount and payment method are required';
  END IF;
  IF public.primo_role() = 'Admin' THEN
    RAISE EXCEPTION 'Financial access required' USING ERRCODE = '42501';
  END IF;

  IF sale_id IS NOT NULL THEN
    SELECT * INTO s FROM public.sales WHERE id = sale_id FOR UPDATE;
    IF s.id IS NULL OR s.status = 'Cancelled' OR NOT public.primo_location_allowed(s.location) THEN
      RAISE EXCEPTION 'Sale payment is outside your authorized scope' USING ERRCODE = '42501';
    END IF;
    due := s.total - s.paid;
    IF paid_amount > due THEN
      RAISE EXCEPTION 'Payment exceeds the sale balance';
    END IF;
    INSERT INTO public.payments(id, sale_id, transfer_id, customer, amount, method)
    VALUES ('PAY-' || gen_random_uuid(), s.id, NULL, s.customer, paid_amount, method);
    UPDATE public.sales
    SET paid = s.paid + paid_amount,
        payment_status = CASE
          WHEN s.paid + paid_amount >= s.total THEN 'Paid'
          WHEN s.paid + paid_amount > 0 THEN 'Partially Paid'
          ELSE 'Unpaid'
        END
    WHERE id = s.id;
  ELSE
    SELECT * INTO t FROM public.transfers WHERE id = transfer_id FOR UPDATE;
    IF t.id IS NULL OR NOT (public.primo_location_allowed(t."from") OR public.primo_location_allowed(t."to")) THEN
      RAISE EXCEPTION 'Transfer payment is outside your authorized scope' USING ERRCODE = '42501';
    END IF;
    due := COALESCE(t.estimated_value, t.transfer_value, 0) - COALESCE(t.paid, 0);
    IF due <= 0 THEN
      RAISE EXCEPTION 'This transfer has no outstanding balance';
    END IF;
    IF paid_amount > due THEN
      RAISE EXCEPTION 'Payment exceeds the transfer balance';
    END IF;
    INSERT INTO public.payments(id, sale_id, transfer_id, customer, amount, method)
    VALUES ('PAY-' || gen_random_uuid(), NULL, t.id, t."to", paid_amount, method);
    UPDATE public.transfers SET paid = COALESCE(t.paid, 0) + paid_amount WHERE id = t.id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.primo_cancel_sale(
  sale_id text,
  reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.sales;
  item jsonb;
  product_id text;
  quantity integer;
BEGIN
  IF public.primo_role() = 'Admin' THEN
    RAISE EXCEPTION 'Financial access required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO s FROM public.sales WHERE id = sale_id FOR UPDATE;
  IF s.id IS NULL OR NOT public.primo_location_allowed(s.location) THEN
    RAISE EXCEPTION 'Sale is outside your authorized scope' USING ERRCODE = '42501';
  END IF;
  IF s.status = 'Cancelled' THEN
    RAISE EXCEPTION 'Sale is already cancelled';
  END IF;

  PERFORM set_config('primo.stock_event', 'Sale cancelled', true);
  PERFORM set_config('primo.stock_reference', s.id, true);
  FOR item IN SELECT value FROM jsonb_array_elements(COALESCE(s.items, '[]'::jsonb)) LOOP
    product_id := NULLIF(item->>'productId', '');
    quantity := NULLIF(item->>'qty', '')::integer;
    IF product_id IS NULL OR quantity IS NULL OR quantity <= 0 THEN
      RAISE EXCEPTION 'Sale contains an invalid product line';
    END IF;
    UPDATE public.products
    SET stock = stock + quantity
    WHERE id = product_id AND location = s.location;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Cannot restore stock for sale product %', product_id;
    END IF;
  END LOOP;

  UPDATE public.payments
  SET voided_at = now(),
      voided_by = auth.uid(),
      voided_reason = COALESCE(NULLIF(reason, ''), 'Sale cancelled')
  WHERE payments.sale_id = s.id
    AND payments.voided_at IS NULL;

  UPDATE public.sales
  SET status = 'Cancelled',
      paid = 0,
      payment_status = 'Cancelled',
      cancelled_at = now(),
      cancelled_by = auth.uid(),
      cancellation_reason = NULLIF(reason, '')
  WHERE id = s.id;

  PERFORM set_config('primo.stock_event', '', true);
  PERFORM set_config('primo.stock_reference', '', true);
END;
$$;

REVOKE ALL ON FUNCTION public.primo_cancel_sale(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.primo_cancel_sale(text, text) TO authenticated;
