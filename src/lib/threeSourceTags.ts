import { BufferAttribute, BufferGeometry, Material, Object3D } from "three";

// The editor preview tags every JSX element with data-tsd-source. react-three-fiber
// reads a dashed prop as a nested path (data.tsd.source) and crashes on Three objects,
// which have no `data`. Development only: give them a throwaway target for that tag.
if (import.meta.env.DEV) {
  const sink = { tsd: {} };
  for (const kind of [Object3D, BufferGeometry, Material, BufferAttribute]) {
    if ("data" in kind.prototype) continue;
    Object.defineProperty(kind.prototype, "data", {
      configurable: true,
      get: () => sink,
      set(value) { Object.defineProperty(this, "data", { value, writable: true, configurable: true, enumerable: true }); },
    });
  }
}
