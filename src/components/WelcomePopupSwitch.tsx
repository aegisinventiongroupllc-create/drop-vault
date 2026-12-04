import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { loadTheme, saveTheme, saveThemeToAccount, welcomePopupEnabled } from "@/lib/userTheme";
import { toast } from "@/hooks/use-toast";

/** Creator choice to show or skip the welcome-back popup; saved with the rest of their appearance. */
export default function WelcomePopupSwitch({ label, hint }: { label: string; hint?: string }) {
  const [enabled, setEnabled] = useState(() => welcomePopupEnabled(loadTheme()));
  useEffect(() => {
    const update = () => setEnabled(welcomePopupEnabled(loadTheme()));
    window.addEventListener("dtt-theme", update);
    return () => window.removeEventListener("dtt-theme", update);
  }, []);
  const change = async (next: boolean) => {
    const theme = { ...loadTheme(), welcomePopup: next };
    saveTheme(theme);
    const synced = await saveThemeToAccount(theme);
    if (!synced) toast({ title: "Saved on this device", description: "Account sync is unavailable. Your choice is kept on this device." });
  };
  return <label className="flex items-center justify-between gap-3 text-sm font-bold text-foreground">
    <span>{label}{hint && <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>}</span>
    <Switch checked={enabled} onCheckedChange={(next) => void change(next)} aria-label={label} className="shrink-0" />
  </label>;
}
