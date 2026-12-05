import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { usePersonalGlobe } from "@/lib/userTheme";
import { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import { GLOBE_QR_QUIET, globeQrDots, globeQrGeometry, globeQrInk } from "@/lib/globeQr";

export default function ShareQrCode({ value, filename, label }: { value: string; filename: string; label: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  // The globe wears the member's saved globe color; pink until one is saved, and always pink in staff previews.
  const tone = usePersonalGlobe().tone ?? ENTRY_GLOBE.tone!;
  const ink = globeQrInk(tone);
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const count = Number(svg.dataset.count) || svg.viewBox.baseVal.width;
    svg.dataset.count = String(count);
    const namespace = "http://www.w3.org/2000/svg";
    const paper = getComputedStyle(svg).getPropertyValue("--qr-surface").trim();
    svg.querySelectorAll("[data-dtt-brand], [data-dtt-globe]").forEach((node) => node.remove());
    // The square code sits inside a round globe: paper disc, colored rim, faint globe lines and dots outside the quiet zone.
    const { center, radius, margin, total } = globeQrGeometry(count);
    svg.setAttribute("viewBox", `${-margin} ${-margin} ${total} ${total}`);
    const make = (tag: string, attrs: Record<string, string | number>) => {
      const node = document.createElementNS(namespace, tag);
      for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, String(val));
      return node;
    };
    const globe = make("g", { "data-dtt-globe": "", "aria-hidden": "true" });
    globe.appendChild(make("circle", { cx: center, cy: center, r: radius, fill: `hsl(${paper})` }));
    globe.appendChild(make("circle", { cx: center, cy: center, r: radius - 0.45, fill: "none", stroke: `hsl(${ink})`, "stroke-width": 0.9 }));
    const q = GLOBE_QR_QUIET;
    const clipId = `dtt-globe-clip-${count}`;
    const clip = make("clipPath", { id: clipId });
    clip.appendChild(make("path", { "clip-rule": "evenodd", d: `M${-margin} ${-margin}h${total}v${total}h${-total}zM${-q} ${-q}h${count + q * 2}v${count + q * 2}h${-(count + q * 2)}z` }));
    globe.appendChild(clip);
    const lines = make("g", { "clip-path": `url(#${clipId})`, fill: "none", stroke: `hsl(${ink})`, "stroke-width": 0.22, opacity: 0.45 });
    for (const rx of [radius * 0.45, radius * 0.8]) lines.appendChild(make("ellipse", { cx: center, cy: center, rx, ry: radius - 0.9 }));
    for (const ry of [radius * 0.45, radius * 0.8]) lines.appendChild(make("ellipse", { cx: center, cy: center, rx: radius - 0.9, ry }));
    globe.appendChild(lines);
    const dots = make("g", { fill: `hsl(${ink})`, opacity: 0.5 });
    for (const dot of globeQrDots(count)) dots.appendChild(make("circle", { cx: dot.x, cy: dot.y, r: 0.36 }));
    globe.appendChild(dots);
    svg.insertBefore(globe, svg.firstChild);
    // Finder patterns must remain untouched; H correction protects a small central mark.
    const group = document.createElementNS(namespace, "g");
    group.setAttribute("data-dtt-brand", "");
    group.setAttribute("aria-hidden", "true");
    const panel = document.createElementNS(namespace, "rect");
    panel.setAttribute("x", String(count / 2 - 4));
    panel.setAttribute("y", String(count / 2 - 2));
    panel.setAttribute("width", "8");
    panel.setAttribute("height", "4");
    panel.setAttribute("rx", "0.4");
    panel.setAttribute("fill", `hsl(${paper})`);
    group.appendChild(panel);
    const corners = [
      { x: count / 2 - 2.3, y: count / 2, letter: "D" },
      { x: count / 2, y: count / 2, letter: "T" },
      { x: count / 2 + 2.2, y: count / 2, letter: "T" },
    ];
    for (const { x, y, letter } of corners) {
      const text = document.createElementNS(namespace, "text");
      text.setAttribute("x", String(x));
      text.setAttribute("y", String(y + 0.08));
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("dominant-baseline", "central");
      text.setAttribute("font-family", "Arial, sans-serif");
      text.setAttribute("font-weight", "900");
      text.setAttribute("font-size", "3");
      text.setAttribute("fill", `hsl(${letter === "T" && x > count / 2 ? getComputedStyle(svg).getPropertyValue("--dtt-pink").trim() : ink})`);
      text.textContent = letter;
      group.appendChild(text);
    }
    // Resolve semantic tokens into the SVG so downloaded files are self-contained.
    const paths = svg.querySelectorAll(":scope > path");
    paths[0]?.setAttribute("fill", `hsl(${paper})`);
    paths[1]?.setAttribute("fill", `hsl(${ink})`);
    svg.appendChild(group);
  }, [value, ink]);
  const download = async () => {
    let objectUrl: string | undefined;
    try {
      const svg = svgRef.current;
      if (!svg) throw new Error("QR not ready");
      const copy = svg.cloneNode(true) as SVGSVGElement;
      copy.setAttribute("width", "1024");
      copy.setAttribute("height", "1024");
      objectUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
      const image = new Image();
      image.src = objectUrl;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 1024;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("QR export unavailable");
      context.drawImage(image, 0, 0, 1024, 1024);
      const link = document.createElement("a");
      link.href = canvas.toDataURL("image/png");
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      toast.error("Download failed. Please try again.");
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  };
  return (
    <div className="space-y-4 text-center">
      <div className="dtt-qr-frame mx-auto w-fit rounded-full p-1" role="img" aria-label={label} data-testid="globe-qr"
        style={{ borderColor: tone, "--qr-glow-rest": `0 0 8px ${tone}40`, "--qr-glow-peak": `0 0 28px ${tone}a6` } as CSSProperties}>
        <QRCodeSVG ref={svgRef} value={value} size={288} level="H" marginSize={0} bgColor="hsl(var(--qr-surface))" fgColor={`hsl(${ink})`} />
      </div>
      <p className="text-xs text-muted-foreground break-all">{value.replace(/^https:\/\//, "")}</p>
      <Button variant="neon" size="sm" onClick={download}>DOWNLOAD QR CODE</Button>
    </div>
  );
}