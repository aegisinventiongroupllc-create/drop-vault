import { useEffect, useRef } from "react";
import type { Rig } from "@/lib/dogfightControls";
import { exploreGuides, guideMark, type SpotKind } from "@/lib/exploreLife";

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const SLOTS: readonly SpotKind[] = ["gate", "pad", "station"];

/**
 * Explore flight: three small markers that always show the way to the nearest wormhole, the landing pad and the station. One in view sits
 * on the place itself; one out of view is pinned to the edge of the clear part of the screen with an arrow turned toward it. They only
 * read the flight, never take a tap, and keep clear of the top rows and the thumb controls.
 */
export default function ExploreGuide({ rig, labels, tall, touch }: { rig: Rig; labels: Record<"gate" | "pad" | "station", string>; tall: boolean; touch: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    // The part of the view the markers may use: under the top rows, above the thumb controls.
    const safe = { left: 0.08, right: 0.92, top: tall ? 0.3 : 0.24, bottom: touch ? (tall ? 0.6 : 0.56) : 0.84 };
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const node = box.current; if (!node) return;
      const s = rig.state, show = s.mode === "explore" && s.phase === "fight" && !s.warp && !s.choosing && !s.docked;
      if (node.dataset.on !== String(show)) node.dataset.on = String(show);
      if (!show) return;
      const wide = node.clientWidth || 1, high = node.clientHeight || 1, guides = exploreGuides(s);
      SLOTS.forEach((kind, i) => {
        const mark = node.children[i] as HTMLElement, guide = guides.find(item => item.kind === kind);
        if (!guide) { mark.style.opacity = "0"; return; }
        // Kept whole inside the view, and clear of the speed scale on the left edge of an upright phone.
        const half = (mark.offsetWidth / 2 + 6) / wide, left = Math.max(safe.left, half + (tall && touch ? 92 / wide : 0)), right = Math.min(safe.right, 1 - half);
        const at = guideMark(s, guide.at, wide / high), x = clamp((at.x + 1) / 2, left, right), y = clamp((1 - at.y) / 2, safe.top, safe.bottom);
        const off = at.off || x !== (at.x + 1) / 2 || y !== (1 - at.y) / 2;
        mark.style.opacity = "1"; mark.style.transform = `translate(${(x * wide).toFixed(1)}px, ${(y * high).toFixed(1)}px) translate(-50%, -50%)`;
        if (mark.dataset.off !== String(off)) mark.dataset.off = String(off);
        (mark.firstElementChild as HTMLElement).style.transform = `rotate(${off ? at.turn : 0}rad)`;
        const range = `${Math.round(at.dist)} M`, far = mark.lastElementChild as HTMLElement;
        if (far.textContent !== range) far.textContent = range;
      });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [rig, tall, touch]);
  return <div ref={box} data-testid="explore-guide" data-on="false" aria-hidden="true" className="explore-guide">
    {SLOTS.map(kind => <div key={kind} data-testid={`guide-${kind}`} data-kind={kind} data-off="true" className="guide-mark">
      <span className="guide-arrow" />
      <span className="guide-name">{labels[kind]}</span>
      <span translate="no" className="guide-range notranslate" />
    </div>)}
  </div>;
}
