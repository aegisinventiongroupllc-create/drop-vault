import { useEffect } from "react";
import { setRehearsal, SHOW_SECONDS } from "@/lib/newYearShow";

export const NEW_YEAR_PREVIEW_EVENT = "dtt:new-year-preview";
/** Owner-only rehearsal now affects game fireworks only, never a page overlay. */
export const previewNewYearShow = () => window.dispatchEvent(new Event(NEW_YEAR_PREVIEW_EVENT));

export default function NewYearFinale() {
  useEffect(() => {
    let timer: number | undefined;
    const rehearse = () => {
      window.clearTimeout(timer);
      setRehearsal(Date.now());
      timer = window.setTimeout(() => setRehearsal(null), SHOW_SECONDS * 1000);
    };
    window.addEventListener(NEW_YEAR_PREVIEW_EVENT, rehearse);
    return () => { window.removeEventListener(NEW_YEAR_PREVIEW_EVENT, rehearse); window.clearTimeout(timer); setRehearsal(null); };
  }, []);
  return null;
}
