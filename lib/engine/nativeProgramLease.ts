import type { WebGLRenderer, Object3D, Mesh } from "three";
import { yieldToBrowser } from "./sceneWarmup";

interface NativeLeaseApi { capture(owner: object): number; release(owner: object): void; uploadGeometry(object: Object3D): unknown }
const key = Symbol.for("vp.nativeProgramLeases");

/** Keeps only already-created native programs; never compiles or retains maps. */
export function createNativeProgramLease(renderer: WebGLRenderer) {
  const api = (renderer as unknown as Record<symbol, NativeLeaseApi>)[key];
  if (!api) throw new Error("Native program lease patch missing; run the repository predev/prebuild step.");
  const owner = {};
  let released = false;
  return {
    capture: () => released ? 0 : api.capture(owner),
    release: () => { if (!released) { released = true; api.release(owner); } },
  };
}

/** Upload required native vertex/instance buffers without issuing a draw or fence. */
export async function prepareNativeGeometry(renderer: WebGLRenderer, root: Object3D, cancelled: () => boolean, budgetMs = 8) {
  const api = (renderer as unknown as Record<symbol, NativeLeaseApi>)[key];
  if (!api?.uploadGeometry) throw new Error("Native geometry preparation patch missing");
  const objects: Object3D[] = [];
  root.traverse(object => { if ((object as Mesh).geometry) objects.push(object); });
  let slice = performance.now(), uploaded = 0;
  for (const object of objects) {
    if (cancelled()) break;
    api.uploadGeometry(object); uploaded++;
    if (performance.now() - slice >= budgetMs) { await yieldToBrowser(); slice = performance.now(); }
  }
  return { objects: uploaded };
}
