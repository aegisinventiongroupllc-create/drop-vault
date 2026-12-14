import { useMemo } from "react";
import picture from "@/assets/cockpit/dtt-station.webp.asset.json";
import FlagArt from "@/components/dogfight/FlagArt";
import { readBuild } from "@/lib/shipBuild";
import { visitorCountry } from "@/lib/shootingStars";

/** Each distant jet's lap round the station: an oval path inside the 360px box, how long one lap takes, where it starts and how large it is drawn. */
const JETS = [
  { path: "M 180 40 A 170 62 -18 1 1 179 40 Z", seconds: 19, start: 0.08, size: 15 },
  { path: "M 180 96 A 150 44 12 1 0 181 96 Z", seconds: 26, start: 0.42, size: 12 },
  { path: "M 180 16 A 120 150 30 1 1 179 16 Z", seconds: 33, start: 0.7, size: 10 },
  { path: "M 180 130 A 176 78 -4 1 0 181 130 Z", seconds: 23, start: 0.26, size: 13 },
  { path: "M 180 62 A 96 132 -36 1 1 179 62 Z", seconds: 29, start: 0.9, size: 9 },
] as const;

/**
 * Be Right Back backdrop: the member's country space station seen from far away behind the spinning globe, with small jets circling it.
 * Decoration only: the jets are not real players, nothing here can be pressed, and with reduced motion the jets hold still.
 */
export default function IdleStation() {
  const country = useMemo(() => readBuild().country ?? visitorCountry() ?? "", []);
  return <div aria-hidden="true" data-testid="idle-station" data-country={country} className="idle-station pointer-events-none absolute left-1/2 top-1/2">
    <img src={picture.url} alt="" draggable={false} className="idle-station-art" />
    {country && <span className="absolute left-1/2 top-3 -translate-x-1/2 opacity-80"><FlagArt code={country} className="h-4 w-6" /></span>}
    {JETS.map((jet, index) => <svg key={index} viewBox="0 0 48 48" className="idle-jet" data-testid="idle-jet"
      style={{ width: jet.size, height: jet.size, offsetPath: `path("${jet.path}")`, offsetDistance: `${jet.start * 100}%`, animationDuration: `${jet.seconds}s`, animationDelay: `-${jet.start * jet.seconds}s` }}>
      <path d="M24 3c2.2 3.6 3.2 8.2 3.4 13.4L44 27v4l-16.4-3.4-.8 9.2 5.2 4V44l-8-2-8 2v-3.2l5.2-4-.8-9.2L4 31v-4l16.6-10.6C20.8 11.2 21.8 6.6 24 3z" fill="currentColor" />
    </svg>)}
  </div>;
}
