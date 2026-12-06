"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { stepPhysicalMotion, type PhysicalMotionState } from '@/lib/cinematics/physicalMotion';
import { repositoryHybridMaterial } from './RepositoryHybridMaterials';
import { registerShadowLight, triggerShadowUpdate, invalidateMovingShadowCaster } from '@/hooks/useShadowOptimization';
import { useArchivePendantResponse } from '../room/ArchivePendantResponse';
import { prototypeArtifactEndpoint } from './RepositoryPrototypeArtifacts';
import { batchStaticArchiveMeshes } from '../room/ArchiveMaterialBatch';
import { bindRepositoryIrradiance, type RepositoryIrradianceSample } from './RepositoryIrradianceProbes';
import { drawStandbyPlate } from '../room/ArchiveCrtTerminal';
import { archiveTerminalForInteractable } from '@/lib/archive/terminals/archiveTerminals';
import { useExpeditionStore } from '@/lib/expedition/store';
import { normalizeRepositoryMaterialUv, repositoryUvCoordinateSignature } from './RepositoryMaterialUv';

interface Fixture { id: string; name: string; type: string; intensity: number; color: [number,number,number]; position: [number,number,number]; target?: [number,number,number]; distance: number; angle?: number; penumbra?: number; dynamic: boolean; fill: boolean; runtimeKey: boolean; }
interface Bake { irradianceSH: number[][]; irradianceProbes?: RepositoryIrradianceSample[]; }
interface Manifest { lights: Fixture[]; meshes: { id: string; castShadow: boolean; receiveShadow: boolean }[]; liveOverlays: { id: string; material: object; renderOrder: number }[]; }

function PendantResponse({ root, light, intensity, carrel }: { root: THREE.Object3D; light: React.RefObject<THREE.SpotLight | null>; intensity: number; carrel: boolean }) {
  const lamp = root.getObjectByName(carrel ? 'archive-ceiling-fixture-practical' : 'repository-ceiling-lamp');
  if (!lamp) throw new Error('Authored ceiling fixture missing');
  useArchivePendantResponse(lamp, light, intensity, 1.9);
  return null;
}

function FixtureLight({ fixture, lampOn, uvOn, root }: { fixture: Fixture; lampOn: boolean; uvOn: boolean; root: THREE.Object3D }) {
  const ref = useRef<THREE.SpotLight>(null);
  const { gl } = useThree();
  const target = useMemo(() => {
    const object = new THREE.Object3D(); object.position.fromArray(fixture.target ?? [0,0,10]); return object;
  }, [fixture]);
  const uv = /uv/.test(fixture.name), task = fixture.dynamic && !uv;
  const intensity = uv ? (uvOn ? 2.2 : 0) : task ? (lampOn ? fixture.intensity : 0) : fixture.intensity;
  const color = new THREE.Color().fromArray(fixture.color);
  useLayoutEffect(() => ref.current?.castShadow ? registerShadowLight(ref.current) : undefined, []);
  useLayoutEffect(() => { if (ref.current?.castShadow) triggerShadowUpdate(gl, ref.current); }, [gl, intensity]);
  if (fixture.type === 'SpotLight') return <>
    <primitive object={target} />
    <spotLight ref={ref} name={`hybrid:${fixture.name || fixture.id}`} position={fixture.position} target={target} color={color}
      intensity={intensity} angle={fixture.angle} penumbra={fixture.penumbra} distance={fixture.distance} decay={2}
      castShadow={fixture.runtimeKey || task} shadow-mapSize={[2048,2048]}
      shadow-camera-near={0.05} shadow-camera-far={fixture.distance} shadow-bias={-0.0001} shadow-normalBias={0.01} />
    {fixture.runtimeKey && <PendantResponse root={root} light={ref} intensity={fixture.intensity} carrel={/carrel/.test(fixture.name)} />}
  </>;
  return <pointLight name={`hybrid:${fixture.name || fixture.id}`} position={fixture.position} color={color}
    intensity={intensity} distance={fixture.distance} decay={2} />;
}

