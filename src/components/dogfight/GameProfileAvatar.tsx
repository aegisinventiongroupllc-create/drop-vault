import ProfileAvatar from "@/components/ProfileAvatar";
import type { GameIdentity } from "@/lib/gameIdentity";

/** The same DTT profile picture in the hangar, roster and target card; a DTT badge is the safe fallback. */
export default function GameProfileAvatar({ identity, photo, name, glow, className = "h-24 w-24", testId }: {
  identity?: GameIdentity | null;
  photo?: string;
  name?: string;
  glow: string;
  className?: string;
  testId?: string;
}) {
  const picture = photo ?? identity?.photo;
  return <div data-testid={testId} data-photo={picture ? "shared" : "default"} className={`inline-flex shrink-0 overflow-hidden rounded-full border-2 ${className}`} style={{ borderColor: glow, boxShadow: `0 0 12px ${glow}` }}>
    <ProfileAvatar config={identity?.avatar} previewUrl={picture} label={name ?? identity?.name ?? "Pilot"} className="h-full w-full border-0" />
  </div>;
}
