import * as THREE from "three";
import { useEffect, type RefObject } from "react";

/**
 * Event-driven interaction registry for the Archive.
 * Supports both explicit component registration and continuous scene graph discovery,
 * ensuring late-mounted GLTFs and dynamically toggled interactables are never missed.
 */
class ArchiveInteractionRegistry {
  private registered = new Set<THREE.Object3D>();
  private cachedRoots: THREE.Object3D[] = [];
  private dirty = true;
  private lastScanTime = 0;

  register(object: THREE.Object3D): () => void {
    if (!object) return () => {};
    this.registered.add(object);
    this.dirty = true;
    return () => {
      this.unregister(object);
    };
  }

  unregister(object: THREE.Object3D): void {
    if (!object) return;
    this.registered.delete(object);
    this.dirty = true;
  }

  /**
   * Retrieves active, mounted interactable roots for raycasting.
   * Discovers both explicitly registered objects and scene-graph objects marked
   * with `userData.interactable`.
   */
  getRoots(fallbackScene?: THREE.Scene | null, forceRescan = false): THREE.Object3D[] {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();

    // Re-scan scene graph if requested, or if dirty, or during initial discovery (< 8 items)
    const shouldRescan = Boolean(
      fallbackScene && (
        forceRescan ||
        this.dirty ||
        (this.registered.size < 8 && (this.lastScanTime === 0 || now - this.lastScanTime > 2000))
      )
    );

    if (shouldRescan && fallbackScene) {
      this.lastScanTime = now;
      fallbackScene.traverse((node) => {
        if (typeof node.userData.interactable === "string") {
          this.registered.add(node);
        }
      });
      this.dirty = true;
    }

    if (this.dirty) {
      const valid: THREE.Object3D[] = [];
      for (const obj of this.registered) {
        // Retain objects that are still attached to the scene
        let current: THREE.Object3D | null = obj;
        let attached = false;
        while (current) {
          if ((current as THREE.Scene).isScene || current === fallbackScene) {
            attached = true;
            break;
          }
          current = current.parent;
        }
        if (attached || !fallbackScene) {
          valid.push(obj);
        }
      }
      this.cachedRoots = valid;
      this.dirty = false;
    }

    return this.cachedRoots;
  }

  /**
   * Forces the registry to mark its cached root list as dirty.
   */
  invalidate(): void {
    this.dirty = true;
  }

  /**
   * Complete teardown for Archive scene unmount / re-entry.
   */
  clear(): void {
    this.registered.clear();
    this.cachedRoots = [];
    this.dirty = true;
    this.lastScanTime = 0;
  }
}

export const archiveInteractionRegistry = new ArchiveInteractionRegistry();

/**
 * Hook to automatically register an interactable Object3D with the registry on mount.
 */
export function useRegisterInteractable(
  targetRef: RefObject<THREE.Object3D | null>,
  interactableId?: string | null
): void {
  useEffect(() => {
    const object = targetRef.current;
    if (!object || !interactableId) return;
    object.userData.interactable = interactableId;
    const unregister = archiveInteractionRegistry.register(object);
    return () => {
      unregister();
    };
  }, [targetRef, interactableId]);
}
