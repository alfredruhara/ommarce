ALTER TABLE public.transfers
  ADD COLUMN IF NOT EXISTS transfer_value numeric,
  ADD COLUMN IF NOT EXISTS estimated_value numeric,
  ADD COLUMN IF NOT EXISTS paid numeric,
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS expected_clearance_date date;
