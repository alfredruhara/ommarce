-- Payments belong to customer accounts. They may be allocated to a sale or
-- transfer, or remain unallocated as a customer credit when no balance exists.
CREATE INDEX IF NOT EXISTS payments_customer_idx ON public.payments (customer);

DROP FUNCTION IF EXISTS public.primo_record_payment(text, text, numeric, text);
DROP FUNCTION IF EXISTS public.primo_record_payment(text, text, text, numeric, text);

CREATE OR REPLACE FUNCTION public.primo_record_payment(
  sale_id text,
  transfer_id text,
  account_customer text,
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
  customer_name text := NULLIF(account_customer, '');
  due numeric;
  paid_amount numeric := COALESCE(amount, 0);
BEGIN
  IF sale_id IS NOT NULL AND transfer_id IS NOT NULL THEN
    RAISE EXCEPTION 'Choose at most one sale or transfer account';
  END IF;
  IF sale_id IS NULL AND transfer_id IS NULL AND customer_name IS NULL THEN
    RAISE EXCEPTION 'Choose a customer account';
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
    customer_name := s.customer;
    due := s.total - s.paid;
    IF paid_amount > due THEN
      RAISE EXCEPTION 'Payment exceeds the sale balance';
    END IF;
    INSERT INTO public.payments(id, sale_id, transfer_id, customer, amount, method)
    VALUES ('PAY-' || gen_random_uuid(), s.id, NULL, customer_name, paid_amount, method);
    UPDATE public.sales
    SET paid = s.paid + paid_amount,
        payment_status = CASE
          WHEN s.paid + paid_amount >= s.total THEN 'Paid'
          WHEN s.paid + paid_amount > 0 THEN 'Partially Paid'
          ELSE 'Unpaid'
        END
    WHERE id = s.id;
  ELSIF transfer_id IS NOT NULL THEN
    SELECT * INTO t FROM public.transfers WHERE id = transfer_id FOR UPDATE;
    IF t.id IS NULL OR NOT (public.primo_location_allowed(t."from") OR public.primo_location_allowed(t."to")) THEN
      RAISE EXCEPTION 'Transfer payment is outside your authorized scope' USING ERRCODE = '42501';
    END IF;
    customer_name := t."to";
    due := COALESCE(t.estimated_value, t.transfer_value, 0) - COALESCE(t.paid, 0);
    IF due <= 0 THEN
      RAISE EXCEPTION 'This transfer has no outstanding balance';
    END IF;
    IF paid_amount > due THEN
      RAISE EXCEPTION 'Payment exceeds the transfer balance';
    END IF;
    INSERT INTO public.payments(id, sale_id, transfer_id, customer, amount, method)
    VALUES ('PAY-' || gen_random_uuid(), NULL, t.id, customer_name, paid_amount, method);
    UPDATE public.transfers SET paid = COALESCE(t.paid, 0) + paid_amount WHERE id = t.id;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM public.customers c WHERE c.name = customer_name) THEN
      RAISE EXCEPTION 'Customer account not found';
    END IF;
    IF public.primo_role() = 'Manager'
      AND NOT EXISTS (
        SELECT 1
        FROM public.sales authorized_sale
        WHERE authorized_sale.customer = customer_name
          AND authorized_sale.status <> 'Cancelled'
          AND public.primo_location_allowed(authorized_sale.location)
      ) THEN
      RAISE EXCEPTION 'Customer account is outside your authorized branch' USING ERRCODE = '42501';
    END IF;
    INSERT INTO public.payments(id, sale_id, transfer_id, customer, amount, method)
    VALUES ('PAY-' || gen_random_uuid(), NULL, NULL, customer_name, paid_amount, method);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.primo_record_payment(text, text, text, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.primo_record_payment(text, text, text, numeric, text) TO authenticated;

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
        OR (
          payments.sale_id IS NULL
          AND payments.transfer_id IS NULL
          AND EXISTS (
            SELECT 1 FROM public.sales s
            WHERE s.customer = payments.customer
              AND s.status <> 'Cancelled'
              AND public.primo_location_allowed(s.location)
          )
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
        OR (
          payments.sale_id IS NULL
          AND payments.transfer_id IS NULL
          AND EXISTS (
            SELECT 1 FROM public.sales s
            WHERE s.customer = payments.customer
              AND s.status <> 'Cancelled'
              AND public.primo_location_allowed(s.location)
          )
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
      WHERE r = 'Super Admin' OR (r = 'Manager' AND EXISTS (
        SELECT 1 FROM public.sales s
        WHERE s.customer = c.name AND public.primo_location_allowed(s.location)
      ))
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
           OR (p.sale_id IS NULL AND p.transfer_id IS NULL AND EXISTS (
             SELECT 1 FROM public.sales account_sale
             WHERE account_sale.customer = p.customer
               AND account_sale.status <> 'Cancelled'
               AND public.primo_location_allowed(account_sale.location)
           ))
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
