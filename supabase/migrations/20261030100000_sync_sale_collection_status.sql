-- Keep payment and collection labels consistent with the amount actually paid.
CREATE OR REPLACE FUNCTION public.primo_sync_sale_settlement()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'Cancelled' THEN
    RETURN NEW;
  END IF;

  NEW.paid := GREATEST(0, COALESCE(NEW.paid, 0));
  IF NEW.total > 0 AND NEW.paid >= NEW.total THEN
    NEW.paid := NEW.total;
    NEW.payment_status := 'Paid';
    NEW.fulfillment := 'Collected';
  ELSIF NEW.paid > 0 THEN
    NEW.payment_status := 'Partially Paid';
    NEW.fulfillment := 'Partially Collected';
  ELSE
    NEW.payment_status := 'Unpaid';
    NEW.fulfillment := 'Not Collected';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_sale_settlement_fields ON public.sales;
CREATE TRIGGER sync_sale_settlement_fields
BEFORE INSERT OR UPDATE OF total, paid, payment_status, fulfillment, status
ON public.sales
FOR EACH ROW
EXECUTE FUNCTION public.primo_sync_sale_settlement();

UPDATE public.sales
SET paid = GREATEST(0, COALESCE(paid, 0))
WHERE status IS DISTINCT FROM 'Cancelled';