export default function RepositoryHybridScene({ doors, connected = false, doorStates }: { doors: boolean; connected?: boolean; doorStates?: { carrel: boolean; east: boolean; west: boolean } }) {
  const endpoint = prototypeArtifactEndpoint(connected);
  const gltf = useGLTF(endpoint + (connected ? 'baked-shipping.glb' : 'baked.glb'));
  const atlas = useLoader(EXRLoader, endpoint + 'lightmap.exr');
  const reflections = useLoader(EXRLoader, (connected ? ['reflection.exr','reflection-carrel.exr','reflection-corridor.exr','reflection-west.exr'] : ['reflection.exr']).map(name => endpoint + name));
  const { scene, gl } = useThree();
  const documents = useLoader(THREE.FileLoader, [endpoint + 'manifest.json', endpoint + 'bake-report.json']);
  const manifest: Manifest = useMemo(() => JSON.parse(String(documents[0])), [documents]);
  const bake: Bake = useMemo(() => JSON.parse(String(documents[1])), [documents]);
  const [lampOn, setLampOn] = useState(true), [carrelLampOn, setCarrelLampOn] = useState(true), [uvOn, setUVOn] = useState(false);
  useEffect(() => {
    const carrel = () => setCarrelLampOn(value => !value), repository = () => setLampOn(value => !value), uv = () => setUVOn(value => !value);
    window.addEventListener('archive:toggle-lamp', carrel); window.addEventListener('repository:toggle-desk-lamp', repository); window.addEventListener('repository:toggle-uv', uv);
    return () => { window.removeEventListener('archive:toggle-lamp', carrel); window.removeEventListener('repository:toggle-desk-lamp', repository); window.removeEventListener('repository:toggle-uv', uv); };
  }, []);
  const hinges = useRef<Array<{ object: THREE.Object3D; portal: 'carrel' | 'east' | 'west'; closed: THREE.Quaternion; axis: THREE.Vector3; sign: number; motion: PhysicalMotionState }>>([]);
  const probe = useMemo(() => { const light = new THREE.LightProbe(); light.sh.fromArray(bake.irradianceSH.flat()); return light; }, [bake]);
  const object = useMemo(() => {
    const options = new URLSearchParams(window.location.search);
    const sharedFamily = connected && options.get('families') !== '0';
    const experiment = { physicalFamily: sharedFamily && options.get('physicalFamily') !== '0', singlePass: sharedFamily && options.get('singlePass') !== '0', agedWoodFamily: sharedFamily && options.get('woodFamily') !== '0' };
    const root = gltf.scene.clone(true);
    root.name = 'repository-baked-scene';
    root.updateWorldMatrix(true, true);
    for (const texture of reflections) texture.mapping = THREE.EquirectangularReflectionMapping;
    atlas.colorSpace = THREE.LinearSRGBColorSpace;
    // glTF reverses Blender's V coordinate; EXR pixel storage stays bottom-up.
    atlas.flipY = true;
    atlas.minFilter = atlas.magFilter = THREE.LinearFilter;
    atlas.generateMipmaps = false;
    const channels = new Map<number, THREE.Texture>(), materials = new Map<string, THREE.Material>();
    root.traverse(node => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const metadata = manifest.meshes.find(item => item.id === mesh.userData.prototypeId || item.id === mesh.name);
      mesh.castShadow = metadata?.castShadow ?? false;
      mesh.receiveShadow = metadata?.receiveShadow ?? true;
      const overlay = manifest.liveOverlays.find(item => item.id === mesh.userData.prototypeId || item.id === mesh.name);
      if (overlay) {
        const loader = new THREE.MaterialLoader();
        const serialized = overlay.material as THREE.MaterialJSON & { uniforms?: Record<string, { value: string }> };
        if (serialized.uniforms?.uDisplay) {
          // ShaderMaterial JSON records sampler UUIDs, not the live canvas.
          // Reuse the authored standby drawing instead of exporting a blank CRT.
          const terminal = archiveTerminalForInteractable('archive-terminal');
          if (!terminal) throw new Error('Carrel terminal definition missing');
          const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 768;
          drawStandbyPlate(canvas, terminal, useExpeditionStore.getState().records.length);
          const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
          loader.setTextures({ [serialized.uniforms.uDisplay.value]: texture });
        }
        mesh.material = loader.parse(serialized);
        mesh.renderOrder = overlay.renderOrder;
        return;
      }
      const baked = Boolean(mesh.userData.prototypeLightmap), channel = Number(mesh.userData.prototypeLightmapChannel ?? 1);
      const position = mesh.getWorldPosition(new THREE.Vector3());
      const reflectionIndex = !connected ? 0 : position.x > 4.4 ? 2 : position.x < -4.4 ? 3 : position.z < 6 ? 1 : 0;
      let lightMap: THREE.Texture | null = null;
      if (baked) {
        if (!mesh.geometry.getAttribute(channel === 0 ? 'uv' : `uv${channel}`)) throw new Error(`Baked UV missing on ${mesh.name}`);
        if (channel !== 1) {
          mesh.geometry = mesh.geometry.clone();
          const authoredUV1 = mesh.geometry.getAttribute('uv1');
          mesh.geometry.setAttribute('uv1', mesh.geometry.getAttribute(`uv${channel}`));
          if (authoredUV1) mesh.geometry.setAttribute(`uv${channel}`, authoredUV1);
        }
        if (!channels.has(1)) { const texture = atlas.clone(); texture.channel = 1; texture.needsUpdate = true; channels.set(1, texture); }
        lightMap = channels.get(1)!;
      }
      const convert = (source: THREE.Material) => {
        const layout = sharedFamily ? repositoryUvCoordinateSignature(mesh, source, baked ? channel : null) : '';
        const key = `${source.uuid}:${baked ? channel : connected ? mesh.uuid : 'probe'}:env${reflectionIndex}:${layout}`;
        if (!materials.has(key)) {
          const material = repositoryHybridMaterial(source, lightMap, channel, connected, sharedFamily, experiment);
          if (connected && material instanceof THREE.MeshStandardMaterial) material.envMap = reflections[reflectionIndex];
          if (connected && (sharedFamily || !baked)) bindRepositoryIrradiance(material, mesh, bake.irradianceProbes ?? [], sharedFamily);
          materials.set(key, material);
        }
        return materials.get(key)!;
      };
      const sourceMaterial = mesh.material;
      mesh.material = Array.isArray(sourceMaterial) ? sourceMaterial.map(convert) : convert(sourceMaterial);
      if (sharedFamily && !Array.isArray(sourceMaterial) && !Array.isArray(mesh.material)) normalizeRepositoryMaterialUv(mesh, sourceMaterial, mesh.material, baked ? channel : null);
      if (sharedFamily && !mesh.geometry.getAttribute('uv1')) {
        mesh.geometry = mesh.geometry.clone();
        mesh.geometry.setAttribute('uv1', mesh.geometry.getAttribute('uv') ?? new THREE.BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count * 2), 2));
      }
    });
    root.traverse(node => {
      if (node.userData.originalName === 'Object_4' || node.userData.originalName === 'door') node.name = node.userData.originalName;
      if (node.name === 'archive-carrel-doorway-assembly') node.userData.archiveZoneIndependent = true;
      const interactionIds: Record<string, string> = { 'archive-desk-lamp': 'desk-lamp', 'repository-examination-lamp': 'repository-desk-lamp', 'repository-uv-wall-lamp': 'repository-uv-lamp' };
      if (interactionIds[node.name]) node.userData.interactable = interactionIds[node.name];
    });
    root.updateWorldMatrix(true,true);
    const colliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number }> = [];
    root.traverse(node => {
      if (!/^(repository-bookshelf-|repository-reel-desk$|repository-examination-desk$|reel-chair-group$|exam-chair-group$)/.test(node.name)) return;
      const box = new THREE.Box3().setFromObject(node);
      if (!box.isEmpty()) colliders.push({ minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, minY: box.min.y, maxY: box.max.y });
    });
    root.userData.prototypeColliders = colliders;
    if (connected && new URLSearchParams(window.location.search).get('batching') !== '0') {
      // The production batcher copies every vertex attribute and keeps material
      // identity, UV layout and shadow flags in its compatibility buckets.
      // Do not combine zones or movable/switchable receivers.
      const moving: THREE.Object3D[] = [];
      root.traverse(node => {
        if (node.name === 'archive-carrel-doorway-assembly') node.userData.archiveZoneIndependent = true;
        if (node.userData.dynamic || node.userData.archiveZoneIndependent || /EntranceDoor|repository-camera|repository-shelf-prop-|ceiling-lamp|ceiling-fixture/.test(node.name)) moving.push(node);
      });
      for (const name of ['archive-architecture-root','archive-carrel-zone-root','archive-repository-zone-root','corridor-shell-subscene-group','west-corridor-shell-subscene-group']) {
        const zone = root.getObjectByName(name);
        if (zone) batchStaticArchiveMeshes(zone, `hybrid-batch:${name}`, moving);
      }
    }
    return root;
  }, [gltf, atlas, manifest, bake, connected, reflections]);

  useEffect(() => {
    hinges.current = [];
    object.traverse(node => {
      const carrel = node.name === 'door' && Math.abs(node.getWorldPosition(new THREE.Vector3()).x) < 2 && Math.abs(node.getWorldPosition(new THREE.Vector3()).z - 6) < 1;
      if (!carrel && !/^EntranceDoor(Left|Right)(?:[_.]?\d+)?$/.test(node.name)) return;
      const world = node.getWorldQuaternion(new THREE.Quaternion());
      hinges.current.push({ object: node, portal: carrel ? 'carrel' : node.getWorldPosition(new THREE.Vector3()).x > 0 ? 'east' : 'west', closed: node.quaternion.clone(), axis: new THREE.Vector3(0,1,0).applyQuaternion(world.invert()),
        sign: carrel || /Left/.test(node.name) ? -1 : 1, motion: { value: 0, velocity: 0 } });
    });
    const bridge = scene.userData.repositoryHybrid = {
      setLamp: setLampOn, setCarrelLamp: setCarrelLampOn, setUV: setUVOn,
      moveObject: (name: string, delta: [number,number,number]) => {
        const item = object.getObjectByName(name);
        if (!item || !(name.startsWith('repository-shelf-prop-') || name === 'repository-camera')) throw new Error(`Unknown movable authored object: ${name}`);
        let bakedReceiver = false;
        item.traverse(node => { if (node.userData.prototypeLightmap) bakedReceiver = true; });
        if (bakedReceiver) throw new Error(`Static receiver is not movable: ${name}`);
        const world = item.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3().fromArray(delta));
        item.position.copy(item.parent ? item.parent.worldToLocal(world) : world); item.updateWorldMatrix(true,true);
        invalidateMovingShadowCaster(item, gl);
      },
      dynamicObjects: [] as string[],
    };
    object.traverse(node => {
      if (!(node.name.startsWith('repository-shelf-prop-') || node.name === 'repository-camera')) return;
      let bakedReceiver = false;
      node.traverse(child => { if (child.userData.prototypeLightmap) bakedReceiver = true; });
      if (!bakedReceiver) bridge.dynamicObjects.push(node.name);
    });
    return () => { delete scene.userData.repositoryHybrid; };
  }, [object, scene, gl]);
  useFrame((_, delta) => {
    for (const hinge of hinges.current) {
      const before = hinge.motion.value;
      stepPhysicalMotion(hinge.motion, (connected ? doorStates?.[hinge.portal] : doors) ? hinge.sign * Math.PI * 0.48 : 0, delta, 7);
      hinge.object.quaternion.copy(hinge.closed).multiply(new THREE.Quaternion().setFromAxisAngle(hinge.axis, hinge.motion.value));
      if (Math.abs(before - hinge.motion.value) > 0.00001) invalidateMovingShadowCaster(hinge.object, gl);
    }
  });
  useEffect(() => {
    const housing = object.getObjectByName('repository-uv-wall-lamp');
    housing?.traverse(node => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const pbr = material as THREE.MeshStandardMaterial;
        if (pbr.emissive?.b > 0.2 && pbr.emissive.b > pbr.emissive.r * 1.5) pbr.emissiveIntensity = uvOn ? 0.35 : 0;
      }
    });
  }, [object, uvOn]);
  const lights = manifest.lights.filter(fixture => !fixture.fill && (fixture.dynamic || (fixture.runtimeKey && fixture.intensity > 0) || (!connected && fixture.distance < 1)));
  return <>
    <primitive object={object} />
    <primitive object={probe} />
    {lights.map(fixture => <FixtureLight key={fixture.id} fixture={fixture} lampOn={fixture.name.startsWith('archive:') ? carrelLampOn : lampOn} uvOn={uvOn} root={object} />)}
    {manifest && bake && <group name="repository-hybrid-ready" />}
  </>;
}
