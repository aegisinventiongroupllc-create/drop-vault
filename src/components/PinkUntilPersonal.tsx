import { useEffect, useState, type ReactNode } from "react";
import { ENTRY_GLOBE, GlobeOverrideContext, hasPersonalGlobe, loadTheme } from "@/lib/userTheme";

/** Globes inside stay DTT pink until this member saves globe colors of their own. */
export default function PinkUntilPersonal({ children }: { children: ReactNode }) {
  const [personal, setPersonal] = useState(() => hasPersonalGlobe(loadTheme()));
  useEffect(() => { const update = () => setPersonal(hasPersonalGlobe(loadTheme())); window.addEventListener("dtt-theme", update); return () => window.removeEventListener("dtt-theme", update); }, []);
  return personal ? <>{children}</> : <GlobeOverrideContext.Provider value={ENTRY_GLOBE}>{children}</GlobeOverrideContext.Provider>;
}
