CREATE TYPE public.primo_role AS ENUM ('Super Admin','Admin','Manager');
CREATE TABLE public.user_roles (user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, role public.primo_role NOT NULL, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.user_roles TO authenticated; GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.primo_role() RETURNS public.primo_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT role FROM public.user_roles WHERE user_id=auth.uid() AND active $$;
REVOKE ALL ON FUNCTION public.primo_role() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.primo_role() TO authenticated;
CREATE POLICY role_read ON public.user_roles FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.primo_role()='Super Admin');
CREATE TABLE public.user_branch_assignments (user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, branch_id text NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE, can_send boolean NOT NULL DEFAULT true, can_receive boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,branch_id));
GRANT SELECT ON public.user_branch_assignments TO authenticated; GRANT ALL ON public.user_branch_assignments TO service_role;
ALTER TABLE public.user_branch_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY assignment_read ON public.user_branch_assignments FOR SELECT TO authenticated USING(user_id=auth.uid() OR public.primo_role()='Super Admin');
CREATE FUNCTION public.primo_touch() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
CREATE TRIGGER role_updated BEFORE UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.primo_touch();
CREATE TRIGGER assignment_updated BEFORE UPDATE ON public.user_branch_assignments FOR EACH ROW EXECUTE FUNCTION public.primo_touch();
CREATE FUNCTION public.primo_location_allowed(loc text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT COALESCE(public.primo_role() IN ('Super Admin','Admin') OR (public.primo_role()='Manager' AND EXISTS(SELECT 1 FROM public.user_branch_assignments a JOIN public.branches b ON b.id=a.branch_id WHERE a.user_id=auth.uid() AND b.name=loc)),false) $$;
REVOKE ALL ON FUNCTION public.primo_location_allowed(text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.primo_location_allowed(text) TO authenticated;
INSERT INTO public.user_roles(user_id,role) SELECT id,'Super Admin' FROM auth.users WHERE lower(email)='hey@primo.com';
DO $$ DECLARE t text; p record; BEGIN FOREACH t IN ARRAY ARRAY['products','sales','transfers','branches','customers','payments','stock_movements','members'] LOOP FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t LOOP EXECUTE format('DROP POLICY %I ON public.%I',p.policyname,t); END LOOP; EXECUTE format('REVOKE ALL ON public.%I FROM anon,authenticated',t); END LOOP; END $$;
GRANT SELECT(id),INSERT,UPDATE,DELETE ON public.products,public.sales,public.transfers,public.branches TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.customers,public.payments,public.stock_movements,public.members TO authenticated;
CREATE POLICY product_read ON public.products FOR SELECT TO authenticated USING(public.primo_location_allowed(location));
CREATE POLICY product_add ON public.products FOR INSERT TO authenticated WITH CHECK(public.primo_location_allowed(location));
CREATE POLICY product_edit ON public.products FOR UPDATE TO authenticated USING(public.primo_location_allowed(location)) WITH CHECK(public.primo_location_allowed(location));
CREATE POLICY product_remove ON public.products FOR DELETE TO authenticated USING(public.primo_location_allowed(location));
CREATE POLICY sales_read ON public.sales FOR SELECT TO authenticated USING(public.primo_location_allowed(location));
CREATE POLICY sales_add ON public.sales FOR INSERT TO authenticated WITH CHECK(public.primo_role()='Super Admin' OR (public.primo_role()='Manager' AND public.primo_location_allowed(location)));
CREATE POLICY sales_edit ON public.sales FOR UPDATE TO authenticated USING(public.primo_role()='Super Admin' OR (public.primo_role()='Manager' AND public.primo_location_allowed(location))) WITH CHECK(public.primo_role()='Super Admin' OR (public.primo_role()='Manager' AND public.primo_location_allowed(location)));
CREATE POLICY sales_remove ON public.sales FOR DELETE TO authenticated USING(public.primo_role()='Super Admin' OR (public.primo_role()='Manager' AND public.primo_location_allowed(location)));
CREATE POLICY branch_read ON public.branches FOR SELECT TO authenticated USING(public.primo_role() IS NOT NULL);
CREATE POLICY branch_add ON public.branches FOR INSERT TO authenticated WITH CHECK(public.primo_role()='Super Admin');
CREATE POLICY branch_edit ON public.branches FOR UPDATE TO authenticated USING(public.primo_role()='Super Admin') WITH CHECK(public.primo_role()='Super Admin');
CREATE POLICY branch_remove ON public.branches FOR DELETE TO authenticated USING(public.primo_role()='Super Admin');
CREATE POLICY customer_access ON public.customers FOR ALL TO authenticated USING(public.primo_role()='Super Admin' OR (public.primo_role()='Manager' AND public.primo_location_allowed(location))) WITH CHECK(public.primo_role()='Super Admin' OR (public.primo_role()='Manager' AND public.primo_location_allowed(location)));
CREATE POLICY movement_access ON public.stock_movements FOR ALL TO authenticated USING(public.primo_location_allowed(location)) WITH CHECK(public.primo_location_allowed(location));
CREATE POLICY payment_access ON public.payments FOR ALL TO authenticated USING(public.primo_role()='Super Admin' OR (public.primo_role()='Manager' AND EXISTS(SELECT 1 FROM public.sales s WHERE s.id=sale_id AND public.primo_location_allowed(s.location)))) WITH CHECK(public.primo_role()='Super Admin' OR (public.primo_role()='Manager' AND EXISTS(SELECT 1 FROM public.sales s WHERE s.id=sale_id AND public.primo_location_allowed(s.location))));
CREATE POLICY member_access ON public.members FOR ALL TO authenticated USING(public.primo_role()='Super Admin') WITH CHECK(public.primo_role()='Super Admin');
CREATE POLICY transfer_read ON public.transfers FOR SELECT TO authenticated USING(public.primo_location_allowed("from") OR public.primo_location_allowed("to"));
CREATE POLICY transfer_add ON public.transfers FOR INSERT TO authenticated WITH CHECK(public.primo_role() IN ('Super Admin','Admin'));
CREATE POLICY transfer_edit ON public.transfers FOR UPDATE TO authenticated USING(public.primo_role() IN ('Super Admin','Admin')) WITH CHECK(public.primo_role() IN ('Super Admin','Admin'));
CREATE POLICY transfer_remove ON public.transfers FOR DELETE TO authenticated USING(public.primo_role() IN ('Super Admin','Admin'));
CREATE FUNCTION public.primo_workspace() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE r public.primo_role:=public.primo_role(); result jsonb; BEGIN IF r IS NULL THEN RAISE EXCEPTION 'No active role assigned' USING ERRCODE='42501'; END IF;
SELECT jsonb_build_object('role',r,'assignments',COALESCE((SELECT jsonb_agg(jsonb_build_object('branchId',a.branch_id,'location',b.name,'canSend',a.can_send,'canReceive',a.can_receive)) FROM public.user_branch_assignments a JOIN public.branches b ON b.id=a.branch_id WHERE a.user_id=auth.uid()),'[]'::jsonb),
'products',COALESCE((SELECT jsonb_agg(CASE WHEN r='Admin' THEN to_jsonb(p)-'buy' ELSE to_jsonb(p) END) FROM public.products p WHERE public.primo_location_allowed(p.location)),'[]'::jsonb),
'sales',COALESCE((SELECT jsonb_agg(CASE WHEN r='Admin' THEN to_jsonb(s)-ARRAY['paid','payment_date','payment_reference','delivery_address','notes'] ELSE to_jsonb(s) END) FROM public.sales s WHERE public.primo_location_allowed(s.location)),'[]'::jsonb),
'branches',COALESCE((SELECT jsonb_agg(CASE WHEN r='Super Admin' OR (r='Manager' AND public.primo_location_allowed(b.name)) THEN to_jsonb(b) ELSE jsonb_build_object('id',b.id,'name',b.name,'active',b.active,'created_at',b.created_at) END) FROM public.branches b),'[]'::jsonb),
'customers',COALESCE((SELECT jsonb_agg(to_jsonb(c)) FROM public.customers c WHERE r='Super Admin' OR (r='Manager' AND public.primo_location_allowed(c.location))),'[]'::jsonb),
'payments',COALESCE((SELECT jsonb_agg(to_jsonb(p)) FROM public.payments p JOIN public.sales s ON s.id=p.sale_id WHERE r='Super Admin' OR (r='Manager' AND public.primo_location_allowed(s.location))),'[]'::jsonb),
'members',COALESCE((SELECT jsonb_agg(to_jsonb(m)) FROM public.members m WHERE r='Super Admin'),'[]'::jsonb),
'stock_movements',COALESCE((SELECT jsonb_agg(to_jsonb(m)) FROM public.stock_movements m WHERE public.primo_location_allowed(m.location)),'[]'::jsonb),
 'transfers',COALESCE((SELECT jsonb_agg(CASE WHEN r='Admin' THEN to_jsonb(t)-ARRAY['transfer_value','estimated_value','paid','payment_method','expected_clearance_date'] ELSE to_jsonb(t) END) FROM public.transfers t WHERE public.primo_location_allowed(t."from") OR public.primo_location_allowed(t."to")),'[]'::jsonb)) INTO result; RETURN result; END $$;
REVOKE ALL ON FUNCTION public.primo_workspace() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.primo_workspace() TO authenticated;
CREATE FUNCTION public.primo_set_access(target uuid,new_role public.primo_role,is_active boolean,assignments jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF public.primo_role() IS DISTINCT FROM 'Super Admin' THEN RAISE EXCEPTION 'Super Admin access required' USING ERRCODE='42501'; END IF; IF target=auth.uid() AND (new_role<>'Super Admin' OR NOT is_active) THEN RAISE EXCEPTION 'You cannot remove your own Super Admin access'; END IF; IF new_role='Manager' AND jsonb_array_length(assignments)=0 THEN RAISE EXCEPTION 'Assign at least one branch'; END IF;
INSERT INTO public.user_roles(user_id,role,active) VALUES(target,new_role,is_active) ON CONFLICT(user_id) DO UPDATE SET role=EXCLUDED.role,active=EXCLUDED.active;
DELETE FROM public.user_branch_assignments WHERE user_id=target;
INSERT INTO public.user_branch_assignments(user_id,branch_id,can_send,can_receive) SELECT target,x->>'branchId',COALESCE((x->>'canSend')::boolean,true),COALESCE((x->>'canReceive')::boolean,true) FROM jsonb_array_elements(assignments) x;
END $$;
REVOKE ALL ON FUNCTION public.primo_set_access(uuid,public.primo_role,boolean,jsonb) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.primo_set_access(uuid,public.primo_role,boolean,jsonb) TO authenticated;