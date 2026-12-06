-- Customer branch ownership checks need to read the branch name and active
-- state. A previous hardening migration granted authenticated clients only
-- SELECT(id), which made customer listing/creation fail with a branches RLS
-- permission error even for Admin users.
GRANT SELECT ON public.branches TO authenticated;
