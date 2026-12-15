import { BufferAttribute, BufferGeometry, EventDispatcher, Material, Object3D } from "three";
import { OrbitControls } from "three-stdlib";

// The editor preview tags every JSX element with data-tsd-source. react-three-fiber
// reads a dashed prop as a nested path (data.tsd.source) and crashes on Three objects,
// which have no `data`. Development only: give them a throwaway target for that tag.
// drei camera controls come from three-stdlib, which has its own event base class
// that is not an Object3D, so its base is covered too.
if (import.meta.env.DEV) {
  const sink = { tsd: {} };
  for (const kind of [EventDispatcher, Object3D, BufferGeometry, Material, BufferAttribute, Object.getPrototypeOf(OrbitControls) as typeof EventDispatcher]) {
    if ("data" in kind.prototype) continue;
    Object.defineProperty(kind.prototype, "data", {
      configurable: true,
      get: () => sink,
      set(value) { Object.defineProperty(this, "data", { value, writable: true, configurable: true, enumerable: true }); },
    });
  }
}
