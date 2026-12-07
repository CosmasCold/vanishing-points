"use client";

import React, { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ArchiveSubsceneLifecycle, type ManagedArchiveSubscene } from "@/lib/archive/archiveSubsceneLifecycle";
import { createNativeProgramLease, prepareNativeGeometry } from "@/lib/engine/nativeProgramLease";
import { observeSubtreeTopology } from "@/lib/engine/trackedTransforms";
import { collectSceneResources, createSceneResourceSnapshot, evictSceneResources, type SceneResourceSnapshot } from "@/lib/sceneDisposer";
import { collectSceneTextures, disposeShadowWarmupResources } from "@/lib/engine/sceneWarmup";
import { archiveLifecycle } from "../room/ArchiveLifecycleStore";
import { archiveInitScheduler } from "../room/ArchiveInitScheduler";
import { compileArchivePrograms, compileArchiveShadowPrograms, getArchiveRenderTarget, initializeArchiveTextures, prepareArchiveProgramBindings, type ShaderReadinessEntry } from "../room/ArchiveShaderWarmup";
import { sanitizeScenePropMaterials } from "../ArchiveRoomBlockout";
import { applyPhysicalMaterialFinish } from "@/components/shared/PhysicalMaterialFinish";
import { ARCHIVE_DEPARTMENT_ROOMS } from "@/lib/archive/archiveDepartmentLayout";
import { ArchiveLightingDependencies } from "./ArchiveLightingDependencies";
import { archiveSubsceneDemand } from "./ArchiveSubsceneDemand";
import type { ArchiveCarrelRepositorySceneProps } from "./ArchiveCarrelRepositoryScene";
import { archiveRendererInstrumentation } from "../diagnostics/ArchiveRendererInstrumentation";
import { PLAYER_EYE_HEIGHT } from "../room/ArchiveRoomShared";
import { archiveMaterialSource } from "../room/ArchiveMaterialSource";

const imports = {
  "carrel-repository": () => import("./ArchiveCarrelRepositoryScene"),
  "east-corridor": () => import("./ArchiveEastCorridorScene"),
  "west-corridor": () => import("./ArchiveWestCorridorScene"),
  stairwell: () => import("./ArchiveStairwellScene"),
  floor2: () => import("./ArchiveFloor2Scene"),
  floor1: () => import("./ArchiveFloor1Scene"),
  basement: () => import("./ArchiveBasementScene"),
  floor4: () => import("./ArchiveFloor4Scene"),
};
const moduleLoads = new Map<ManagedArchiveSubscene, Promise<unknown>>();
function load(id: ManagedArchiveSubscene) {
  let promise = moduleLoads.get(id);
  if (!promise) {
    promise = imports[id](); moduleLoads.set(id, promise);
    promise.catch(() => moduleLoads.delete(id));
  }
  return promise;
}
const Core = React.memo(lazy(imports["carrel-repository"])), East = React.memo(lazy(imports["east-corridor"])), West = React.memo(lazy(imports["west-corridor"])), Stairwell = React.memo(lazy(imports.stairwell)), Floor2 = React.memo(lazy(imports.floor2)), Floor1 = React.memo(lazy(imports.floor1)), Basement = React.memo(lazy(imports.basement)), Floor4 = React.memo(lazy(imports.floor4));
const ids: ManagedArchiveSubscene[] = ["carrel-repository", "east-corridor", "west-corridor", "stairwell", "floor2", "floor1", "basement", "floor4"];

interface MountedRegion {
  root: THREE.Group;
  resources: SceneResourceSnapshot;
  changedAt: number;
  dirty: boolean;
  stop: () => void;
}

function Boundary({ id, attach, children }: { id: ManagedArchiveSubscene; attach: (id: ManagedArchiveSubscene, root: THREE.Group) => () => void; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => attach(id, ref.current!), [id, attach]);
  // Ownership belongs to the manager, including primitive GLTF trees. R3F's
  // automatic recursive disposal must not free a sibling's shared buffers.
  return <group ref={ref} name={`archive-lifecycle-${id}`} userData={{ archiveManagedSubscene: id }} dispose={null}>{children}</group>;
}

