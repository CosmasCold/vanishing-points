import * as THREE from "three";

/**
 * Registered-transform tracking for the Archive shadow receiver cache.
 *
 * A registered receiver can be moved or reparented without any topology or
 * dirty event, so its world matrix has to be observed. Walking the whole scene
 * every frame is not acceptable, and neither is comparing every static plate
 * that can never move: geometry marked as an immutable static transform is
 * exempt from the per-frame sweep and is only re-checked when a full
 * invalidation pass (topology change, dirty event, explicit prepare) runs.
 */
export interface TrackedTransformRecord {
  matrix: THREE.Matrix4;
}

export interface TrackedTransformEntry<T extends TrackedTransformRecord> {
  object: THREE.Object3D;
  record: T;
  immutable: boolean;
}

export class RegisteredTransformTracker<T extends TrackedTransformRecord> {
  private movable = new Set<TrackedTransformEntry<T>>();
  private byObject = new Map<THREE.Object3D, TrackedTransformEntry<T>>();

  /** Matrices compared on the most recent per-frame sweep. */
  perFrameComparisons = 0;
  /** Immutable receivers skipped by the most recent per-frame sweep. */
  perFrameExemptions = 0;
  /** Detached receivers pruned over the tracker's lifetime. */
  pruned = 0;

  register(
    object: THREE.Object3D,
    record: T,
    immutable: boolean,
  ): TrackedTransformEntry<T> {
    const existing = this.byObject.get(object);
    if (existing) {
      // Records are rebuilt when a receiver is re-prepared; keep the single
      // registration but point it at the freshest matrix snapshot.
      existing.record = record;
      existing.immutable = immutable;
      if (immutable) this.movable.delete(existing);
      else this.movable.add(existing);
      return existing;
    }
    const entry: TrackedTransformEntry<T> = { object, record, immutable };
    this.byObject.set(object, entry);
    if (!immutable) this.movable.add(entry);
    return entry;
  }

  /**
   * Prunes detached receivers and reports whether any registered transform
   * moved. `includeImmutable` is reserved for full invalidation passes; the
   * per-frame path only compares receivers that are allowed to move.
   */
  anyChanged(includeImmutable = false): boolean {
    let changed = false;
    let comparisons = 0;
    const entries = includeImmutable ? this.byObject.values() : this.movable.values();
    for (const entry of entries) {
      if (!entry.object.parent) {
        this.byObject.delete(entry.object);
        this.movable.delete(entry);
        this.pruned += 1;
        continue;
      }
      comparisons += 1;
      if (!entry.record.matrix.equals(entry.object.matrixWorld)) changed = true;
    }
    this.perFrameComparisons = comparisons;
    this.perFrameExemptions = includeImmutable ? 0 : this.byObject.size - this.movable.size;
    return changed;
  }

  get size(): number {
    return this.byObject.size;
  }

  /** Called on topology removal, including for immutable descendants. */
  unregisterSubtree(root: THREE.Object3D): void {
    root.traverse(object => {
      const entry = this.byObject.get(object);
      if (!entry) return;
      this.byObject.delete(object);
      this.movable.delete(entry);
      this.pruned += 1;
    });
  }

  clear(): void {
    this.movable.clear();
    this.byObject.clear();
    this.perFrameComparisons = 0;
    this.perFrameExemptions = 0;
  }
}

/**
 * Observes nested `childadded` / `childremoved` topology changes across an
 * entire Object3D subtree without per-frame scene traversal.
 */
export function observeSubtreeTopology(
  root: THREE.Object3D,
  onChange: () => void,
  onRemoved?: (subtree: THREE.Object3D) => void,
): () => void {
  const observed = new Set<THREE.Object3D>();

  const onChildAdded = (event: { child: THREE.Object3D }) => {
    attachSubtree(event.child);
    onChange();
  };

  const onChildRemoved = (event: { child: THREE.Object3D }) => {
    detachSubtree(event.child);
    onRemoved?.(event.child);
    onChange();
  };

  const attachSubtree = (node: THREE.Object3D) => {
    if (observed.has(node)) return;
    observed.add(node);
    node.addEventListener("childadded", onChildAdded as THREE.EventListener<THREE.Object3DEventMap["childadded"], "childadded", THREE.Object3D>);
    node.addEventListener("childremoved", onChildRemoved as THREE.EventListener<THREE.Object3DEventMap["childremoved"], "childremoved", THREE.Object3D>);
    for (let i = 0; i < node.children.length; i++) {
      attachSubtree(node.children[i]);
    }
  };

  const detachSubtree = (node: THREE.Object3D) => {
    if (!observed.delete(node)) return;
    node.removeEventListener("childadded", onChildAdded as THREE.EventListener<THREE.Object3DEventMap["childadded"], "childadded", THREE.Object3D>);
    node.removeEventListener("childremoved", onChildRemoved as THREE.EventListener<THREE.Object3DEventMap["childremoved"], "childremoved", THREE.Object3D>);
    for (let i = 0; i < node.children.length; i++) {
      detachSubtree(node.children[i]);
    }
  };

  attachSubtree(root);

  return () => {
    for (const node of Array.from(observed)) {
      node.removeEventListener("childadded", onChildAdded as THREE.EventListener<THREE.Object3DEventMap["childadded"], "childadded", THREE.Object3D>);
      node.removeEventListener("childremoved", onChildRemoved as THREE.EventListener<THREE.Object3DEventMap["childremoved"], "childremoved", THREE.Object3D>);
    }
    observed.clear();
  };
}
