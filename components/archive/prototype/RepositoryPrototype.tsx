"use client";

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { installArchiveLocalShadows } from '../room/ArchiveLocalShadows';
import { TerrainLocomotion, type TerrainWalkerHandle } from '@/components/shared/TerrainLocomotion';
import { createEnvironmentAdapter } from '@/components/shared/EnvironmentAdapter';
import { FlashlightRig } from '@/components/shared/FlashlightRig';
import SharedPostProcessing from '@/components/shared/SharedPostProcessing';
import { ArchivePerfCollector } from '../diagnostics/ArchivePerfCollector';
import { ArchiveSteadyStateRecorder } from '../diagnostics/ArchiveSteadyStateRecorder';
import { applyShadowOptimization, releaseShadowOptimization, stepArchiveStaticShadows } from '@/hooks/useShadowOptimization';
import { useFlashlightToggle } from '@/components/shared/useFlashlightToggle';
import type { TerrainCollider } from '@/components/shared/terrainCollision';
import { prototypeArtifactEndpoint } from './RepositoryPrototypeArtifacts';
import { expandPrototypeInstances } from './RepositoryExportInstances';
import { createArchiveZoneCullingState, disposeArchiveZoneCulling, updateArchiveZoneCulling } from '../room/ArchiveZoneCulling';
import { CARREL_DOOR_APERTURE } from '@/lib/archive/spatialHierarchy';
import { ARCHIVE_TRAVERSAL_REGIONS } from '@/lib/archive/archiveTraversalSurfaces';
import { archiveInteractionRegistry } from '../room/ArchiveInteractionRegistry';

const SourceRepository = lazy(() => import('./RepositorySourceScene'));
const HybridRepository = lazy(() => import('./RepositoryHybridScene'));

type Mode = 'source' | 'current' | 'hybrid';