export default function ArchiveSubsceneManager({ core, openDoors }: { core: ArchiveCarrelRepositorySceneProps; openDoors: Set<string> }) {
  const { scene, gl, camera } = useThree();
  const [, update] = useState(0);
  const notify = useRef(() => {}); notify.current = () => update(t => t + 1);
  const state = useRef<ArchiveSubsceneLifecycle | null>(null);
  if (!state.current) state.current = new ArchiveSubsceneLifecycle(() => notify.current());
  const model = state.current;
  const regions = useRef(new Map<ManagedArchiveSubscene, MountedRegion>());
  const constructed = useRef(new Set<ManagedArchiveSubscene>());
  const runtime = useRef<{
    alive: boolean; initial: boolean; bank: ArchiveLightingDependencies;
    programs: ReturnType<typeof createNativeProgramLease>; preparing: Map<ManagedArchiveSubscene, Promise<void>>;
    owners: Set<SceneResourceSnapshot>;
    releases: unknown[]; preparations: unknown[]; frames: unknown[]; latePrograms: unknown[]; missedDeadlines: unknown[]; lastFrame: number;
  } | null>(null);
  const currentProps = useRef({ core, openDoors }); currentProps.current = { core, openDoors };

  const attach = React.useCallback((id: ManagedArchiveSubscene, root: THREE.Group) => {
    const region: MountedRegion = { root, resources: createSceneResourceSnapshot(), changedAt: performance.now(), dirty: true, stop: () => {} };
    collectSceneResources(root, region.resources);
    runtime.current?.owners.add(region.resources);
    if (runtime.current?.alive) runtime.current.bank.adopt(id, root, false);
    region.stop = observeSubtreeTopology(root, () => {
      region.dirty = true; region.changedAt = performance.now();
      if (runtime.current?.alive && model.records[id].state !== "Released") runtime.current.bank.adopt(id, root, false);
    }, subtree => collectSceneResources(subtree, region.resources));
    regions.current.set(id, region);
    constructed.current.add(id);
    return () => { collectSceneResources(root, region.resources); region.stop(); if (regions.current.get(id) === region) regions.current.delete(id); };
  }, [model]);

  useLayoutEffect(() => {
    const r = {
      alive: true, initial: false, bank: new ArchiveLightingDependencies(scene),
      programs: createNativeProgramLease(gl), preparing: new Map<ManagedArchiveSubscene, Promise<void>>(),
      owners: new Set([...regions.current.values()].map(region => region.resources)),
      releases: [] as unknown[], preparations: [] as unknown[], frames: [] as unknown[], latePrograms: [] as unknown[], missedDeadlines: [] as unknown[], lastFrame: performance.now(),
    };
    runtime.current = r;
    const stopDrawGate = archiveRendererInstrumentation(gl).drawGate((...args) => {
      const material = args[3] as THREE.Material & { isMeshDepthMaterial?: boolean; isMeshDistanceMaterial?: boolean };
      if (!r.initial || material?.isMeshDepthMaterial || material?.isMeshDistanceMaterial) return true;
      for (let object = args[4] as THREE.Object3D | null; object; object = object.parent) {
        const id = object.userData.archiveManagedSubscene as ManagedArchiveSubscene | undefined;
        if (id) return model.records[id].prepared;
      }
      return true;
    });
    const stopObserver = archiveRendererInstrumentation(gl).subscribe({ afterDraw(event) {
      if (!r.initial || event.programsDelta <= 0) return;
      const object = event.args[4] as THREE.Object3D, material = event.args[3] as THREE.Material;
      const ancestors = []; for (let p: THREE.Object3D | null = object; p; p = p.parent) if (p.name) ancestors.push(p.name);
      r.latePrograms.push({ at: performance.now(), programs: event.programsDelta, durationMs: event.durationMs, object: object.name, material: material.name, ancestors: ancestors.slice(0, 8), tail: gl.info.programs?.at(-1)?.cacheKey?.slice(-220) });
      if (r.latePrograms.length > 256) r.latePrograms.shift();
    } });
    const required = (id: ManagedArchiveSubscene, root: THREE.Object3D) => {
      const names = id === "carrel-repository" ? ["archive-architecture", "archive-carrel-zone", "archive-repository-zone"] :
        id === "east-corridor" ? ["archive-records-room", ...ARCHIVE_DEPARTMENT_ROOMS.east.map(room => `archive-department-room-${room.id}`)] :
        id === "west-corridor" ? ["archive-west-corridor-network-root", ...ARCHIVE_DEPARTMENT_ROOMS.west.map(room => `archive-department-room-${room.id}`)] :
        id === "stairwell" ? ["stairwell-subscene-group", "archive-radiator-stairwell"] :
        id === "floor2" ? ["archive-floor2-zone-root"] :
        id === "floor1" ? ["archive-floor1-zone-root"] :
        id === "basement" ? ["archive-basement-zone-root"] :
        id === "floor4" ? ["archive-floor4-zone-root"] :
        [];
      return names.every(name => Boolean(root.getObjectByName(name)));
    };
    const waitMounted = async (id: ManagedArchiveSubscene, epoch: number) => {
      while (r.alive && model.current(id, epoch)) {
        const region = regions.current.get(id);
        if (region && required(id, region.root) && performance.now() - region.changedAt > 200) return region;
        await new Promise(resolve => setTimeout(resolve, 40));
      }
      return null;
    };
    const prepare = (id: ManagedArchiveSubscene) => {
      const pending = r.preparing.get(id); if (pending) return pending;
      const epoch = model.records[id].epoch;
      const cancelled = () => !r.alive || !model.current(id, epoch);
      const promise = (async () => {
        const region = await waitMounted(id, epoch); if (!region || cancelled()) return;
        const started = performance.now(), programsBefore = gl.info.programs?.length ?? 0;
        const phases: Record<string, number> = {};
        let phaseStart = started;
        const mark = (name: string) => { const now = performance.now(); phases[name] = now - phaseStart; phaseStart = now; };
        model.preparing(id, epoch);
        r.bank.adopt(id, region.root);
        await archiveInitScheduler.schedule(`archive-subscene-${id}-${epoch}-${started}`, `Prepare ${id}`, "high", async () => {
          if (cancelled()) return;
          sanitizeScenePropMaterials(region.root);
          scene.updateWorldMatrix(true, true);
          // Readiness covers the requested connection and any open adjoining
          // room. Closed, opaque rooms retain their native on-demand path;
          // compiling every possible room now would be bulk speculation.
          const compileRoot = new THREE.Group();
          compileRoot.traverse = callback => {
            const walk = (object: THREE.Object3D) => {
              if (id === "east-corridor") {
                if (object.name === "records-room-subscene-group" && !currentProps.current.openDoors.has("RECORDS ROOM")) return;
                const room = ARCHIVE_DEPARTMENT_ROOMS.east.find(room => object.name === `archive-department-room-${room.id}`);
                if (room && !currentProps.current.openDoors.has(room.doorKey)) return;
              }
              if (id === "west-corridor") {
                const room = ARCHIVE_DEPARTMENT_ROOMS.west.find(room => object.name === `archive-department-room-${room.id}`);
                if (room && !currentProps.current.openDoors.has(room.doorKey)) return;
              }
              if ((object as THREE.Mesh).isMesh) {
                const mat = (object as THREE.Mesh).material;
                if (Array.isArray(mat)) mat.forEach(applyPhysicalMaterialFinish);
                else if (mat) applyPhysicalMaterialFinish(mat);
              }
              callback(object); for (const child of object.children) walk(child);
            };
            walk(region.root);
          };
          (scene.userData.archiveLocalShadowsPrepare as ((root: THREE.Object3D, camera: THREE.Camera) => void) | undefined)?.(compileRoot, camera);
          mark("mountAndLighting");
          const registry = (scene.userData.__archiveShaderReadinessRegistry ??= new Map<string, ShaderReadinessEntry>()) as Map<string, ShaderReadinessEntry>;
          await initializeArchiveTextures(gl, collectSceneTextures(compileRoot), cancelled);
          mark("textures");
          if (cancelled()) return;
          const background = r.initial;
          await compileArchivePrograms(
            gl,
            scene,
            camera,
            getArchiveRenderTarget(),
            gl.shadowMap.enabled,
            scene.environment,
            cancelled,
            compileRoot,
            background ? 4 : 40,
            registry,
            background ? 4 : 16,
            background ? 1 : 4,
          );
          mark("programs");
          if (cancelled()) return;
          await compileArchiveShadowPrograms(gl, scene, cancelled, compileRoot, 8,
            scene.userData.__archiveShadowDepthKeys ??= new Set<string>(), scene.userData.__archiveShadowDistKeys ??= new Set<string>());
          mark("shadows");
          if (cancelled()) return;
          await prepareArchiveProgramBindings(gl, cancelled, 8);
          mark("bindings");
          if (cancelled()) return;
          await prepareNativeGeometry(gl, compileRoot, cancelled, 8);
          mark("geometry");
          r.programs.capture();
        });
        if (cancelled()) return;
        collectSceneResources(region.root, region.resources);
        const introduced = r.initial ? (gl.info.programs ?? []).slice(programsBefore).map(program => {
          const receivers: unknown[] = [];
          scene.traverse(object => {
            const mesh = object as THREE.Mesh;
            if (!mesh.material || receivers.length >= 16) return;
            for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
              const bindings = (gl.properties.get(material) as { programs?: Map<string, unknown> }).programs;
              if (!bindings?.has(program.cacheKey)) continue;
              const source = archiveMaterialSource(material) as THREE.MeshStandardMaterial;
              const ancestors = []; for (let p: THREE.Object3D | null = object; p; p = p.parent) if (p.name) ancestors.push(p.name);
              receivers.push({ object: object.name, material: material.name, source: source.uuid, emissive: source.emissive?.getHexString(), ancestors: ancestors.slice(0, 8) });
            }
          });
          return { id: program.id, key: program.cacheKey, receivers };
        }) : [];
        r.preparations.push({ id, epoch, durationMs: performance.now() - started, programsBefore, programsAfter: gl.info.programs?.length ?? 0, phases, introduced });
        model.ready(id, epoch);
      })().catch(error => { model.fail(id, epoch, error); if (!r.initial) throw error; console.error("Archive subscene preparation failed", id, error); })
        .finally(() => { if (r.preparing.get(id) === promise) r.preparing.delete(id); });
      r.preparing.set(id, promise); return promise;
    };
    const request = (id: ManagedArchiveSubscene, active: boolean) => {
      const epoch = model.demand(id, active);
      if (!model.records[id].mounted) {
        const cached = regions.current.get(id);
        if (cached) {
          // Construction is a CPU cache, never a resident rendering workload.
          // Released buffers/maps were actually disposed; preparation uploads
          // them again, without recreating thousands of React/Three objects.
          scene.add(cached.root); r.bank.restore(id);
          cached.changedAt = performance.now(); cached.dirty = true;
          cached.stop = observeSubtreeTopology(cached.root, () => { cached.dirty = true; cached.changedAt = performance.now(); },
            subtree => collectSceneResources(subtree, cached.resources));
          r.owners.add(cached.resources);
          model.loaded(id, epoch);
        } else void load(id).then(() => { if (r.alive) model.loaded(id, epoch); }).catch(error => model.fail(id, epoch, error));
      }
      if (r.initial && !model.records[id].prepared) void prepare(id);
    };
    const release = (id: ManagedArchiveSubscene) => {
      const region = regions.current.get(id); if (!region) return;
      r.programs.capture(); collectSceneResources(region.root, region.resources);
      (scene.userData.archiveLocalShadowsRelease as ((root: THREE.Object3D) => void) | undefined)?.(region.root);
      collectSceneResources(region.root, region.resources);
      r.bank.park(id, region.root);
      // Detach synchronously so live-resource protection excludes this owner.
      region.root.removeFromParent(); region.stop();
      const freed = evictSceneResources(region.resources, scene);
      r.owners.delete(region.resources);
      r.releases.push({ id, at: performance.now(), ...freed, retainedLightingFixtures: r.bank.retainedFixtures });
      model.release(id);
    };
    scene.userData.archiveSubscenesPrepareInitial = async () => {
      await prepare("carrel-repository"); await prepare("east-corridor"); await prepare("west-corridor");
      if (r.alive) { r.initial = true; r.programs.capture(); }
    };
    scene.userData.archiveSubsceneUpdate = () => {
      if (!r.alive) return;
      r.programs.capture();
      if (!r.initial) return;
      const props = currentProps.current;
      const feet = camera.position.clone(); feet.y -= PLAYER_EYE_HEIGHT;
      const demand = archiveSubsceneDemand(camera, props.core.doorOpen, props.openDoors, feet);
      if (ids.includes(demand.occupied as ManagedArchiveSubscene) && !model.records[demand.occupied as ManagedArchiveSubscene].prepared) {
        r.missedDeadlines.push({ at: performance.now(), occupied: demand.occupied });
        if (r.missedDeadlines.length > 128) r.missedDeadlines.shift();
      }
      for (const id of ids) {
        if (demand[id]) request(id, demand.occupied === id);
        else { model.undemand(id); if (model.canRelease(id)) release(id); }
      }
    };
    const diagnostics = {
      snapshot: () => Object.fromEntries(Object.entries(model.snapshot()).map(([id, record]) => [id, {
        ...record, sceneAttached: regions.current.get(id as ManagedArchiveSubscene)?.root.parent === scene,
        constructionCached: constructed.current.has(id as ManagedArchiveSubscene),
      }])), events: model.events,
      preparations: r.preparations, releases: r.releases, frames: r.frames,
      latePrograms: r.latePrograms, missedDeadlines: r.missedDeadlines,
      resources: () => ({ geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs?.length, retainedLightingFixtures: r.bank.retainedFixtures }),
    };
    (window as unknown as { __archiveSubscenes?: typeof diagnostics }).__archiveSubscenes = diagnostics;
    request("carrel-repository", true); request("east-corridor", false); request("west-corridor", false);
    return () => {
      r.alive = false;
      stopDrawGate();
      stopObserver();
      delete scene.userData.archiveSubscenesPrepareInitial; delete scene.userData.archiveSubsceneUpdate;
      const host = window as unknown as { __archiveSubscenes?: typeof diagnostics };
      if (host.__archiveSubscenes === diagnostics) delete host.__archiveSubscenes;
      // Strict Mode immediately reattaches the same generation. Do not evict it.
      setTimeout(() => {
        if (runtime.current !== r || !r.alive) {
          r.bank.dispose();
          for (const owner of r.owners) evictSceneResources(owner, scene);
          r.owners.clear();
          if (runtime.current === r) disposeShadowWarmupResources(gl);
          r.programs.release();
        }
      }, 0);
    };
  }, [scene, gl, camera, model]);

  useFrame(() => {
    const r = runtime.current; if (!r?.alive) return;
    (scene.userData.archiveSubsceneUpdate as (() => void) | undefined)?.();
    for (const [id, region] of regions.current) {
      if (region.dirty) { collectSceneResources(region.root, region.resources); region.dirty = false; }
    }
    const now = performance.now();
    if (r.initial) {
      r.frames.push({ at: now, frameMs: now - r.lastFrame, programs: gl.info.programs?.length, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures,
        heap: (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize });
      if (r.frames.length > 1800) r.frames.shift();
    }
    r.lastFrame = now;
  });

  return <>
    {(model.records["carrel-repository"].mounted || constructed.current.has("carrel-repository")) && <Suspense fallback={null}><Boundary id="carrel-repository" attach={attach}><Core {...core} /></Boundary></Suspense>}
    {(model.records["east-corridor"].mounted || constructed.current.has("east-corridor")) && <Suspense fallback={null}><Boundary id="east-corridor" attach={attach}><East /></Boundary></Suspense>}
    {(model.records["west-corridor"].mounted || constructed.current.has("west-corridor")) && <Suspense fallback={null}><Boundary id="west-corridor" attach={attach}><West /></Boundary></Suspense>}
    {(model.records.stairwell.mounted || constructed.current.has("stairwell")) && <Suspense fallback={null}><Boundary id="stairwell" attach={attach}><Stairwell /></Boundary></Suspense>}
    {(model.records.floor2.mounted || constructed.current.has("floor2")) && <Suspense fallback={null}><Boundary id="floor2" attach={attach}><Floor2 openDoors={openDoors} /></Boundary></Suspense>}
    {(model.records.floor1.mounted || constructed.current.has("floor1")) && <Suspense fallback={null}><Boundary id="floor1" attach={attach}><Floor1 openDoors={openDoors} /></Boundary></Suspense>}
    {(model.records.basement.mounted || constructed.current.has("basement")) && <Suspense fallback={null}><Boundary id="basement" attach={attach}><Basement openDoors={openDoors} /></Boundary></Suspense>}
    {(model.records.floor4.mounted || constructed.current.has("floor4")) && <Suspense fallback={null}><Boundary id="floor4" attach={attach}><Floor4 openDoors={openDoors} /></Boundary></Suspense>}
  </>;
}
