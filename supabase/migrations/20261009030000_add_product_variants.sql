ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS variants jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.products
SET variants = '[{"id":"P01-V1","name":"10kg sack","code":"PRM-RIC-010","attributes":"10kg · Standard grain","stock":104,"buy":32000,"price":46000,"discount":0,"threshold":18},{"id":"P01-V2","name":"25kg sack","code":"PRM-RIC-025","attributes":"25kg · Standard grain","stock":180,"buy":78000,"price":105000,"discount":0,"threshold":22}]'::jsonb
WHERE code = 'PRM-RIC-025' AND variants = '[]'::jsonb;

UPDATE public.products
SET variants = '[{"id":"P02-V1","name":"1L bottle","code":"PRM-OIL-001","attributes":"1L · Clear bottle","stock":40,"buy":5500,"price":8000,"discount":0,"threshold":12},{"id":"P02-V2","name":"5L jerrycan","code":"PRM-OIL-005","attributes":"5L · Family size","stock":52,"buy":24000,"price":35000,"discount":0,"threshold":18}]'::jsonb
WHERE code = 'PRM-OIL-005' AND variants = '[]'::jsonb;

UPDATE public.products
SET variants = '[{"id":"P03-V1","name":"5kg bag","code":"PRM-FLR-005","attributes":"5kg · All-purpose","stock":7,"buy":17000,"price":26000,"discount":0,"threshold":10},{"id":"P03-V2","name":"10kg bag","code":"PRM-FLR-010","attributes":"10kg · All-purpose","stock":11,"buy":32000,"price":48000,"discount":5,"threshold":15}]'::jsonb
WHERE code = 'PRM-FLR-010' AND variants = '[]'::jsonb;

UPDATE public.products
SET variants = '[{"id":"P04-V1","name":"1kg pack","code":"PRM-DET-001","attributes":"1kg · Fresh linen","stock":64,"buy":5600,"price":9000,"discount":0,"threshold":14},{"id":"P04-V2","name":"3kg pack","code":"PRM-DET-003","attributes":"3kg · Fresh linen","stock":72,"buy":15000,"price":24000,"discount":0,"threshold":16}]'::jsonb
WHERE code = 'PRM-DET-003' AND variants = '[]'::jsonb;

UPDATE public.products
SET variants = '[{"id":"P06-V1","name":"100g jar","code":"PRM-COF-100","attributes":"100g · Arabica blend","stock":30,"buy":2800,"price":5000,"discount":0,"threshold":8},{"id":"P06-V2","name":"500g jar","code":"PRM-COF-500","attributes":"500g · Arabica blend","stock":43,"buy":12000,"price":19000,"discount":10,"threshold":12}]'::jsonb
WHERE code = 'PRM-COF-500' AND variants = '[]'::jsonb;
