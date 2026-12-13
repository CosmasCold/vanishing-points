"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

/** Production GLB exported from rugged_field_tablet.blend (see public/objects/survey-tablet/). */
export const SURVEY_TABLET_MODEL_URL = "/objects/survey-tablet/rugged-field-tablet.glb";

/** Model bounds in metres (Y-up glTF): 0.330 wide × 0.2265 high, front face toward +Z. */
const MODEL_WIDTH = 0.33;
const MODEL_HEIGHT = 0.2265;
const MODEL_CENTER_Y = -0.00225;

let cachedModel: Promise<GLTF> | null = null;
function loadTabletModel(): Promise<GLTF> {
  if (!cachedModel) {
    cachedModel = new GLTFLoader().loadAsync(SURVEY_TABLET_MODEL_URL);
    cachedModel.catch(() => {
      cachedModel = null;
    });
  }
  return cachedModel;
}

export interface SurveyTabletModelHandle {
  /** Briefly depresses a physical button mesh (e.g. "Button_Power"). */
  press: (objectName: string) => void;
}

interface SurveyTabletModelProps {
  className?: string;
  /** Fired once the GLB is mounted; the shell then swaps its CSS chassis for the real model. */
  onLoad?: () => void;
  onError?: () => void;
}

/**
 * Renders the Blender rugged field tablet front-on in a small on-demand WebGL canvas.
 * The interactive survey OS stays in the DOM, positioned over the model's display
 * aperture; the physical buttons underneath remain the model's own meshes and can be
 * depressed via the imperative handle. Renders only on load/resize/press — no loop.
 */
export const SurveyTabletModel = forwardRef<SurveyTabletModelHandle, SurveyTabletModelProps>(
  function SurveyTabletModel({ className, onLoad, onError }, ref) {
    const hostRef = useRef<HTMLDivElement>(null);
    const pressRef = useRef<(name: string) => void>(() => {});
    const callbacksRef = useRef({ onLoad, onError });
    callbacksRef.current = { onLoad, onError };

    useImperativeHandle(ref, () => ({
      press: (name) => pressRef.current(name),
    }));

    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;
      let disposed = false;
      let renderer: THREE.WebGLRenderer | null = null;
      let raf = 0;
      let resizeObserver: ResizeObserver | null = null;
      const cleanups: Array<() => void> = [];

      const fail = () => {
        if (!disposed) callbacksRef.current.onError?.();
      };

      let scene: THREE.Scene | null = null;
      let camera: THREE.OrthographicCamera | null = null;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      } catch {
        fail();
        return;
      }
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
      const canvas = renderer.domElement;
      canvas.setAttribute("aria-hidden", "true");
      host.appendChild(canvas);

      scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = environment.texture;
      scene.environmentIntensity = 0.38;
      cleanups.push(() => {
        environment.texture.dispose();
        environment.dispose();
        pmrem.dispose();
      });

      const key = new THREE.DirectionalLight(0xf2f0ea, 2.0);
      key.position.set(0.35, 0.55, 0.7);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xbcd8e8, 0.55);
      fill.position.set(-0.6, -0.15, 0.5);
      scene.add(fill);
      scene.add(new THREE.HemisphereLight(0xdfe8e2, 0x1a1c1a, 0.35));

      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 2);
      camera.position.set(0, MODEL_CENTER_Y, 0.6);
      camera.lookAt(0, MODEL_CENTER_Y, 0);

      const render = () => {
        if (!disposed && renderer && scene && camera) renderer.render(scene, camera);
      };

      const fit = () => {
        const width = host.clientWidth;
        const height = host.clientHeight;
        if (!width || !height || !renderer) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
        renderer.setPixelRatio(dpr);
        renderer.setSize(width, height, false);
        const aspect = width / height;
        const modelAspect = MODEL_WIDTH / MODEL_HEIGHT;
        let halfW = MODEL_WIDTH / 2;
        let halfH = MODEL_HEIGHT / 2;
        if (aspect >= modelAspect) halfW = halfH * aspect;
        else halfH = halfW / aspect;
        const margin = 1.002;
        camera.left = -halfW * margin;
        camera.right = halfW * margin;
        camera.top = MODEL_CENTER_Y + halfH * margin;
        camera.bottom = MODEL_CENTER_Y - halfH * margin;
        camera.updateProjectionMatrix();
        render();
      };

      resizeObserver = new ResizeObserver(fit);
      resizeObserver.observe(host);
      cleanups.push(() => resizeObserver?.disconnect());

      const pressState = new Map<string, { object: THREE.Object3D; baseZ: number; start: number }>();
      pressRef.current = (name) => {
        if (!scene) return;
        const object = scene.getObjectByName(name);
        if (!object || pressState.has(name)) return;
        pressState.set(name, { object, baseZ: object.position.z, start: performance.now() });
        const tick = () => {
          const entry = pressState.get(name);
          if (!entry || disposed) return;
          const t = (performance.now() - entry.start) / 260;
          if (t >= 1) {
            entry.object.position.z = entry.baseZ;
            pressState.delete(name);
          } else {
            const depth = Math.sin(Math.min(1, t) * Math.PI) * 0.0016;
            entry.object.position.z = entry.baseZ - depth;
            raf = requestAnimationFrame(tick);
          }
          render();
        };
        raf = requestAnimationFrame(tick);
      };

      loadTabletModel()
        .then((gltf) => {
          if (disposed) return;
          const model = gltf.scene.clone(true);
          model.traverse((child) => {
            // The live DOM screen sits in the display aperture; the blank emissive
            // panel and its cover glass from the Blender scene are replaced by it.
            if (child.name === "Display_ActiveArea" || child.name === "Display_CoverGlass") {
              child.visible = false;
            }
            if (child instanceof THREE.Mesh) {
              const materials = Array.isArray(child.material) ? child.material : [child.material];
              for (const material of materials) {
                if (!(material instanceof THREE.MeshStandardMaterial)) continue;
                // The missing Graphite basecolor was substituted with the project's
                // Plastic012B polymer texture; deepen it so the housing reads graphite
                // under studio lighting instead of mid-grey.
                if (material.name === "M_Housing_Graphite") material.color.setHex(0x8f8f8f);
                if (material.name === "M_Titanium") material.envMapIntensity = 0.55;
                if (material.name === "M_Branding") {
                  material.envMapIntensity = 0.35;
                  material.color.setHex(0x8a8d8c);
                }
              }
            }
          });
          scene?.add(model);
          fit();
          callbacksRef.current.onLoad?.();
        })
        .catch(fail);

      fit();

      return () => {
        disposed = true;
        cancelAnimationFrame(raf);
        pressRef.current = () => {};
        cleanups.forEach((cleanup) => cleanup());
        // Drop the cloned model graph; geometry/materials are shared with the
        // cached GLTF and intentionally not disposed.
        scene?.clear();
        scene = null;
        renderer?.dispose();
        canvas.remove();
      };
    }, []);

    return <div ref={hostRef} className={className} aria-hidden="true" data-testid="survey-tablet-model" />;
  },
);
