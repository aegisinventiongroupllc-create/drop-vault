import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import LockScreenWallpaper from "@/components/LockScreenWallpaper";
import { INSTALL_REQUEST_EVENT } from "@/components/PWAInstallPrompt";
import { hasPersonalLook, loadTheme, themeOwner } from "@/lib/userTheme";

import { validateTheme, type UserTheme } from "@/lib/userTheme";

const lookKey = (owner: string) => `dtt_galaxy_prompt_look_${owner}`;
const legacySeenKey = (owner: string) => `dtt_galaxy_prompt_seen_${owner}`;
/** Wait for color picking to settle so the offer never interrupts a drag on the wheel. */
export const GALAXY_PROMPT_DELAY_MS = 2500;

/** The saved colors and backgrounds that the home-screen and lock-screen artwork is made from. */
export function lookSignature(theme: UserTheme): string {
  const t = validateTheme(theme);
  return JSON.stringify([t.globe, t.globeBorder, t.globeNeon, t.globeBorderNeon, t.galaxy, t.starStyle, t.brbStyle, t.brbTone].map(value => value ?? null));
}

/** Offered each time a member's saved personal colors or background change on this device, never on a plain reload. */
export default function PersonalGalaxyPrompt() {
  const [open, setOpen] = useState(false);
  const [reel, setReel] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const owner = themeOwner();
        const theme = loadTheme();
        // Saved choices only: live previews and signed-out visitors never trigger the offer.
        if (!owner || !hasPersonalLook(theme)) return;
        const look = lookSignature(theme);
        try {
          const last = localStorage.getItem(lookKey(owner));
          if (last === look) return;
          localStorage.setItem(lookKey(owner), look);
          // Members who already saw the first offer are not asked again until they change something.
          if (last === null && localStorage.getItem(legacySeenKey(owner))) return;
        } catch { return; }
        setInstalled(window.matchMedia("(display-mode: standalone)").matches);
        setOpen(true);
      }, GALAXY_PROMPT_DELAY_MS);
    };
    window.addEventListener("dtt-theme", check);
    check();
    return () => { window.clearTimeout(timer); window.removeEventListener("dtt-theme", check); };
  }, []);

  return <>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-idle-interactive className="w-[calc(100%-2rem)] max-w-sm">
        <DialogTitle>Your new look is saved</DialogTitle>
        <DialogDescription>
          Take it with you on your phone or computer. Put DTT on your home screen, and turn your new galaxy and globe into a spinning reel for your lock screen.
        </DialogDescription>
        {!installed && (
          <Button type="button" className="min-h-11" onClick={() => { setOpen(false); window.dispatchEvent(new Event(INSTALL_REQUEST_EVENT)); }}>
            ADD DTT TO MY HOME SCREEN
          </Button>
        )}
        <Button type="button" variant={installed ? "default" : "outline"} className="min-h-11" onClick={() => { setOpen(false); setReel(true); }}>
          CREATE MY SPINNING LOCK SCREEN
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>NOT NOW</Button>
        <p className="text-center text-[11px] text-muted-foreground">You can make your lock screen any time from Profile &amp; Look.</p>
      </DialogContent>
    </Dialog>
    {reel && <LockScreenWallpaper startOpen hideTrigger onClosed={() => setReel(false)} />}
  </>;
}
