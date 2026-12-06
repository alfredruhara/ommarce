-- Keep the existing payment rows, while allowing the same ledger to settle transfers.
ALTER TABLE public.payments
  ALTER COLUMN sale_id DROP NOT NULL;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS transfer_id text;

CREATE INDEX IF NOT EXISTS payments_sale_id_idx ON public.payments (sale_id);
CREATE INDEX IF NOT EXISTS payments_transfer_id_idx ON public.payments (transfer_id);

DROP POLICY IF EXISTS payment_access ON public.payments;
CREATE POLICY payment_access ON public.payments
  FOR ALL TO authenticated
  USING (
    public.primo_role() = 'Super Admin'
    OR (
      public.primo_role() = 'Manager'
      AND (
        EXISTS (
          SELECT 1 FROM public.sales s
          WHERE s.id = payments.sale_id
            AND public.primo_location_allowed(s.location)
        )
        OR EXISTS (
          SELECT 1 FROM public.transfers t
          WHERE t.id = payments.transfer_id
            AND (public.primo_location_allowed(t."from") OR public.primo_location_allowed(t."to"))
        )
      )
    )
  )
  WITH CHECK (
    public.primo_role() = 'Super Admin'
    OR (
      public.primo_role() = 'Manager'
      AND (
        EXISTS (
          SELECT 1 FROM public.sales s
          WHERE s.id = payments.sale_id
            AND public.primo_location_allowed(s.location)
        )
        OR EXISTS (
          SELECT 1 FROM public.transfers t
          WHERE t.id = payments.transfer_id
            AND (public.primo_location_allowed(t."from") OR public.primo_location_allowed(t."to"))
        )
      )
    )
  );

CREATE OR REPLACE FUNCTION primo_private.primo_workspace_base()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r public.primo_role := public.primo_role();
  result jsonb;
BEGIN
  IF r IS NULL THEN
    RAISE EXCEPTION 'No active role assigned' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'role', r,
    'assignments', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'branchId', a.branch_id,
        'location', b.name,
        'canSend', a.can_send,
        'canReceive', a.can_receive
      ))
      FROM public.user_branch_assignments a
      JOIN public.branches b ON b.id = a.branch_id
      WHERE a.user_id = auth.uid()
    ), '[]'::jsonb),
    'products', COALESCE((
      SELECT jsonb_agg(CASE WHEN r = 'Admin' THEN to_jsonb(p) - 'buy' ELSE to_jsonb(p) END)
      FROM public.products p
      WHERE public.primo_location_allowed(p.location)
    ), '[]'::jsonb),
    'sales', COALESCE((
      SELECT jsonb_agg(CASE WHEN r = 'Admin' THEN to_jsonb(s) - ARRAY['paid', 'payment_date', 'payment_reference', 'delivery_address', 'notes'] ELSE to_jsonb(s) END)
      FROM public.sales s
      WHERE public.primo_location_allowed(s.location)
    ), '[]'::jsonb),
    'branches', COALESCE((
      SELECT jsonb_agg(
        CASE
          WHEN r = 'Super Admin' OR (r = 'Manager' AND public.primo_location_allowed(b.name)) THEN to_jsonb(b)
          ELSE jsonb_build_object('id', b.id, 'name', b.name, 'active', b.active, 'created_at', b.created_at)
        END
      )
      FROM public.branches b
    ), '[]'::jsonb),
    'customers', COALESCE((
      SELECT jsonb_agg(to_jsonb(c))
      FROM public.customers c
      WHERE r = 'Super Admin' OR (r = 'Manager' AND public.primo_location_allowed(c.location))
    ), '[]'::jsonb),
    'payments', COALESCE((
      SELECT jsonb_agg(to_jsonb(p) ORDER BY p.created_at, p.id)
      FROM public.payments p
      LEFT JOIN public.sales s ON s.id = p.sale_id
      LEFT JOIN public.transfers t ON t.id = p.transfer_id
      WHERE r = 'Super Admin'
         OR (r = 'Manager' AND (
           (s.id IS NOT NULL AND public.primo_location_allowed(s.location))
           OR (t.id IS NOT NULL AND (public.primo_location_allowed(t."from") OR public.primo_location_allowed(t."to")))
         ))
    ), '[]'::jsonb),
    'members', COALESCE((
      SELECT jsonb_agg(to_jsonb(m))
      FROM public.members m
      WHERE r = 'Super Admin'
    ), '[]'::jsonb),
    'stock_movements', COALESCE((
      SELECT jsonb_agg(to_jsonb(m))
      FROM public.stock_movements m
      WHERE public.primo_location_allowed(m.location)
    ), '[]'::jsonb),
    'transfers', COALESCE((
      SELECT jsonb_agg(
        CASE WHEN r = 'Admin'
          THEN to_jsonb(t) - ARRAY['transfer_value', 'estimated_value', 'paid', 'payment_method', 'expected_clearance_date']
          ELSE to_jsonb(t)
        END
      )
      FROM public.transfers t
      WHERE public.primo_location_allowed(t."from") OR public.primo_location_allowed(t."to")
    ), '[]'::jsonb)
  ) INTO result;

  RETURN result;
END;
$$;

DROP FUNCTION IF EXISTS public.primo_create_transfer(text, integer, text, text);
CREATE FUNCTION public.primo_create_transfer(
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
    id, product, product_id, qty, "from", "to", stock_reserved,
    transfer_value, estimated_value, paid, payment_method, expected_clearance_date
  ) VALUES (
    transfer_id, p.name, p.id, quantity, source_branch, destination, true,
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
    IF s.id IS NULL OR NOT public.primo_location_allowed(s.location) THEN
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

REVOKE ALL ON FUNCTION public.primo_record_payment(text, text, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.primo_record_payment(text, text, numeric, text) TO authenticated;