function Stage({ mode, connected }: { mode: Mode; connected: boolean }) {
  const endpoint = prototypeArtifactEndpoint(connected);
  const { gl, scene, camera } = useThree();
  const player = useRef<TerrainWalkerHandle | null>(null);
  const [doors, setDoors] = useState(false);
  const [doorStates, setDoorStates] = useState({ carrel: false, east: false, west: false });
  const doorRef = useRef(doorStates); doorRef.current = doorStates;
  const culling = useMemo(() => createArchiveZoneCullingState(false), []);
  useEffect(() => () => disposeArchiveZoneCulling(culling), [culling]);
  const [mounted, setMounted] = useState(false);
  const flashlight = useFlashlightToggle(false, true);
  const colliders = useRef<TerrainCollider[]>([]);
  const collisionRoot = useRef<THREE.Object3D | null>(null);
  const config = useMemo(() => createEnvironmentAdapter({
    caseId: 'archive-repository-prototype', spawn: { x: 0, z: connected ? 3.8 : 7.6, yaw: Math.PI },
    floorHeight: () => 0,
    colliders: colliders.current,
    bounds: connected ? { minX: -22.6, maxX: 22.6, minZ: -1.55, maxZ: 19.18, minY: -1 } : { minX: -4.12, maxX: 4.12, minZ: 6.05, maxZ: 13.55, minY: -1 },
    surfaces: connected ? ARCHIVE_TRAVERSAL_REGIONS : undefined,
    // Existing Archive room/corridor occupancy limits, delivered to the shared
    // controller. Closed department/stair portals bound this prototype.
    canOccupy: connected ? (x, z) => {
      const d = doorRef.current;
      if (Math.abs(x) <= 3.15 && z >= -1.55 && z <= 5.85) return true;
      if (Math.abs(x) <= 4.15 && z >= 6.05 && z <= 13.5) return true;
      if (d.carrel && Math.abs(x) <= 0.65 && z >= 5.85 && z <= 6.05) return true;
      if (d.east && x >= 4.15 && x <= 4.4 && z >= 8.95 && z <= 11.45) return true;
      if (d.west && x <= -4.15 && x >= -4.4 && z >= 8.55 && z <= 11.05) return true;
      if (x >= 4.4 && x <= 22.6 && z >= 8.95 && z <= 11.45) return true;
      if (x <= -4.4 && x >= -22.6 && z >= 8.55 && z <= 11.05) return true;
      return Math.abs(x) >= 20.68 && Math.abs(x) <= 22.6 && z >= 1.2 && z <= 18.8;
    } : undefined,
  }), [connected]);
  const interaction = () => {
    const position = camera.position, direction = camera.getWorldDirection(new THREE.Vector3());
    const portals = [{ id: 'carrel' as const, point: new THREE.Vector3(CARREL_DOOR_APERTURE.centerX, position.y, 6) },
      { id: 'east' as const, point: new THREE.Vector3(4.46, position.y, 10.2) },
      { id: 'west' as const, point: new THREE.Vector3(-4.46, position.y, 9.8) }];
    return portals.find(portal => { const delta = portal.point.sub(position); return delta.length() < 2.2 && delta.normalize().dot(direction) > 0.6; })?.id;
  };
  const useFixture = () => {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(), camera); ray.far = 2.4;
    const roots = archiveInteractionRegistry.getRoots(scene).filter(root => {
      for (let node: THREE.Object3D | null = root; node; node = node.parent) if (!node.visible) return false;
      return true;
    });
    const hit = ray.intersectObjects(roots, true)[0];
    for (let node: THREE.Object3D | null = hit?.object ?? null; node; node = node.parent) {
      const id = node.userData.interactable;
      const event = id === 'desk-lamp' ? 'archive:toggle-lamp' : id === 'repository-desk-lamp' ? 'repository:toggle-desk-lamp' : id === 'repository-uv-lamp' ? 'repository:toggle-uv' : null;
      if (event) { window.dispatchEvent(new Event(event)); return; }
    }
  };

  useEffect(() => {
    const debug = window as unknown as Record<string, unknown>;
    debug.__archiveGl = gl; debug.__archiveScene = scene; debug.__archiveThree = THREE;
    debug.__archiveReady = false;
    debug.__archiveCameraControls = {
      getPosition: () => { const pose = player.current?.getPose(); return pose ? { x: pose.x, y: pose.y, z: pose.z } : camera.position.clone(); },
      getCamera: () => camera,
      getYaw: () => player.current?.getPose().yaw ?? 0,
      getPitch: () => player.current?.getPose().pitch ?? 0,
      getInteractionState: () => ({ seated: false, inspecting: false, transition: 'none', terminal: 'idle' }),
      getCurrentInteractable: () => { const id = interaction(); return connected && id && !doorRef.current[id] ? `prototype-door-${id}` : null; },
      teleport: (x: number, _y: number, z: number, yaw: number, pitch: number) => player.current?.setPose(x, z, yaw, pitch, 0, 0),
    };
    debug.__repositoryPrototype = {
      mode, connected, setDoors: (value: boolean) => { setDoors(value); setDoorStates({ carrel: value, east: value, west: value }); },
      stats: () => {
        let meshes = 0, triangles = 0, lights = 0; const materials = new Set(), textures = new Set<THREE.Texture>(), geometry = new Set<THREE.BufferGeometry>();
        scene.traverse(object => {
          const mesh = object as THREE.Mesh;
          if (mesh.isMesh) {
            meshes++; triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position?.count ?? 0) / 3;
            geometry.add(mesh.geometry);
            for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
              materials.add(material);
              for (const value of Object.values(material)) if ((value as THREE.Texture)?.isTexture) textures.add(value as THREE.Texture);
            }
          }
          if ((object as THREE.Light).isLight && (object as THREE.Light).intensity > 0) lights++;
        });
        const sources = new Set<object>(); let textureBytes = 0, geometryBytes = 0;
        for (const texture of textures) {
          if (sources.has(texture.source)) continue;
          sources.add(texture.source);
          const image = texture.image as {width?: number; height?: number; data?: ArrayLike<number> & {BYTES_PER_ELEMENT?: number}};
          textureBytes += (image?.width ?? 0) * (image?.height ?? 0) * 4 * (image?.data?.BYTES_PER_ELEMENT ?? 1) * (texture.generateMipmaps ? 4/3 : 1);
        }
        const buffers = new Set<ArrayBufferLike>();
        for (const mesh of geometry) {
          for (const attribute of [...Object.values(mesh.attributes), mesh.index].filter(Boolean)) {
            const buffer = (attribute as THREE.BufferAttribute).array.buffer;
            if (!buffers.has(buffer)) { buffers.add(buffer); geometryBytes += buffer.byteLength; }
          }
        }
        const context = gl.getContext();
        const programs = gl.info.programs?.map(program => ({ id: program.id,
          vertexBytes: context.getShaderSource(program.vertexShader)?.length ?? 0, fragmentBytes: context.getShaderSource(program.fragmentShader)?.length ?? 0 }));
        return { mode, connected, meshes, triangles, lights, materials: materials.size, textures: textures.size, programs: gl.info.programs?.length,
          programSources: programs, estimatedTextureBytes: Math.round(textureBytes), geometryBufferBytes: geometryBytes,
          rendererMemory: gl.info.memory, heapBytes: (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize };
      },
      export: async (includeGeometry = true) => {
        const root = scene.getObjectByName('prototype-repository-source');
        if (!root) throw new Error('Source scene not mounted');
        root.updateWorldMatrix(true, true);
        const originalTargets: Array<THREE.Vector3 | undefined> = [];
        root.traverse(object => { if ((object as THREE.Light).isLight) originalTargets.push((object as THREE.SpotLight).target?.getWorldPosition(new THREE.Vector3())); });
        const exported = root.clone(true), manifest: { meshes: object[]; lights: object[]; liveOverlays: object[] } = { meshes: [], lights: [], liveOverlays: [] };
        expandPrototypeInstances(exported);
        let index = 0, lightIndex = 0;
        exported.traverse(object => {
          const originalName = object.name;
          const ancestry: string[] = []; let parent: THREE.Object3D | null = object;
          while (parent) { ancestry.push(parent.name); parent = parent.parent; }
          const mesh = object as THREE.Mesh, light = object as THREE.PointLight | THREE.SpotLight;
          if (mesh.isMesh) {
            const renderVisible = mesh.visible && (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).some(material => material.visible && !(material.transparent && material.opacity === 0));
            mesh.visible = renderVisible;
            const path = ancestry.join('/');
            const dynamic = /EntranceDoorLeft|EntranceDoorRight|microscope|reel|radio|caliper|camera|gloves|UV|uv-|desk-lamp/i.test(path) || (connected && ancestry.some(name => name === 'door' || /archive-carrel-zone/.test(name)));
            object.name = `receiver_${String(index++).padStart(5, '0')}`;
            const shader = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).find(material => (material as THREE.ShaderMaterial).isShaderMaterial);
            if (shader) manifest.liveOverlays.push({ id: object.name, material: shader.toJSON(), renderOrder: mesh.renderOrder });
            const bounds = new THREE.Box3().setFromObject(object);
            manifest.meshes.push({ id: object.name, originalName, path, dynamic, renderVisible,
              castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow, bounds: { min: bounds.min.toArray(), max: bounds.max.toArray() } });
            // Keep only serializable export metadata; interaction closures stay
            // with the authored live scene and never enter the bake artifact.
            object.userData = { prototypeId: object.name, originalName, dynamic, castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow };
            mesh.geometry = mesh.geometry.clone();
          } else object.userData = {};
          if (light.isLight) {
            const id = `fixture_${String(lightIndex++).padStart(3, '0')}`;
            light.name = id;
            const position = light.getWorldPosition(new THREE.Vector3());
            const target = originalTargets[lightIndex - 1];
            manifest.lights.push({ id, name: originalName, type: light.type, position: position.toArray(), target: target?.toArray(),
              intensity: light.intensity, color: light.color.toArray(), distance: light.distance,
              angle: (light as THREE.SpotLight).angle, penumbra: (light as THREE.SpotLight).penumbra,
              dynamic: /desk|task|uv/i.test(ancestry.join('/')),
              fill: /bounce-|soft-spill|shade-transmission/i.test(originalName),
              runtimeKey: /repository-ceiling-lamp|archive-ceiling-fixture-practical/.test(ancestry.join('/')) && light.type === 'SpotLight' });
          }
        });
        const data = includeGeometry ? await new GLTFExporter().parseAsync(exported, { binary: true, onlyVisible: true, maxTextureSize: 4096 }) : null;
        if (includeGeometry && !(data instanceof ArrayBuffer)) throw new Error('Binary GLTF export failed');
        const uploads: Array<[string, string | ArrayBuffer]> = [['manifest.json', JSON.stringify(manifest)]];
        if (data instanceof ArrayBuffer) uploads.unshift(['source.glb', data]);
        for (const [name, body] of uploads) {
          const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : new Uint8Array(body);
          // Keep binary request events bounded in the existing Chrome MCP/CDP
          // transport as well as in the artifact endpoint.
          for (let offset = 0; offset < bytes.length; offset += 2 * 1024 * 1024) {
            const chunk = bytes.slice(offset, offset + 2 * 1024 * 1024);
            const response = await fetch(endpoint + name + '&offset=' + offset, { method: 'POST', body: chunk });
            if (!response.ok) throw new Error(`Export ${name}: ${response.status}`);
          }
        }
        return { bytes: data instanceof ArrayBuffer ? data.byteLength : null, meshes: manifest.meshes.length, lights: manifest.lights.length, overlays: manifest.liveOverlays.length };
      },
    };
    setMounted(true);
    return () => { for (const key of ['__archiveGl', '__archiveScene', '__archiveThree', '__archiveCameraControls', '__repositoryPrototype', '__archiveReady']) delete debug[key]; };
  }, [gl, scene, camera, mode, connected]);

  useEffect(() => mode === 'current' ? installArchiveLocalShadows(scene, gl) : undefined, [mode, gl, scene]);
  useEffect(() => { applyShadowOptimization(gl, scene); return () => releaseShadowOptimization(gl); }, [gl, scene]);
  useFrame(() => {
    stepArchiveStaticShadows(gl, camera);
    const ready = scene.getObjectByName(mode === 'hybrid' ? 'repository-hybrid-ready' : 'repository-room');
    if (mounted && ready) {
      if (collisionRoot.current !== ready) {
        collisionRoot.current = ready;
        culling.rootRetryAfter.clear();
        colliders.current.length = 0;
        scene.updateMatrixWorld(true);
        const preserved = mode === 'hybrid' ? scene.getObjectByName('repository-baked-scene')?.userData.prototypeColliders as TerrainCollider[] | undefined : undefined;
        if (preserved) colliders.current.push(...preserved);
        else scene.traverse(node => {
          if (!/^(repository-bookshelf-|repository-reel-desk$|repository-examination-desk$|reel-chair-group$|exam-chair-group$)/.test(node.name)) return;
          const box = new THREE.Box3().setFromObject(node);
          if (!box.isEmpty()) colliders.current.push({ minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, minY: box.min.y, maxY: box.max.y });
        });
      }
      (window as unknown as Record<string, unknown>).__archiveReady = true;
    }
    // Resolve newly mounted roots before their first draw. The culler's retry
    // backoff for absent roots must not expose the whole connected export.
    if (connected && mode !== 'source') updateArchiveZoneCulling({ scene, camera, basePos: camera.position, warmingUp: false,
      doorOpen: doorRef.current.carrel, corridorDoorOpen: doorRef.current.east, westCorridorDoorOpen: doorRef.current.west, openDoors: new Set(), culling });
  });

  return <>
    <color attach="background" args={['#090b0e']} />
    <fog attach="fog" args={['#090b0e', 7, 22]} />
    {mode !== 'hybrid' && <><hemisphereLight args={['#e3d3ae', '#4b3e2d', 0.18]} /><ambientLight color="#e1cd9f" intensity={0.062} /></>}
    {connected && mode !== 'hybrid' && <ambientLight color="#E8C58D" intensity={0.28} />}
    <Suspense fallback={null}><Environment files={mode === 'hybrid' ? endpoint + 'reflection.exr' : '/hdri/combination_room_4k.hdr'} environmentIntensity={mode === 'hybrid' ? 1 : 0.18} />
      {mode === 'hybrid' ? <HybridRepository doors={doors} connected={connected} doorStates={doorStates} /> : <SourceRepository doors={doors} connected={connected} doorStates={doorStates} exportMode={mode === 'source'} />}</Suspense>
    <TerrainLocomotion config={config} diagnosticRef={player} onUse={() => { if (!connected) setDoors(value => !value); else { const id = interaction(); if (id) setDoorStates(value => ({ ...value, [id]: !value[id] })); else useFixture(); } }} />
    <FlashlightRig enabled={flashlight} archive waterInteraction={false} showVolumetricBeam />
    <ArchivePerfCollector />
    <ArchiveSteadyStateRecorder />
    <SharedPostProcessing preset="archive" />
  </>;
}

export default function RepositoryPrototype() {
  const [mode] = useState<Mode>(() => (new URLSearchParams(window.location.search).get('mode') ?? 'source') as Mode);
  const [connected] = useState(() => new URLSearchParams(window.location.search).get('connected') === '1');
  return <main style={{ position: 'fixed', inset: 0, background: '#090b0e' }}>
    <Canvas shadows dpr={1} camera={{ position: [0, 1.75, connected ? 3.8 : 7.6], rotation: [0, Math.PI, 0], fov: 55, near: 0.08, far: 100 }}
      gl={{ antialias: false }} onCreated={({ gl }) => { gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.type = THREE.PCFShadowMap; gl.debug.checkShaderErrors = false; }}>
      <Stage mode={mode} connected={connected} />
    </Canvas>
  </main>;
}
