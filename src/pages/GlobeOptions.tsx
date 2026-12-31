import { GlobeStage, type GlobeLook } from "@/components/globeLooks";

const LOOKS: { id: GlobeLook; name: string; blurb: string }[] = [
  { id: "asis", name: "A · As it is now", blurb: "Pink country outlines on a dark sphere with sparkling city lights." },
  { id: "solid", name: "B · Solid pink planet", blurb: "Continents filled solid pink, oceans left black. Reads as one solid object." },
  { id: "holo", name: "C · Hologram scan", blurb: "The current globe with scan lines and a bright band sweeping up and down." },
  { id: "glass", name: "D · Glass orb", blurb: "The current globe inside a bright glass rim, like a lit display piece." },
  { id: "core", name: "E · Neon core", blurb: "A pulsing pink sun glowing from inside the wireframe." },
  { id: "photo", name: "F · Pink photo Earth", blurb: "Real satellite Earth tinted pink, with city lights on the night side." },
];

const GlobeOptions = () => (
  <div className="min-h-screen bg-background px-4 py-8">
    <h1 className="text-center text-2xl font-black uppercase tracking-widest text-foreground">Globe options</h1>
    <p className="mx-auto mt-2 max-w-md text-center text-sm text-muted-foreground">
      Every look below is the real globe, rendered live. Pick the letter you want.
    </p>
    <div className="mx-auto mt-8 flex max-w-md flex-col gap-8">
      {LOOKS.map((look) => (
        <section key={look.id} data-testid={`globe-option-${look.id}`} className="rounded-2xl border border-border bg-card p-4">
          <div className="flex justify-center">
            <GlobeStage look={look.id} size={190} yaw={-1.2} />
          </div>
          <h2 className="mt-3 text-center text-sm font-black uppercase tracking-widest text-foreground">{look.name}</h2>
          <p className="mt-1 text-center text-xs text-muted-foreground">{look.blurb}</p>
        </section>
      ))}
    </div>
  </div>
);

export default GlobeOptions;
