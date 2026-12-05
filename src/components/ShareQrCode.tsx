import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { usePersonalGlobe } from "@/lib/userTheme";
import { ENTRY_GLOBE } from "@/components/EntryPassGlobe";
import { globeQrGeometry, globeQrShades } from "@/lib/globeQr";

export default function ShareQrCode({ value, filename, label }: { value: string; filename: string; label: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  // The globe wears the member's saved globe color; pink until one is saved, and always pink in staff previews.
  const tone = usePersonalGlobe().tone ?? ENTRY_GLOBE.tone!;
  const shades = globeQrShades(tone);
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const count = Number(svg.dataset.count) || svg.viewBox.baseVal.width;
    svg.dataset.count = String(count);
    const namespace = "http://www.w3.org/2000/svg";
    const paper = getComputedStyle(svg).getPropertyValue("--qr-surface").trim();
    const ink = getComputedStyle(svg).getPropertyValue("--qr-ink").trim();
    svg.querySelectorAll("[data-dtt-brand], [data-dtt-globe]").forEach((node) => node.remove());
    // A glossy colored globe carries a white tile; the code itself stays black on white with its full quiet zone.
    const { center, tile, radius, margin, total } = globeQrGeometry(count);
    svg.setAttribute("viewBox", `${-margin} ${-margin} ${total} ${total}`);
    const make = (tag: string, attrs: Record<string, string | number>, parent?: Element) => {
      const node = document.createElementNS(namespace, tag);
      for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, String(val));
      parent?.appendChild(node);
      return node;
    };
    const globe = make("g", { "data-dtt-globe": "", "aria-hidden": "true" });
    const id = `dtt-globe-${count}`;
    const defs = make("defs", {}, globe);
    const sphere = make("radialGradient", { id: `${id}-sphere`, cx: "36%", cy: "30%", r: "78%" }, defs);
    make("stop", { offset: "0", "stop-color": `hsl(${shades.light})` }, sphere);
    make("stop", { offset: "0.45", "stop-color": `hsl(${shades.mid})` }, sphere);
    make("stop", { offset: "1", "stop-color": `hsl(${shades.deep})` }, sphere);
    const gloss = make("radialGradient", { id: `${id}-gloss`, cx: "50%", cy: "50%", r: "50%" }, defs);
    make("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": 0.55 }, gloss);
    make("stop", { offset: "1", "stop-color": "#fff", "stop-opacity": 0 }, gloss);
    make("circle", { cx: center, cy: center, r: radius }, make("clipPath", { id: `${id}-clip` }, defs));
    make("circle", { cx: center, cy: center, r: radius, fill: `url(#${id}-sphere)` }, globe);
    const lines = make("g", { "clip-path": `url(#${id}-clip)`, fill: "none", stroke: "#fff", "stroke-width": 0.22, opacity: 0.38 }, globe);
    for (const rx of [radius * 0.36, radius * 0.7]) make("ellipse", { cx: center, cy: center, rx, ry: radius }, lines);
    for (const dy of [-0.86, -0.72, 0.72, 0.86]) make("ellipse", { cx: center, cy: center + radius * dy, rx: radius * Math.sqrt(1 - dy * dy), ry: radius * 0.07 }, lines);
    make("line", { x1: center - radius, x2: center + radius, y1: center, y2: center }, lines);
    make("line", { x1: center, x2: center, y1: center - radius, y2: center + radius }, lines);
    make("ellipse", { cx: center - radius * 0.34, cy: center - radius * 0.62, rx: radius * 0.5, ry: radius * 0.26, fill: `url(#${id}-gloss)`, transform: `rotate(-28 ${center - radius * 0.34} ${center - radius * 0.62})` }, globe);
    make("circle", { cx: center, cy: center, r: radius - 0.3, fill: "none", stroke: `hsl(${shades.light})`, "stroke-width": 0.6, opacity: 0.9 }, globe);
    make("rect", { x: center - tile - 0.5, y: center - tile - 0.5, width: tile * 2 + 1, height: tile * 2 + 1, rx: 3.2, fill: `hsl(${shades.deep})`, opacity: 0.55 }, globe);
    make("rect", { x: center - tile, y: center - tile, width: tile * 2, height: tile * 2, rx: 2.8, fill: `hsl(${paper})` }, globe);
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
  }, [value, tone]);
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
      <div className="dtt-qr-frame mx-auto w-fit rounded-full" role="img" aria-label={label} data-testid="globe-qr"
        style={{ borderColor: tone, background: `hsl(${shades.deep})`, "--qr-glow-rest": `0 0 8px ${tone}40`, "--qr-glow-peak": `0 0 28px ${tone}a6` } as CSSProperties}>
        <QRCodeSVG ref={svgRef} value={value} size={288} level="H" marginSize={0} bgColor="hsl(var(--qr-surface))" fgColor="hsl(var(--qr-ink))" />
      </div>
      <p className="text-xs text-muted-foreground break-all">{value.replace(/^https:\/\//, "")}</p>
      <Button variant="neon" size="sm" onClick={download}>DOWNLOAD QR CODE</Button>
    </div>
  );
}