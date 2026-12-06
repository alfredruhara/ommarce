-- Sales must reference a customer owned by the branch where the sale is recorded.
-- Customer ownership is branch-based, so this keeps newly created walk-in
-- customers and their sale association in the same authorized branch.
CREATE OR REPLACE FUNCTION public.primo_validate_sale_customer_branch()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.customers c
    JOIN public.branches b ON b.name = c.location AND b.active
    WHERE c.name = trim(NEW.customer)
      AND c.location = NEW.location
  ) THEN
    RAISE EXCEPTION 'Customer is not available in the selected branch'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_sale_customer_branch ON public.sales;
CREATE TRIGGER validate_sale_customer_branch
BEFORE INSERT OR UPDATE OF customer, location ON public.sales
FOR EACH ROW
EXECUTE FUNCTION public.primo_validate_sale_customer_branch();

REVOKE ALL ON FUNCTION public.primo_validate_sale_customer_branch() FROM PUBLIC, anon;
