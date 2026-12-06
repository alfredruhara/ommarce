CREATE TABLE public.products (id text PRIMARY KEY, name text NOT NULL, code text NOT NULL, category text NOT NULL DEFAULT 'Other', stock integer NOT NULL DEFAULT 0, buy numeric NOT NULL DEFAULT 0, price numeric NOT NULL DEFAULT 0, discount numeric NOT NULL DEFAULT 0, location text NOT NULL, threshold integer NOT NULL DEFAULT 5, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.customers (id text PRIMARY KEY, name text NOT NULL, phone text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '', location text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.sales (id text PRIMARY KEY, customer text NOT NULL, items jsonb NOT NULL DEFAULT '[]', total numeric NOT NULL DEFAULT 0, paid numeric NOT NULL DEFAULT 0, payment_status text NOT NULL DEFAULT 'Unpaid', fulfillment text NOT NULL DEFAULT 'Not Collected', location text NOT NULL, staff text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.payments (id text PRIMARY KEY, sale_id text NOT NULL, customer text NOT NULL, amount numeric NOT NULL, method text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.transfers (id text PRIMARY KEY, product text NOT NULL, qty integer NOT NULL, "from" text NOT NULL, "to" text NOT NULL, status text NOT NULL DEFAULT 'Pending', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.members (id text PRIMARY KEY, name text NOT NULL, email text NOT NULL, role text NOT NULL, location text NOT NULL, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.stock_movements (id text PRIMARY KEY, product text NOT NULL, type text NOT NULL, qty integer NOT NULL, location text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());

DO $$ DECLARE t text; BEGIN
FOREACH t IN ARRAY ARRAY['products','customers','sales','payments','transfers','members','stock_movements'] LOOP
  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated', t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('CREATE POLICY "Open access for now" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true)', t);
END LOOP; END $$;

INSERT INTO public.products (id,name,code,category,stock,buy,price,discount,location,threshold) VALUES
('P01','Premium Rice 25kg','PRM-RIC-025','Food & Grocery',284,78000,105000,0,'Main Branch',40),
('P02','Sunflower Oil 5L','PRM-OIL-005','Food & Grocery',92,24000,35000,0,'Main Branch',30),
('P03','All-Purpose Flour 10kg','PRM-FLR-010','Food & Grocery',18,32000,48000,5,'Main Branch',25),
('P04','Laundry Detergent 3kg','PRM-DET-003','Household',136,15000,24000,0,'East Market Store',30),
('P05','Bottled Water 24-pack','PRM-WTR-024','Beverages',8,9000,16000,0,'Main Branch',20),
('P06','Instant Coffee 500g','PRM-COF-500','Beverages',73,12000,19000,10,'North Point',20),
('P07','Cane Sugar 10kg','PRM-SUG-010','Food & Grocery',0,21000,32000,0,'Main Branch',25),
('P08','Dish Soap 1L','PRM-DSH-001','Household',212,4000,8000,0,'East Market Store',35);
INSERT INTO public.customers (id,name,phone,email,location) VALUES
('C01','Amara Johnson','+233 24 555 0184','amara.j@example.com','Accra'),
('C02','Kofi Mensah','+233 20 555 0241','kofi.m@example.com','Kumasi'),
('C03','Nana Adjei','+233 26 555 0136','nana.a@example.com','Accra'),
('C04','Esi Boateng','+233 54 555 0322','esi.b@example.com','Tema'),
('C05','Kwame Owusu','+233 27 555 0458','kwame.o@example.com','Accra');
INSERT INTO public.sales (id,customer,items,total,paid,payment_status,fulfillment,location,staff,created_at) VALUES
('SAL-1048','Amara Johnson','[{"productId":"P01","name":"Premium Rice 25kg","qty":3,"price":105000}]',315000,315000,'Paid','Collected','Main Branch','Sarah Mensah',now()-interval '1 hour'),
('SAL-1047','Kofi Mensah','[{"productId":"P02","name":"Sunflower Oil 5L","qty":8,"price":35000}]',280000,100000,'Partially Paid','Collected','Main Branch','Daniel Osei',now()-interval '2 hours'),
('SAL-1046','Nana Adjei','[{"productId":"P04","name":"Laundry Detergent 3kg","qty":10,"price":24000}]',240000,240000,'Paid','Not Collected','East Market Store','Sarah Mensah',now()-interval '1 day'),
('SAL-1045','Esi Boateng','[{"productId":"P03","name":"All-Purpose Flour 10kg","qty":5,"price":48000}]',240000,0,'Unpaid','Partially Collected','Main Branch','Daniel Osei',now()-interval '1 day 2 hours'),
('SAL-1044','Kwame Owusu','[{"productId":"P06","name":"Instant Coffee 500g","qty":6,"price":19000}]',114000,60000,'Partially Paid','Not Collected','North Point','Sarah Mensah',now()-interval '11 days');
INSERT INTO public.payments (id,sale_id,customer,amount,method,created_at) VALUES
('PAY-0821','SAL-1048','Amara Johnson',315000,'Mobile Money',now()-interval '59 minutes'),
('PAY-0820','SAL-1047','Kofi Mensah',100000,'Cash',now()-interval '118 minutes'),
('PAY-0819','SAL-1046','Nana Adjei',240000,'Bank Transfer',now()-interval '1 day'),
('PAY-0818','SAL-1044','Kwame Owusu',60000,'Mobile Money',now()-interval '11 days');
INSERT INTO public.transfers (id,product,qty,"from","to",status,created_at) VALUES
('TRF-203','Premium Rice 25kg',35,'Main Branch','East Market Store','In Transit',now()-interval '3 hours'),
('TRF-202','Dish Soap 1L',50,'Main Branch','North Point','Pending',now()-interval '1 day'),
('TRF-201','Sunflower Oil 5L',24,'Main Branch','East Market Store','Received',now()-interval '12 days');
INSERT INTO public.members (id,name,email,role,location,active) VALUES
('U01','Alfred Owusu','alfred@primo.example','Owner / Super Admin','All locations',true),
('U02','Sarah Mensah','sarah@primo.example','Manager','Main Branch',true),
('U03','Daniel Osei','daniel@primo.example','Cashier / Salesperson','Main Branch',true),
('U04','Abena Asare','abena@primo.example','Branch Manager','East Market Store',true),
('U05','Joseph Agyeman','joseph@primo.example','Viewer / Auditor','All locations',false);
INSERT INTO public.stock_movements (id,product,type,qty,location,created_at) VALUES
('MOV-511','Premium Rice 25kg','Sale',-3,'Main Branch',now()-interval '1 hour'),
('MOV-510','Sunflower Oil 5L','Sale',-8,'Main Branch',now()-interval '2 hours'),
('MOV-509','Premium Rice 25kg','Transfer',-35,'Main Branch',now()-interval '3 hours'),
('MOV-508','Bottled Water 24-pack','Received',20,'Main Branch',now()-interval '1 day');
