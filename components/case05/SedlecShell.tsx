"use client";
import { markInvestigationComplete, withdrawExpedition } from "@/lib/expedition/manager";

import ControlHints from "@/components/shared/ControlHints";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import { useGameStore } from "@/stores/gameStore";
import { deepDisposeScene } from "@/lib/sceneDisposer";
import { recordEvidenceDiscovery, recordPhysicalInteraction } from "@/lib/investigation/physicalInteraction";
import {
  TerrainLocomotion,
  type TerrainWalkerHandle,
} from "../shared/TerrainLocomotion";
import { ScenePrecompileWarmup } from "../shared/ScenePrecompileWarmup";
import SharedPostProcessing from "../shared/SharedPostProcessing";
import { InvestigatorSurfaceAudio } from "../shared/InvestigatorSurfaceAudio";
import FlashlightRig, {
  DEFAULT_FLASHLIGHT_CONFIG,
} from "../shared/FlashlightRig";
import StElmoRecurringVictorianLamp from "../case01/StElmoRecurringVictorianLamp";
import ErrorBoundary from "../shell/ErrorBoundary";
import { SedlecEnvironment } from "./SedlecEnvironment";
import { SEDLEC_WALKER, RETURN_LAMP, SEDLEC_VIEWPOINTS } from "./sedlecLayout";
import { sedlecSiteHeight } from "./sedlecSurveyData";
import {
  SEDLEC_INVESTIGATION_ANCHORS,
  type SedlecAnchor,
} from "./SedlecInvestigationAnchors";
import styles from "./SedlecShell.module.css";
import {auditSedlecGeometry} from './sedlecGeometryAudit';
function Readiness({
  done,
  walker,
}: {
  done: () => void;
  walker: React.RefObject<TerrainWalkerHandle | null>;
}) {
  const n = useRef(0);
  const views = [
    SEDLEC_VIEWPOINTS.exterior,
    SEDLEC_VIEWPOINTS.chapel,
    SEDLEC_VIEWPOINTS.pyramid,
    SEDLEC_VIEWPOINTS.crest,
    SEDLEC_VIEWPOINTS.chandelier,
    SEDLEC_VIEWPOINTS.altar,
    [-1, -4.2, Math.PI / 2, 0.2] as const,
    [1, 4.2, -Math.PI / 2, 0.2] as const,
    SEDLEC_VIEWPOINTS.arrival,
  ];
  useFrame(() => {
    const frame = n.current++;
    if (frame % 10 === 0 && frame / 10 < views.length) {
      const p = views[frame / 10];
      walker.current?.setPose(p[0], p[1], p[2], p[3]);
    }
    if (frame === views.length * 10 + 4) done();
  });
  return null;
}
function Warmup({ done }: { done: () => void }) {
  const [settled, set] = useState(false);
  useEffect(() => {
    const f = requestAnimationFrame(() => set(true));
    return () => cancelAnimationFrame(f);
  }, []);
  return settled ? (
    <ScenePrecompileWarmup
      environmentKey="case-05"
      freezeStaticMatrices={false}
      onWarmupComplete={done}
    />
  ) : null;
}
function Lifecycle({
  walker,
}: {
  walker: React.RefObject<TerrainWalkerHandle | null>;
}) {
  const { scene, gl, camera } = useThree();
  const stats = useRef({ calls: 0, triangles: 0, cpuSubmitMs: 0 });
  const start = useRef(0);
  const context = gl.getContext() as WebGL2RenderingContext;
  const timer = useRef<{
    extension: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
    active: WebGLQuery | null;
    pending: WebGLQuery[];
    gpuMs: number | null;
  }>({
    extension: context.getExtension("EXT_disjoint_timer_query_webgl2"),
    active: null,
    pending: [],
    gpuMs: null,
  });
  const diagnostics = new URLSearchParams(location.search).has(
    "fieldDiagnostics",
  );
  useFrame(() => {
    gl.info.reset();
    start.current = performance.now();
    const t = timer.current;
    if (diagnostics && t.extension && t.pending.length < 4) {
      const q = context.createQuery();
      if (q) {
        context.beginQuery(t.extension.TIME_ELAPSED_EXT, q);
        t.active = q;
      }
    }
  }, -100);
  useFrame(() => {
    stats.current = {
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      cpuSubmitMs: performance.now() - start.current,
    };
    const t = timer.current;
    if (t.active && t.extension) {
      context.endQuery(t.extension.TIME_ELAPSED_EXT);
      t.pending.push(t.active);
      t.active = null;
    }
    const q = t.pending[0];
    if (
      q &&
      t.extension &&
      context.getQueryParameter(q, context.QUERY_RESULT_AVAILABLE)
    ) {
      if (!context.getParameter(t.extension.GPU_DISJOINT_EXT))
        t.gpuMs = context.getQueryParameter(q, context.QUERY_RESULT) / 1e6;
      context.deleteQuery(q);
      t.pending.shift();
    }
  }, 2);
  useEffect(() => {
    const reset = gl.info.autoReset;
    const sceneTimer=timer.current;
    gl.info.autoReset = false;
    const diag = new URLSearchParams(location.search).has("fieldDiagnostics"),
      w = window as unknown as {
        __sedlec?: unknown;
        __sedlecDisposal?: unknown;
      };
    if (diag)
      w.__sedlec = {
        // An independent photographic camera: does not alter the gameplay
        // camera, projection correction, or locomotion pose. Neutral raw render
        // is intentional for geometry QA; night captures use normal gameplay.
        geometryAudit:()=>auditSedlecGeometry(scene),
        photo: (position: [number,number,number], target: [number,number,number], fov=50, shellOnly=false, mode: 'normal'|'wireframe'|'material'|'backface'|'colliders'|'bounds'='normal') => {
          const photoCamera=new T.PerspectiveCamera(fov,gl.domElement.width/gl.domElement.height,.06,2200);
          photoCamera.position.set(...position);photoCamera.lookAt(...target);photoCamera.updateMatrixWorld();
          const bones=scene.getObjectByName('sedlec-skeletal-installations');
          const furniture=scene.getObjectByName('sedlec-documented-liturgical-furnishings');
          const colliders=scene.getObjectByName('sedlec-flashlight-colliders');
          const hidden=[bones,furniture].filter((o):o is T.Object3D=>Boolean(o));
          const visibility=hidden.map(o=>o.visible),previous=scene.overrideMaterial;
          const prevColliderVis=colliders?.visible??false;
          const lodStates:{object:T.Object3D;visible:boolean}[]=[];
          const drawRanges:{geometry:T.BufferGeometry;start:number;count:number}[]=[];
          const matSwaps:{mesh:T.Mesh;mat:T.Material|T.Material[]}[]=[];
          const tempDisposables:(T.Material|T.BufferGeometry)[]=[];
          const tempObjects:T.Object3D[]=[];
          const clay=shellOnly?new T.MeshStandardMaterial({color:'#b9b7ad',roughness:1,side:T.DoubleSide}):null;
          try {
            if(shellOnly){hidden.forEach(o=>o.visible=false);scene.overrideMaterial=clay;}
            else if(bones)bones.visible=!(position[1]>5.6&&position[0]>-7&&position[0]<11.4&&Math.abs(position[2])<4.5);
            if(mode==='wireframe'){
              const wf=new T.MeshBasicMaterial({color:'#e5f0ff',wireframe:true});
              tempDisposables.push(wf);
              scene.overrideMaterial=wf;
            }else if(mode==='backface'){
              const bf=new T.ShaderMaterial({
                side:T.DoubleSide,
                vertexShader:`void main(){vec4 p=vec4(position,1.0);
                  #ifdef USE_INSTANCING
                  p=instanceMatrix*p;
                  #endif
                  gl_Position=projectionMatrix*modelViewMatrix*p;}`,
                fragmentShader:`void main(){gl_FragColor=gl_FrontFacing?vec4(0.18,0.68,0.35,1.0):vec4(0.92,0.16,0.18,1.0);}`,
              });
              tempDisposables.push(bf);
              scene.overrideMaterial=bf;
            }else if(mode==='material'){
              const palette=['#e65c5c','#5ca3e6','#68c76c','#e6c25c','#b068e6','#5ce6d0','#e68b5c','#e65ca8','#9be65c','#7080d6'];
              const byMat=new Map<string,T.MeshBasicMaterial>();
              scene.traverse(o=>{
                if(!(o instanceof T.Mesh)||!o.visible)return;
                const orig=o.material;
                const key=Array.isArray(orig)?orig.map(m=>m.uuid).join(','):orig.uuid;
                let flat=byMat.get(key);
                if(!flat){flat=new T.MeshBasicMaterial({color:palette[byMat.size%palette.length],side:T.DoubleSide});byMat.set(key,flat);tempDisposables.push(flat);}
                matSwaps.push({mesh:o,mat:orig});
                o.material=flat;
              });
            }else if(mode==='colliders'&&colliders){
              colliders.visible=true;
              const colMat=new T.MeshBasicMaterial({color:'#ff4444',wireframe:true,transparent:true,opacity:0.8});
              tempDisposables.push(colMat);
              colliders.traverse(o=>{if(o instanceof T.Mesh){matSwaps.push({mesh:o,mat:o.material});o.material=colMat;}});
            }else if(mode==='bounds'){
              const env=scene.getObjectByName('sedlec-reconstructed-environment');
              env?.traverse(o=>{
                if(!(o instanceof T.Mesh)||!o.visible||o.parent?.name==='sedlec-flashlight-colliders')return;
                const helper=new T.BoxHelper(o,0x33ddff);
                scene.add(helper);tempObjects.push(helper);
              });
            }
            scene.traverse(o=>{
              if(o instanceof T.Mesh&&typeof o.userData.sedlecLowerVertexCount==='number'){
                const [x,y,z]=position,inLower=y<4.8&&x>-10.45&&x<10.45&&Math.abs(z)<10.45;
                drawRanges.push({geometry:o.geometry,...o.geometry.drawRange});
                o.geometry.setDrawRange(0,inLower?o.userData.sedlecLowerVertexCount:Infinity);
              }
              const furnishingLevel=o.userData.sedlecFurnishingLevel;
              if(furnishingLevel){
                lodStates.push({object:o,visible:o.visible});
                const [x,y,z]=position;
                const inLower=y<4.8&&x>-10.45&&x<10.45&&Math.abs(z)<10.45;
                const inUpper=y>5.6&&x>-7&&x<11.4&&Math.abs(z)<(x>4.35?3.9:4.5);
                o.visible=furnishingLevel==='upper'?!inLower:!inUpper;
              }
              const centre=o.userData.sedlecLodCenter as [number,number,number]|undefined;
              if(!centre)return;
              const d=photoCamera.position.distanceTo(new T.Vector3(...centre))-(o.userData.sedlecLodRadius as number);
              const level=o.children.length===1?0:d<(o.userData.sedlecLodHighDistance??.65)?0:d<5.5?1:2;
              o.children.forEach((child,i)=>{lodStates.push({object:child,visible:child.visible});child.visible=i===level;});
            });
            gl.info.reset();gl.render(scene,photoCamera);
            return {image:gl.domElement.toDataURL('image/png'),calls:gl.info.render.calls,triangles:gl.info.render.triangles};
          } finally {
            hidden.forEach((o,i)=>o.visible=visibility[i]);scene.overrideMaterial=previous;clay?.dispose();
            if(colliders)colliders.visible=prevColliderVis;
            matSwaps.forEach(s=>s.mesh.material=s.mat);
            tempObjects.forEach(o=>{scene.remove(o);if('dispose' in o&&typeof (o as {dispose:()=>void}).dispose==='function')(o as {dispose:()=>void}).dispose();});
            tempDisposables.forEach(d=>d.dispose());
            lodStates.forEach(s=>s.object.visible=s.visible);
            drawRanges.forEach(s=>s.geometry.setDrawRange(s.start,s.count));
          }
        },
        orthoPhoto: (position: [number,number,number], target: [number,number,number], halfHeight=5.5) => {
          const aspect=gl.domElement.width/gl.domElement.height;
          const halfW=halfHeight*aspect;
          const orthoCam=new T.OrthographicCamera(-halfW,halfW,halfHeight,-halfHeight,0.1,200);
          orthoCam.position.set(...position);orthoCam.lookAt(...target);orthoCam.updateMatrixWorld();
          gl.info.reset();gl.render(scene,orthoCam);
          return {image:gl.domElement.toDataURL('image/png'),calls:gl.info.render.calls,triangles:gl.info.render.triangles};
        },
        auditPerimeter: () => {
          const groundMesh=scene.getObjectByName('sedlec-surveyed-cemetery-ground');
          const apronMesh=scene.getObjectByName('sedlec-foundation-gravel-apron');
          const pathMesh=scene.getObjectByName('sedlec-west-entrance-path');
          const archGroup=scene.getObjectByName('sedlec-rebuilt-architecture');
          const groundTargets=[groundMesh,apronMesh,pathMesh].filter((o):o is T.Object3D=>Boolean(o));
          const rc=new T.Raycaster();
          const down=new T.Vector3(0,-1,0);
          const segments:[string,number,number,number,number,number,number][]=[
            ['north',-12.1,-11.9,11.9,-11.9,0,-1],
            ['east',11.9,-11.9,11.9,11.9,1,0],
            ['south',11.9,11.9,-12.1,11.9,0,1],
            ['west_south',-12.1,11.9,-12.1,5.42,-1,0],
            ['west_north',-12.1,-5.42,-12.1,-11.9,-1,0],
            ['south_stair',-19.7,5.42,-12.05,5.42,0,1],
            ['north_stair',-12.05,-5.42,-19.7,-5.42,0,-1],
            ['vestibule_west_s',-19.7,3.1,-19.7,0.96,-1,0],
            ['vestibule_west_n',-19.7,-0.96,-19.7,-3.1,-1,0],
          ];
          const report:Record<string,{samples:number;missingGround:number;missingFoundation:number;maxHeightDelta:number}>={};
          for(const [name,ax,az,bx,bz,nx,nz] of segments){
            const steps=Math.max(8,Math.ceil(Math.hypot(bx-ax,bz-az)/0.75));
            let missingGround=0,missingFoundation=0,maxHeightDelta=0;
            for(let i=0;i<steps;i++){
              const t=(i+0.5)/steps,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
              const px=x+nx*0.18,pz=z+nz*0.18,expectedY=sedlecSiteHeight(px,pz);
              rc.set(new T.Vector3(px,expectedY+3,pz),down);
              const hits=rc.intersectObjects(groundTargets,true);
              if(hits.length===0)missingGround++;
              else maxHeightDelta=Math.max(maxHeightDelta,Math.abs(hits[0].point.y-expectedY));
              // Verify solid masonry foundation exists right at ground level (+0.05m above grade)
              if(archGroup){
                rc.set(new T.Vector3(x+nx*0.6,expectedY+0.05,z+nz*0.6),new T.Vector3(-nx,0,-nz));
                const wHits=rc.intersectObject(archGroup,true);
                if(wHits.length===0||wHits[0].distance>0.75)missingFoundation++;
              }
            }
            report[name]={samples:steps,missingGround,missingFoundation,maxHeightDelta:+maxHeightDelta.toFixed(4)};
          }
          return report;
        },
        resources: () => {
          const architectureRoots={current:0,legacy:0};
          const buffers = new Set<ArrayBufferLike>(),
            instances = new Set<ArrayBufferLike>(),
            textures = new Map<string, T.Texture>();
          scene.traverse((o) => {
            if(o.name==='sedlec-rebuilt-architecture')architectureRoots.current++;
            if(o.name==='sedlec-reconstructed-architecture')architectureRoots.legacy++;
            if (!(o instanceof T.Mesh)) return;
            for (const a of Object.values(o.geometry.attributes) as (
              | T.BufferAttribute
              | T.InterleavedBufferAttribute
            )[]) {
              buffers.add(
                a instanceof T.InterleavedBufferAttribute
                  ? a.data.array.buffer
                  : a.array.buffer,
              );
            }
            if (o.geometry.index) buffers.add(o.geometry.index.array.buffer);
            if (o instanceof T.InstancedMesh) {
              instances.add(o.instanceMatrix.array.buffer);
              if (o.instanceColor) instances.add(o.instanceColor.array.buffer);
            }
            for (const m of Array.isArray(o.material)
              ? o.material
              : [o.material])
              for (const k of [
                "map",
                "normalMap",
                "roughnessMap",
                "aoMap",
                "bumpMap",
              ]) {
                const t = m[k] as T.Texture | undefined;
                if (t) textures.set(t.uuid, t);
              }
          });
          return {
            architectureRoots,
            geometryAttributeBytes: [...buffers].reduce(
              (a, b) => a + b.byteLength,
              0,
            ),
            instanceAttributeBytes: [...instances].reduce(
              (a, b) => a + b.byteLength,
              0,
            ),
            materialTextureBytes: [...textures.values()].reduce((a, t) => {
              const im = t.image as
                | { width?: number; height?: number }
                | undefined;
              return a + ((im?.width ?? 0) * (im?.height ?? 0) * 4 * 4) / 3;
            }, 0),
            materialTextureCount: textures.size,
            note: "CPU attribute allocation and uncompressed RGBA texture estimate with mipmaps; excludes composer buffers, driver overhead and external caches.",
          };
        },
        pose: (x: number, z: number, yaw: number, pitch = 0, floor = 0) =>
          walker.current?.setPose(x, z, yaw, pitch, 0, floor),
        // Diagnostic photo-matching only; the normal shared camera remains 55°.
        setInspectionFov: (fov: number) => {
          const perspective=camera as T.PerspectiveCamera;
          perspective.fov=T.MathUtils.clamp(fov,35,75);
          perspective.updateProjectionMatrix();
        },
        viewpoints: SEDLEC_VIEWPOINTS,
        stats: () => ({
          ...stats.current,
          gpuMs: timer.current.gpuMs,
          position: camera.position.toArray(),
          fov: (camera as T.PerspectiveCamera).fov,
          geometries: gl.info.memory.geometries,
          textures: gl.info.memory.textures,
          programs: gl.info.programs?.length,
        }),
        visibility: (name: string, value: boolean) => {
          const object = scene.getObjectByName(name);
          if (object) object.visible = value;
          return Boolean(object);
        },
        capture: () => {
          gl.render(scene, camera);
          return gl.domElement.toDataURL("image/png");
        },
        textureAudit: () => {
          const found = new Map<string, unknown>();
          scene.traverse((o) => {
            if (o instanceof T.Mesh)
              for (const m of Array.isArray(o.material)
                ? o.material
                : [o.material])
                for (const k of ["map", "normalMap", "roughnessMap", "aoMap"]) {
                  const t = m[k];
                  if (t && !found.has(t.uuid))
                    found.set(t.uuid, {
                      slot: k,
                      width: t.image?.width,
                      height: t.image?.height,
                      estimatedBytes:
                        ((t.image?.width ?? 0) *
                          (t.image?.height ?? 0) *
                          4 *
                          4) /
                        3,
                    });
                }
          });
          return [...found.values()];
        },
      };
    return () => {
      sceneTimer.pending.forEach((q) => context.deleteQuery(q));
      sceneTimer.pending = [];
      gl.info.autoReset = reset;
      if (diag) delete w.__sedlec;
      deepDisposeScene(scene, gl, undefined, "case-05");
      if (diag)
        w.__sedlecDisposal = {
          geometries: gl.info.memory.geometries,
          textures: gl.info.memory.textures,
        };
    };
  }, [scene, gl, camera, walker,context]);
  return null;
}
// Anchor id → canonical SD evidence + gate flag (data/case05Evidence.ts).
const SEDLEC_EVIDENCE_BY_ANCHOR: Record<
  string,
  { evidenceId: string; flag: string }
