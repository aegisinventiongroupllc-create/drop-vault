CREATE OR REPLACE FUNCTION public.shooting_star_photo(_handle text)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT c.storage_path
  FROM public.shooting_star_creators s
  JOIN public.profiles p ON p.user_id = s.creator_id
  JOIN public.creator_profile_photos c ON c.creator_id = s.creator_id AND c.is_active
  WHERE p.display_name = _handle
    AND _handle ~ '^[A-Za-z0-9_][A-Za-z0-9_.]{2,23}$'
    AND public.creator_is_star_eligible(s.creator_id)
    AND public.content_is_cleared('creator-profile-photos', c.storage_path)
  ORDER BY s.creator_id
  LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.shooting_star_photo(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shooting_star_photo(text) TO service_role;