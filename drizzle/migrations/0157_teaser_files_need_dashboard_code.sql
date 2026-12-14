DROP POLICY "Admins list all teasers" ON storage.objects;
DROP POLICY "Pass holders creators and admins read teaser files" ON storage.objects;
CREATE POLICY "Pass holders and creators read teaser files" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'teasers' AND (
    public.has_active_entry_pass((select auth.uid()))
    OR public.has_role((select auth.uid()), 'creator'::public.app_role)
  )
);