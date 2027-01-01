import { supabase } from "@/integrations/supabase/client";
import { HANDLE_PATTERN } from "@/lib/handleIdeas";
import { isBlockedCountry } from "@/lib/restrictedCountries";
import { selectedPrivateMediaUrl } from "@/lib/selectedPrivateMedia";
import { loadTheme, themeOwner, validateTheme, type UserTheme } from "@/lib/userTheme";
import type { ShipBuild } from "@/lib/shipBuild";

/** The public DTT name is also the signed-in pilot's name. Guests keep the old generated call sign. */
export const GAME_NAME = HANDLE_PATTERN;
export const validGameName = (value: unknown): value is string => typeof value === "string" && GAME_NAME.test(value);
/** Only a short-lived HTTPS picture link is ever sent to the match lobby; no storage path or account id is sent. */
export const validPilotPhoto = (value: unknown): value is string => typeof value === "string" && value.length <= 2048 && /^https:\/\/[^\s]+$/i.test(value);

export type GameIdentity = {
  name: string;
  country: string;
  /** The saved profile highlight color, before the craft's neon brightening. */
  color: string;
  /** The public avatar configuration, passed only to the local ProfileAvatar renderer. */
  avatar: unknown;
  /** A short-lived URL to the member's finished profile picture, never their original selfie. */
  photo?: string;
  creator: boolean;
};

/** The profile's main highlight is the jet color; globe and outline colors are fallbacks for older saved looks. */
export function identityColor(theme: UserTheme): string {
  const safe = validateTheme(theme);
  return safe.primary ?? safe.globe ?? safe.outline ?? safe.globeBorder ?? "#ff0080";
}

/** A signed-in member cannot accidentally fly a different color or country from the profile they saved. */
export function applyIdentityToBuild(build: ShipBuild, identity: GameIdentity): ShipBuild {
  const country = /^[A-Z]{2}$/.test(identity.country) && !isBlockedCountry(identity.country) ? identity.country : build.country;
  return { ...build, plasma: -1, glow: identity.color, country };
}

type ProfileRow = {
  display_name?: unknown;
  avatar_config?: unknown;
  country?: unknown;
  role?: unknown;
  ui_theme?: unknown;
  profile_photo_path?: unknown;
};

/** Loads only the signed-in member's own public identity and makes a temporary picture link for their match. */
export async function loadGameIdentity(): Promise<GameIdentity | null> {
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return null;
  const [accountResult, publicResult] = await Promise.all([
    supabase.from("profiles").select("display_name, avatar_config, country, role, ui_theme").eq("user_id", user.id).maybeSingle(),
    supabase.from("public_profiles").select("display_name, avatar_config, country, role, profile_photo_path").eq("user_id", user.id).maybeSingle(),
  ]);
  const account = accountResult.data as ProfileRow | null;
  const publicProfile = publicResult.data as ProfileRow | null;
  const name = validGameName(publicProfile?.display_name) ? publicProfile.display_name : validGameName(account?.display_name) ? account.display_name : null;
  if (!name) return null;
  const avatar = publicProfile?.avatar_config ?? account?.avatar_config;
  const config = avatar && typeof avatar === "object" ? avatar as { portraitPath?: unknown; useDttIcon?: unknown } : null;
  let photo: string | undefined;
  const creatorPhoto = typeof publicProfile?.profile_photo_path === "string" ? publicProfile.profile_photo_path : null;
  if (config?.useDttIcon !== true && creatorPhoto) {
    const url = await selectedPrivateMediaUrl("creator-profile-photos", creatorPhoto).catch(() => undefined);
    if (validPilotPhoto(url)) photo = url;
  } else if (config?.useDttIcon !== true && typeof config?.portraitPath === "string" && config.portraitPath.startsWith(`${user.id}/`)) {
    const { data } = await supabase.storage.from("profile-avatars").createSignedUrl(config.portraitPath, 3600);
    if (validPilotPhoto(data?.signedUrl)) photo = data.signedUrl;
  }
  const local = themeOwner() === user.id ? loadTheme() : {};
  const theme = { ...validateTheme(account?.ui_theme), ...local };
  const countryValue = publicProfile?.country ?? account?.country;
  const country = typeof countryValue === "string" && /^[A-Z]{2}$/.test(countryValue) && !isBlockedCountry(countryValue) ? countryValue : "";
  return {
    name,
    country,
    color: identityColor(theme),
    avatar,
    photo,
    creator: publicProfile?.role === "creator" || account?.role === "creator",
  };
}
