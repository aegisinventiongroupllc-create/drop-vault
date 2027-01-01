-- Owner rule (Jan 1, 2027): entry is free; adult content and posting open only to verified adults.
-- The function keeps its name because policies and functions already depend on it as the single entry check.
CREATE OR REPLACE FUNCTION public.has_active_entry_pass(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.entry_passes
    WHERE user_id = _user_id AND status = 'active' AND expires_at > now())
    OR public.customer_identity_approved(_user_id)
$function$;

DROP POLICY IF EXISTS "Only verified members heart" ON public.creator_hearts;
CREATE POLICY "Only verified members heart" ON public.creator_hearts
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.can_view_feed(auth.uid()));

DROP POLICY IF EXISTS "Only verified members comment" ON public.creator_comments;
CREATE POLICY "Only verified members comment" ON public.creator_comments
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.can_view_feed(auth.uid()));

DROP POLICY IF EXISTS "Only verified members request" ON public.custom_requests;
CREATE POLICY "Only verified members request" ON public.custom_requests
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.can_view_feed(auth.uid()));