> = {
  "anchor-chandelier-log": { evidenceId: "SD-01", flag: "case05.parish-inventory-inspected" },
  "anchor-geophone-primary": { evidenceId: "SD-02", flag: "case05.vault-floor-pitch-checked" },
  "anchor-uv-schwarzenberg-shield": { evidenceId: "SD-03", flag: "case05.conservation-ledger-inspected" },
  "anchor-chandelier-inspect": { evidenceId: "SD-04", flag: "case05.folio-ix-b-recorded" },
};

export default function SedlecShell({ onReady }: { onReady?: () => void }) {
  const [compiled, setCompiled] = useState(false),
    [ready, setReady] = useState(false),
    [active, setActive] = useState<SedlecAnchor | null>(null),
    [near, setNear] = useState<string | null>(null);
  const walker = useRef<TerrainWalkerHandle | null>(null),
    target = useRef<string | null>(null),
    dialog = useRef<HTMLElement | null>(null);
  const evidence = useGameStore((state) => state.evidence);
  const returnToArchive = useCallback(() => {
    markInvestigationComplete("case-05");
    withdrawExpedition();
  }, []);
  const leave = useCallback(() => {
    document.exitPointerLock?.();
    returnToArchive();
  }, [returnToArchive]);
  const pose = useCallback(
    (x: number, z: number, _yaw: number, _pitch: number, floor: number) => {
      let id: string | null = null,
        range = 2.3;
      for (const a of SEDLEC_INVESTIGATION_ANCHORS) {
        if (Math.abs(a.position[1] - floor) > 3) continue;
        const d = Math.hypot(a.position[0] - x, a.position[2] - z);
        if (d < range) {
          id = a.id;
          range = d;
        }
      }
      if (target.current !== id) {
        target.current = id;
        setNear(id);
      }
    },
    [],
  );
  // Canonical evidence wiring (data/case05Evidence.ts): the chapel's
  // reserved anchors carry the SD packet — chandelier log = parish
  // inventory, primary geophone coupling = vault floor pitch check,
  // Schwarzenberg shield = conservation ledger, central fitting =
  // Folio IX.b cross-reference. Flag first, then discovery.
  const recordSedlecAnchor = useCallback((a: SedlecAnchor) => {
    const mapped = SEDLEC_EVIDENCE_BY_ANCHOR[a.id];
    if (!mapped) return;
    useGameStore.getState().unlockNarrativeFlag(mapped.flag);
    recordEvidenceDiscovery(mapped.evidenceId, {
      caseId: "case-05",
      targetId: a.id,
    });
  }, []);
  const interact = useCallback(() => {
    const a = SEDLEC_INVESTIGATION_ANCHORS.find((a) => a.id === target.current);
    if (a) recordPhysicalInteraction(a.id, "case-05");
    if (a?.type === "portal") leave();
    else if (a) {
      document.exitPointerLock?.();
      setActive(a);
    }
  }, [leave]);
  const finish = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "Escape") setActive(null);
      if (active && e.key === "Tab") {
        e.preventDefault();
        dialog.current?.querySelector("button")?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [active]);
  return (
    <main className={styles.shell} aria-label="Sedlec Ossuary exploration">
      <ErrorBoundary fallbackTitle="Sedlec field connection interrupted">
        <Canvas
          shadows={{ type: T.PCFShadowMap }}
          dpr={[1, 1.5]}
          camera={{ position: [-18, 4.59, 0], fov: 55, near: 0.06, far: 2200 }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          onCreated={({ gl }) => {
            gl.toneMapping = T.NoToneMapping;
            gl.toneMappingExposure = 1;
          }}
        >
          <Suspense fallback={null}>
            <SedlecEnvironment />
            <TerrainLocomotion
              config={SEDLEC_WALKER}
              diagnosticRef={walker}
              blocked={!ready || Boolean(active)}
              onPose={pose}
              onUse={interact}
            />
            <group
              position={RETURN_LAMP}
              onClick={(e) => {
                e.stopPropagation();
                if (ready) leave();
              }}
            >
              <StElmoRecurringVictorianLamp />
            </group>
            <FlashlightRig
              {...DEFAULT_FLASHLIGHT_CONFIG}
              intensity={90}
              bounceIntensity={0.7}
              enableFlicker={false}
              showVolumetricBeam={false}
              enabled={compiled}
              waterInteraction={false}
              obstacleRootName="sedlec-flashlight-colliders"
              gripOffset={[0.19, -0.165, -0.46]}
            />
            <InvestigatorSurfaceAudio
              scene="sedlec"
              volume={0.53}
              enabled={ready}
            />
            <SharedPostProcessing preset="sedlec" multisampling={2} />
            <Warmup done={() => setCompiled(true)} />
            {compiled && <Readiness done={finish} walker={walker} />}
            <Lifecycle walker={walker} />
          </Suspense>
        </Canvas>
      </ErrorBoundary>
      <header className={styles.hud}>
        <h1 className={styles.caseTitle}>CASE 05 · SEDLEC OSSUARY</h1>
        <p className={styles.caseSubtitle}>
          Cemetery Church of All Saints · Kutná Hora · circa 2013
        </p>
      </header>
      <button className={styles.returnButton} onClick={leave}>
        Return to Archive
      </button>
      <div className={styles.controls}>
        <ControlHints variant="ground" />
      </div>
      <div className={styles.sourceCredit}>
        Terrain &amp; orthophoto © ČÚZK · CC BY 4.0 · Map © OpenStreetMap contributors
      </div>
      {ready && near && !active && (
        <div className={styles.prompt}>
          E · {SEDLEC_INVESTIGATION_ANCHORS.find((a) => a.id === near)?.label}
        </div>
      )}
      {active && (
        <section
          ref={dialog}
          className={styles.anchorCard}
          role="dialog"
          aria-modal="true"
          aria-label={active.label}
        >
          <h2>{active.label}</h2>
          <p>{active.description}</p>
          {SEDLEC_EVIDENCE_BY_ANCHOR[active.id] && (
            <button
              disabled={
                evidence[SEDLEC_EVIDENCE_BY_ANCHOR[active.id].evidenceId]?.epistemicState ===
                "OBSERVED"
              }
              onClick={() => recordSedlecAnchor(active)}
            >
              {evidence[SEDLEC_EVIDENCE_BY_ANCHOR[active.id].evidenceId]?.epistemicState ===
              "OBSERVED"
                ? "✓ Recorded"
                : "Record evidence"}
            </button>
          )}
          <button autoFocus onClick={() => setActive(null)}>
            Close · Escape
          </button>
        </section>
      )}
      {!ready && (
        <div className={styles.loading} role="status">
          <small>ARCHIVE FIELD CONNECTION · CASE 05</small>
          <h1>Sedlec Ossuary</h1>
          <p>
            Preparing the chapel, skeletal installations and field equipment
          </p>
        </div>
      )}
    </main>
  );
}
