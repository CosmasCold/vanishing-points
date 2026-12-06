import * as THREE from "three";
import { unregisterShadowLight } from "@/hooks/useShadowOptimization";
import type { ManagedArchiveSubscene } from "@/lib/archive/archiveSubsceneLifecycle";

type Fixture = THREE.PointLight | THREE.SpotLight;

/**
 * Native lighting dependencies have a longer lifetime than disposable meshes.
 * Keep the exact fixtures, cookies and already-rendered shadow maps while their
 * geometry is released. This preserves local native program layouts and all
 * cross-boundary illumination; it does not substitute or approximate a light.
 */
export class ArchiveLightingDependencies {
  readonly root = new THREE.Group();
  private held = new Map<ManagedArchiveSubscene, Map<string, Fixture>>();
  private adopted = new Map<ManagedArchiveSubscene, WeakSet<Fixture>>();
  private origins = new WeakMap<Fixture, { parent: THREE.Object3D; targetParent: THREE.Object3D | null; autoUpdate: boolean; needsUpdate: boolean; visible: boolean }>();
  private scene: THREE.Scene;
  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root.name = "archive-native-lighting-dependencies";
    scene.add(this.root);
  }
  private fixtures(root: THREE.Object3D) {
    const found = new Map<string, Fixture>(), counts = new Map<string, number>();
    root.traverse(object => {
      const light = object as Fixture;
      if (!(light instanceof THREE.PointLight) && !(light instanceof THREE.SpotLight)) return;
      const name = light.name || light.type, ordinal = counts.get(name) ?? 0;
      counts.set(name, ordinal + 1); found.set(`${name}:${ordinal}`, light);
    });
    return found;
  }
  park(id: ManagedArchiveSubscene, root: THREE.Object3D) {
    const fixtures = this.fixtures(root);
    this.scene.updateMatrixWorld(true);
    for (const light of fixtures.values()) {
      this.origins.set(light, { parent: light.parent!, targetParent: light instanceof THREE.SpotLight ? light.target.parent : null,
        autoUpdate: light.shadow.autoUpdate, needsUpdate: light.shadow.needsUpdate, visible: light.visible });
      let visible = true;
      for (let p: THREE.Object3D | null = light; p; p = p.parent) visible &&= p.visible;
      if ((light as THREE.SpotLight).isSpotLight) this.root.attach((light as THREE.SpotLight).target);
      this.root.attach(light); light.visible = visible;
      light.userData.archiveSubsceneRetainedLight = true;
      light.shadow.autoUpdate = false; light.shadow.needsUpdate = false;
    }
    this.held.set(id, fixtures);
    this.adopted.set(id, new WeakSet());
  }
  /** Reattach the cached native construction, retaining exact fixture identity. */
  restore(id: ManagedArchiveSubscene) {
    const held = this.held.get(id); if (!held) return;
    for (const light of held.values()) {
      const origin = this.origins.get(light)!;
      origin.parent.attach(light);
      if (light instanceof THREE.SpotLight) {
        if (origin.targetParent) origin.targetParent.attach(light.target);
        else light.target.removeFromParent();
      }
      light.shadow.autoUpdate = origin.autoUpdate; light.shadow.needsUpdate = origin.needsUpdate;
      light.visible = origin.visible;
      delete light.userData.archiveSubsceneRetainedLight;
      this.origins.delete(light);
    }
    this.held.delete(id); this.adopted.delete(id);
    (this.scene.userData.archiveLocalShadowsInvalidate as (() => void) | undefined)?.();
  }
  adopt(id: ManagedArchiveSubscene, root: THREE.Object3D, requireComplete = true) {
    const held = this.held.get(id);
    if (!held) return;
    this.scene.updateMatrixWorld(true);
    const incoming = this.fixtures(root);
    const adopted = this.adopted.get(id)!;
    const point = new THREE.Vector3(), oldPoint = new THREE.Vector3(), target = new THREE.Vector3(), oldTarget = new THREE.Vector3();
    for (const light of incoming.values()) {
      if (adopted.has(light)) continue;
      light.getWorldPosition(point);
      if (light instanceof THREE.SpotLight) light.target.getWorldPosition(target);
      let match: string | undefined, score = Infinity;
      for (const [key, candidate] of held) {
        if (candidate.type !== light.type || candidate.name !== light.name) continue;
        const distance = candidate.getWorldPosition(oldPoint).distanceToSquared(point);
        if (distance > .25) continue;
        const directionDistance = candidate instanceof THREE.SpotLight ? candidate.target.getWorldPosition(oldTarget).distanceToSquared(target) : 0;
        const value = distance + directionDistance;
        if (value < score) { score = value; match = key; }
      }
      if (match === undefined) throw new Error(`Unmatched native fixture on ${id}: ${light.type}/${light.name} at ${point.toArray()}`);
      const old = held.get(match)!;
      // Transfer existing shadow allocations rather than rebaking empty rooms.
      if (light.shadow.map && light.shadow.map !== old.shadow.map) light.shadow.map.dispose();
      if (light.shadow.mapPass && light.shadow.mapPass !== old.shadow.mapPass) light.shadow.mapPass.dispose();
      light.shadow.map = old.shadow.map;
      light.shadow.mapPass = old.shadow.mapPass;
      light.shadow.matrix.copy(old.shadow.matrix);
      light.shadow.camera.copy(old.shadow.camera);
      light.userData.__archiveShadowBaked = old.userData.__archiveShadowBaked;
      if (!light.userData.archiveDynamicShadow && light.shadow.map) {
        light.shadow.autoUpdate = false; light.shadow.needsUpdate = false;
      }
      if (old !== light) {
        old.removeFromParent(); unregisterShadowLight(old);
        if ((old as THREE.SpotLight).isSpotLight) (old as THREE.SpotLight).target.removeFromParent();
      }
      delete light.userData.archiveSubsceneRetainedLight;
      held.delete(match); adopted.add(light);
    }
    if (requireComplete && held.size) throw new Error(`Native fixtures missing on ${id}: ${[...held.keys()].join(", ")}`);
    if (held.size === 0) { this.held.delete(id); this.adopted.delete(id); }
    (this.scene.userData.archiveLocalShadowsInvalidate as (() => void) | undefined)?.();
  }
  get retainedFixtures() { let count = 0; for (const held of this.held.values()) count += held.size; return count; }
  dispose() {
    for (const fixtures of this.held.values()) for (const light of fixtures.values()) {
      unregisterShadowLight(light); light.shadow.dispose();
    }
    this.held.clear(); this.adopted.clear(); this.root.removeFromParent(); this.root.clear();
  }
}
