import MiniGlobe from "@/components/MiniGlobe";
import { ENTRY_GLOBE, GlobeOverrideContext } from "@/lib/userTheme";

/** Our pink DTT globe at icon size: spinning with sparkling country lights. Decorative; the button it sits in carries the label. */
export default function DttGlobeIcon({ size = 26 }: { size?: number }) {
  return <span aria-hidden="true" data-testid="dtt-globe-icon" className="inline-flex shrink-0 rounded-full" style={{ width: size, height: size, boxShadow: `0 0 10px ${ENTRY_GLOBE.tone}` }}>
    <GlobeOverrideContext.Provider value={ENTRY_GLOBE}>
      <MiniGlobe size={size} speed={0.6} lights lowPower backdrop={false} dotScale={1.6} glintBoost={1.8} />
    </GlobeOverrideContext.Provider>
  </span>;
}
