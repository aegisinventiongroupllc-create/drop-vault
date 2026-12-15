import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PROFILE_BACKDROPS } from "@/lib/profileBackdrops";
import { defaultProfileBackdrop } from "@/hooks/useProfileBackdrop";
import GalaxyReel from "@/components/GalaxyReel";
import { ENTRY_GLOBE } from "@/lib/userTheme";

/** Motion is confined to the backdrop, never the portrait. A member's own video plays silently, only while on screen. */
export default function LivingProfileBackdrop({ image, video = false, alt = "" }: { image?: string; video?: boolean; alt?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const clip = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const design = video ? undefined : PROFILE_BACKDROPS.find(item => item.image === image)?.id;
  const plain = !video && image === defaultProfileBackdrop().src;
  const running = visible && !paused;
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const observer = new IntersectionObserver(entries => setVisible(entries.some(entry => entry.isIntersecting)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const node = clip.current;
    if (!node) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (running && !still) void node.play().catch(() => undefined);
    else node.pause();
  }, [running, image, video]);
  return <div ref={container} className="living-backdrop absolute inset-0 overflow-hidden" data-design={design} data-running={running}>
    {/* No backdrop of their own yet: the DTT pink galaxy, never the untinted (blue) star photo. */}
    {plain ? <GalaxyReel seconds={240} styleOverride="cluster" toneOverride={ENTRY_GLOBE.tone} /> : video
      ? <video ref={clip} src={image} muted loop playsInline preload="auto" aria-label={alt || undefined} data-testid="backdrop-video" className="h-full w-full object-cover" />
      : <img src={image} alt={alt} className="living-backdrop-photo h-full w-full object-cover" />}
    {design && <>
      <div className="living-backdrop-light absolute inset-0 pointer-events-none" aria-hidden="true" />
      <div className="living-backdrop-particles absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => <i key={index} className={`living-particle living-particle-${index}`} />)}
      </div>
    </>}
    {(design || video) && <Button variant="secondary" size="icon" className="living-backdrop-control tap-target absolute bottom-2 right-2 z-10 h-7 w-7 bg-background/70 text-foreground" aria-label={paused ? "Play backdrop motion" : "Pause backdrop motion"} title={paused ? "Play backdrop motion" : "Pause backdrop motion"} onClick={() => setPaused(value => !value)}>
      {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
    </Button>}
  </div>;
}
