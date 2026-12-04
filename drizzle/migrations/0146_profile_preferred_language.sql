ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_language text;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_preferred_language_format CHECK (preferred_language IS NULL OR preferred_language ~ '^[a-z]{2,3}(-[A-Za-z]{2,4})?$');
COMMENT ON COLUMN public.profiles.preferred_language IS 'Site language the account owner picked; applied on sign-in on any device.';