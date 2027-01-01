import { useEffect, useState } from "react";
import { siteLanguage } from "@/lib/launchCountdown";

/** Current local date; the old New Year countdown has finished. */
export default function IdleCountdown({ snapshot, language = siteLanguage() }: { snapshot?: number; language?: string }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (snapshot !== undefined) return;
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", update); };
  }, [snapshot]);
  const date = new Date(snapshot ?? now);
  const options: Intl.DateTimeFormatOptions = { weekday: "long", year: "numeric", month: "long", day: "numeric" };
  let label: string;
  try { label = new Intl.DateTimeFormat(language, options).format(date); }
  catch { label = new Intl.DateTimeFormat("en", options).format(date); }
  return <time dateTime={date.toISOString()} data-testid="brb-date" lang={language} dir="auto" translate="no" className="notranslate block w-full max-w-sm text-center text-xl font-bold leading-relaxed text-foreground sm:text-2xl">{label}</time>;
}
