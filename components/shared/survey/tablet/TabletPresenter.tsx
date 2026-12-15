"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  TabletDisplaySurface,
  DISPLAY_WIDTH,
  DISPLAY_HEIGHT,
  type TabletUiData,
} from "./TabletDisplaySurface";
import { TABLET_SANS } from "./tabletGodotTheme";
import { FirstPersonCameraModel } from "@/lib/firstPersonCamera/FirstPersonCameraModel";
import {
  TabletGlassRainRuntime,
  tabletSurfaceClassForMaterial,
  type TabletWeatherState,
} from "./TabletGlassRain";
import { RD_DISPLAY_LIFT_GLSL } from "@/components/shared/rain/proceduralDroplets";

/**
 * TabletPresenter — Three.js port of Godot's TabletPresenter
 * (rugged-field-tablet/addons/rugged_tablet/src/tablet_presenter.gd):
 * the physical device is rendered into its own transparent stage (own
 * lighting rig, no environment, linear tonemap) by a dedicated camera
 * (0, 0.006, 0.51) FOV 31 near 0.015 far 5 looking at the origin, while the
 * LCD texture comes from the 1280x800 TabletDisplaySurface. Pointer input
 * is ray-cast onto the LCD plane (z = 0.0147) into normalised UVs and onto
 * the hardware-button plane (z = 0.021), exactly as in the Godot code.
 */
export const TABLET_MODEL_URL =
  "/objects/survey-tablet/rugged-field-tablet.glb";

const SCREEN_WIDTH_M = 0.28;
const SCREEN_HEIGHT_M = 0.175;
const SCREEN_PLANE_Z = 0.0147;
const BUTTON_PLANE_Z = 0.021;
const CAMERA_DISTANCE = 0.51;
const CAMERA_FOV = 31;

const REST_POS = new THREE.Vector3(0, 0, 0);
const REST_ROT = new THREE.Euler(-0.12, -0.09, -0.012);
const OPEN_OFFSET = new THREE.Vector3(0.012, -0.22, -0.1);
const OPEN_ROT = new THREE.Euler(-0.55, -0.08, -0.05);
const CLOSED_OFFSET = new THREE.Vector3(0.018, -0.24, -0.08);
const CLOSED_ROT = new THREE.Euler(-0.5, 0.05, 0.025);

const SCREEN_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Self-illuminated rugged field display. The lift curve raises the dark UI
// background and midtones substantially while a soft shoulder keeps white
// text and maps below clipping, so the display reads as an electronic screen
// rather than a dim printout. Only this material is brightened; the casing,
// bezel and hardware keep their existing stage lighting.
const SCREEN_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uDisplayTex;
uniform float uPower;
uniform float uLevel;
varying vec2 vUv;
${RD_DISPLAY_LIFT_GLSL}
void main() {
  vec3 c = texture2D(uDisplayTex, vUv).rgb;
  vec3 lit = clamp(rdDisplayLift(c) * uLevel, 0.0, 1.0);
  vec3 off = vec3(0.012, 0.016, 0.020);
  gl_FragColor = vec4(mix(off, lit, clamp(uPower, 0.0, 1.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const BUTTON_ACTIONS: Record<string, string> = {
  Button_Power: "power",
  Button_Home: "home",
  Button_NavUp: "nav_up",
  Button_NavDown: "nav_down",
};

let cachedModel: Promise<THREE.Group> | null = null;
function loadTabletDevice(): Promise<THREE.Group> {
  if (!cachedModel) {
    cachedModel = new GLTFLoader()
      .loadAsync(TABLET_MODEL_URL)
      .then((gltf) => gltf.scene);
    cachedModel.catch(() => {
      cachedModel = null;
    });
  }
  return cachedModel;
}

function makeBrandingTexture(): THREE.CanvasTexture {
  // TabletBranding: 1024x58 plate, brand + serial, spacing 6, size 26 (demo).
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 58;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 1024, 58);
  ctx.font = `26px ${TABLET_SANS}`;
  ctx.fillStyle = "#dbdfe0";
  ctx.textBaseline = "middle";
  const text = "VP FIELD SURVEY INSTRUMENT      VP-FSI-2 / 0147-C";
  let x = 0;
  for (const ch of text) {
    ctx.fillText(ch, x, 30);
    x += ctx.measureText(ch).width + 6;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // GLB decal UVs are U-correct as authored; flipY=false fixes V so canvas
  // top (v=0 in GLB UV space) samples the canvas top row.
  tex.flipY = false;
  return tex;
}

export interface TabletPresenterProps {
  /** Drives present(true/false); closing animation plays before onClosed. */
  visible: boolean;
  /** Live data provider (called every frame while open, like UPDATE_ALWAYS). */
  getData: () => TabletUiData;
  /** Optional opt-in weather source for glass rain droplets (null disables). */
  getWeather?: () => TabletWeatherState | null;
  /** Fired after the close animation completes (host may unmount). */
  onClosed?: () => void;
  /** Esc / power-close requests routed to the host when visible=false. */
  onCloseRequest?: () => void;
  className?: string;
}

type Phase = "opening" | "open" | "closing" | "closed";

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t: number) => t * t * t;

export function TabletPresenter({
  visible,
  getData,
  getWeather,
  onClosed,
  onCloseRequest,
  className,
}: TabletPresenterProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({
    visible,
    getData,
    getWeather,
    onClosed,
    onCloseRequest,
  });
  stateRef.current = { visible, getData, getWeather, onClosed, onCloseRequest };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;

    const display = new TabletDisplaySurface();
    const displayTex = new THREE.CanvasTexture(display.canvas);
    displayTex.colorSpace = THREE.SRGBColorSpace;
    displayTex.anisotropy = 4;
    // Display_ActiveArea UVs are U-correct as authored (u=0 at x=-0.14);
    // flipY=false aligns canvas rows with GLB V (v=0 at top vertices).
    displayTex.flipY = false;
    displayTex.minFilter = THREE.LinearMipmapLinearFilter;
    displayTex.magFilter = THREE.LinearFilter;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NoToneMapping; // Godot: TONE_MAPPER_LINEAR
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const canvas = renderer.domElement;
    canvas.style.position = "absolute";
    canvas.style.inset = "0";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.touchAction = "none";
    host.appendChild(canvas);
    // Lets camera-lens rain suppress itself while the tablet stage is raised.
    (window as unknown as { __tabletOverlayOpen?: boolean }).__tabletOverlayOpen = true;

    const scene = new THREE.Scene();
    // Godot stage environment: restrained cool ambient so unlit tablet casing contrasts against the self-lit screen.
    scene.add(new THREE.AmbientLight(0x90a9bf, 0.18));

    const rigLight = (
      label: string,
      pos: [number, number, number],
      color: number,
      energy: number,
      shadows: boolean,
    ) => {
      const light = new THREE.PointLight(color, energy * 0.55, 1.2, 2);
      light.name = label;
      light.position.set(...pos);
      light.userData.specular = 0.35;
      if (shadows) {
        light.castShadow = true;
        light.shadow.mapSize.set(1024, 1024);
        light.shadow.camera.near = 0.03;
        light.shadow.camera.far = 1.2;
        light.shadow.bias = -0.0002;
        light.shadow.normalBias = 0.0015;
      }
      scene.add(light);
      return light;
    };
    rigLight("Key_Softbox", [-0.3, 0.2, 0.22], 0xe6f2ff, 0.44, true);
    rigLight("Warm_Fill", [0.3, 0.02, 0.25], 0xffc9b8, 0.07, false);
    rigLight("Top_Rim", [0.06, 0.28, -0.04], 0xa3cfff, 0.34, false);
    rigLight("Grazing_Side", [0.34, 0.06, 0.055], 0xb8d1eb, 0.30, false);
    rigLight("Edge_Rim", [-0.18, 0.12, -0.3], 0xd8ebff, 0.18, false);

    const camera = new THREE.PerspectiveCamera(
      CAMERA_FOV,
      16 / 9,
      0.015,
      5,
    );
    camera.position.set(0, 0.006, CAMERA_DISTANCE);
    camera.lookAt(0, 0, 0);
    scene.add(camera);

    const deviceGroup = new THREE.Group();
    deviceGroup.name = "TabletDevice";
    scene.add(deviceGroup);

    // Subtle cool screen-spill light onto inner bezel rim, screws, and buttons.
    const screenEmitLight = new THREE.PointLight(0x7db8cc, 0.09, 0.28, 2);
    screenEmitLight.name = "Screen_Emission_Glow";
    screenEmitLight.position.set(0, 0, 0.055);
    deviceGroup.add(screenEmitLight);

    let screenMat: THREE.ShaderMaterial | null = null;
    let brandingTex: THREE.CanvasTexture | null = null;
    let glassRain: TabletGlassRainRuntime | null = null;
    const tiltOffset = { rx: 0, ry: 0, rz: 0 };
    const buttons = new Map<string, THREE.Object3D>();
    const buttonAnims = new Map<
      string,
      { object: THREE.Object3D; baseZ: number; start: number }
    >();
    const leds: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
    let ledFlashUntil = 0;

    const power = { on: true, brightness: 1 };
    const applyPower = () => {
      screenEmitLight.intensity = power.on ? 0.09 * power.brightness : 0;
      if (!screenMat) return;
      screenMat.uniforms.uPower.value = power.on ? 1 : 0;
      screenMat.uniforms.uLevel.value = power.brightness;
      screenMat.needsUpdate = true;
    };

    type PhaseState = {
      phase: Phase;
      start: number;
      fromPos: THREE.Vector3;
      fromRot: THREE.Euler;
    };
    const anim: PhaseState = {
      phase: "opening",
      start: performance.now(),
      fromPos: OPEN_OFFSET.clone(),
      fromRot: OPEN_ROT.clone(),
    };
    deviceGroup.position.copy(OPEN_OFFSET);
    deviceGroup.rotation.copy(OPEN_ROT);

    // Idle breathing: the shared FirstPersonCameraModel signal (state
    // "interact", speed 0) drives a gentle held-device sway. The model
    // owns the rhythm (0.25 Hz base x 0.8 interact scale, exertion decay);
    // amplitudes are scaled to device-stage metres and faded in over ~1 s.
    // Applied only while phase==="open" to the whole device group, so the
    // screen stays perfectly registered with the housing. On close,
    // beginClose captures the current (breath-offset) pose and the close
    // tween lerps smoothly from it — no snap, no second oscillator.
    const BREATH_SCALE = 0.45;
    const breathModel = new FirstPersonCameraModel();
    let breathEnv = 0;
    let breathWasOpen = false;
    let lastTickMs = performance.now();
    const breathDebug = { y: 0, pitch: 0, roll: 0, env: 0 };

    const beginClose = () => {
      if (anim.phase === "closing" || anim.phase === "closed") return;
      anim.phase = "closing";
      anim.start = performance.now();
      anim.fromPos.copy(deviceGroup.position);
      anim.fromRot.copy(deviceGroup.rotation);
    };

    const pressButtonVisual = (nodeName: string) => {
      const object = buttons.get(nodeName);
      if (!object || buttonAnims.has(nodeName)) return;
      buttonAnims.set(nodeName, {
        object,
        baseZ: object.position.z,
        start: performance.now(),
      });
    };

    const hardware = (action: string) => {
      // pressButtonVisual + flash_led parity with TabletDevice.press_button.
      for (const [name, act] of Object.entries(BUTTON_ACTIONS)) {
        if (act === action) pressButtonVisual(name);
      }
      ledFlashUntil = performance.now() + 120;
      switch (action) {
        case "power":
          power.on = !power.on;
          applyPower();
          break;
        case "home":
          display.home();
          break;
        case "nav_up":
          display.cycleApp(-1);
          break;
        case "nav_down":
          display.cycleApp(1);
          break;
      }
    };

    // Rain is opt-in via a registered weather provider (St Elmo, St Kilda).
    // Archive and other cases never allocate the rain runtime or patch shaders.
    if (stateRef.current.getWeather?.()) {
      glassRain = new TabletGlassRainRuntime(
        SCREEN_WIDTH_M,
        SCREEN_HEIGHT_M,
        SCREEN_PLANE_Z,
        displayTex,
      );
      deviceGroup.add(glassRain.mesh);
    }

    // ------------------------------------------------------------ model load
    loadTabletDevice()
      .then((modelSource) => {
        if (disposed) return;
        const model = modelSource.clone(true);
        const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        model.traverse((child) => {
          if (child.name in BUTTON_ACTIONS) buttons.set(child.name, child);
          if (!(child instanceof THREE.Mesh)) return;
          child.castShadow = true;
          child.receiveShadow = true;
          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          const replaced: THREE.Material[] = [];
          let touched = false;
          for (const mat of mats) {
            if (!(mat instanceof THREE.MeshStandardMaterial)) {
              replaced.push(mat);
              continue;
            }
            // Own a material clone per presenter mount so rain shader patches
            // never mutate the cached source GLB and are disposed on unmount.
            const own = mat.clone();
            own.envMapIntensity = 0;
            let skipSurfaceRain = false;
            if (own.name === "M_Housing_Graphite") {
              // TabletMaterials.housing: ORM r=AO g=rough b=metal, normal .46.
              own.normalScale.set(0.46, 0.46);
              own.metalness = 1;
              own.roughness = 1;
              const orm = own.roughnessMap ?? own.metalnessMap;
              if (orm) {
                const ao = orm.clone();
                ao.channel = 0;
                ao.needsUpdate = true;
                own.aoMap = ao;
                own.aoMapIntensity = 1;
              }
              for (const t of [own.map, own.normalMap, orm]) {
                if (t) t.anisotropy = maxAniso;
              }
            } else if (own.name === "M_Rubber") {
              own.normalScale.set(0.55, 0.55);
              if (own.normalMap) own.normalMap.anisotropy = maxAniso;
            } else if (own.name === "M_CoverGlass") {
              // TabletMaterials.cover_glass(0.34): alpha .117, rough ~.21.
              const glass = new THREE.MeshPhysicalMaterial({
                color: 0x05090a,
                transparent: true,
                opacity: 0.035 + 0.34 * 0.24,
                roughness: 0.26 + (0.11 - 0.26) * 0.34,
                metalness: 0,
                specularIntensity: 0.03,
                depthWrite: false,
                side: THREE.FrontSide,
              });
              replaced.push(glass);
              touched = true;
              skipSurfaceRain = true;
              child.castShadow = false;
              child.renderOrder = 4;
              continue;
            }
            if (glassRain && !skipSurfaceRain && own instanceof THREE.MeshStandardMaterial) {
              glassRain.applySurfaceRain(own, tabletSurfaceClassForMaterial(own.name));
              own.userData.tabletRainPatched = true;
            }
            replaced.push(own);
          }
          child.material = Array.isArray(child.material) ? replaced : replaced[0];

          // NOTE: GLB UVs are already U-correct for three.js (u=0 at x=-0.14,
          // u=1 at x=+0.14, verified from geometry); only V needed flipY=false
          // on the canvas textures. (An earlier U-flip attempt mirrored the
          // image — do not reintroduce.)
          if (child.name === "Display_ActiveArea") {
            screenMat = new THREE.ShaderMaterial({
              uniforms: {
                uDisplayTex: { value: displayTex },
                uPower: { value: power.on ? 1 : 0 },
                uLevel: { value: power.brightness },
              },
              vertexShader: SCREEN_VERTEX_SHADER,
              fragmentShader: SCREEN_FRAGMENT_SHADER,
              toneMapped: false,
              depthWrite: true,
              depthTest: true,
            });
            child.material = screenMat;
            child.castShadow = false;
            child.renderOrder = 1;
            touched = true;
            applyPower();
          } else if (child.name === "Plate_BrandingDecal") {
            brandingTex = makeBrandingTexture();
            child.material = new THREE.MeshStandardMaterial({
              map: brandingTex,
              transparent: true,
              roughness: 0.52,
              metalness: 0,
              envMapIntensity: 0,
            });
            touched = true;
          } else if (
            child.name === "LED_Status_Green" ||
            child.name === "LED_Status_Amber"
          ) {
            const m = child.material as THREE.MeshStandardMaterial;
            leds.push({ mat: m, base: m.emissiveIntensity });
          }
          void touched;
        });
        deviceGroup.add(model);
      })
      .catch(() => {
        // Model failed: stage stays blank; host veil remains visible.
      });

    // --------------------------------------------------------------- sizing
    const resize = () => {
      const w = Math.max(640, host.clientWidth);
      const h = Math.max(400, host.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // tablet_presenter.gd _resize_stage: push back on narrow windows.
      camera.position.z = Math.max(
        CAMERA_DISTANCE,
        CAMERA_DISTANCE * (1.45 / camera.aspect),
      );
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    // ------------------------------------------------------------ tweening
    const lerpEuler = (a: THREE.Euler, b: THREE.Euler, t: number) =>
      new THREE.Euler(
        a.x + (b.x - a.x) * t,
        a.y + (b.y - a.y) * t,
        a.z + (b.z - a.z) * t,
      );
    const stepAnimation = (now: number) => {
      if (anim.phase === "opening") {
        const elapsed = (now - anim.start) / 1000;
        const tp = easeOutCubic(Math.min(1, elapsed / 0.38));
        const tr = easeOutCubic(Math.min(1, elapsed / 0.42));
        deviceGroup.position.lerpVectors(anim.fromPos, REST_POS, tp);
        deviceGroup.rotation.copy(lerpEuler(anim.fromRot, REST_ROT, tr));
        if (elapsed >= 0.42) {
          deviceGroup.position.copy(REST_POS);
          deviceGroup.rotation.copy(REST_ROT);
          anim.phase = "open";
        }
      } else if (anim.phase === "closing") {
        const elapsed = (now - anim.start) / 1000;
        const t = easeInCubic(Math.min(1, elapsed / 0.23));
        deviceGroup.position.lerpVectors(anim.fromPos, CLOSED_OFFSET, t);
        deviceGroup.rotation.copy(lerpEuler(anim.fromRot, CLOSED_ROT, t));
        if (elapsed >= 0.23) {
          anim.phase = "closed";
          stateRef.current.onClosed?.();
          return false;
        }
      }
      return true;
    };

    // --------------------------------------------------------------- input
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const tmpV = new THREE.Vector3();
    const tmpV2 = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();

    const screenUvAt = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      deviceGroup.updateMatrixWorld();
      const inv = new THREE.Matrix4().copy(deviceGroup.matrixWorld).invert();
      const origin = raycaster.ray.origin.clone().applyMatrix4(inv);
      const dir = raycaster.ray.direction
        .clone()
        .transformDirection(inv);
      if (Math.abs(dir.z) < 1e-5) return null;
      const t = (SCREEN_PLANE_Z - origin.z) / dir.z;
      if (t < 0) return null;
      const hit = origin.clone().addScaledVector(dir, t);
      const uv = {
        x: hit.x / SCREEN_WIDTH_M + 0.5,
        y: 0.5 - hit.y / SCREEN_HEIGHT_M,
      };
      if (uv.x < 0 || uv.x > 1 || uv.y < 0 || uv.y > 1) return null;
      return uv;
    };

    const buttonAt = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      deviceGroup.updateMatrixWorld();
      const inv = new THREE.Matrix4().copy(deviceGroup.matrixWorld).invert();
      const origin = raycaster.ray.origin.clone().applyMatrix4(inv);
      const dir = raycaster.ray.direction
        .clone()
        .transformDirection(inv);
      if (Math.abs(dir.z) < 1e-5) return null;
      const t = (BUTTON_PLANE_Z - origin.z) / dir.z;
      if (t < 0) return null;
      const hit = origin.clone().addScaledVector(dir, t);
      for (const [name, action] of Object.entries(BUTTON_ACTIONS)) {
        const node = buttons.get(name);
        if (!node) continue;
        const mesh = node as THREE.Mesh;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const box = mesh.geometry.boundingBox!.clone();
        // Device-local AABB (button nodes carry no rotation in the export).
        box.min.add(tmpV.copy(node.position));
        box.max.add(tmpV.copy(node.position));
        box.min.x -= 0.0015;
        box.min.y -= 0.0015;
        box.max.x += 0.0015;
        box.max.y += 0.0015;
        if (
          Math.abs(hit.z - BUTTON_PLANE_Z) <= 0.0025 &&
          hit.x >= box.min.x &&
          hit.x <= box.max.x &&
          hit.y >= box.min.y &&
          hit.y <= box.max.y
        ) {
          return action;
        }
      }
      return null;
    };

    let lastUv: { x: number; y: number } | null = null;
    const onPointerMove = (e: PointerEvent) => {
      const uv = screenUvAt(e.clientX, e.clientY);
      lastUv = uv;
      if (uv) {
        display.pointerMove(uv.x * DISPLAY_WIDTH, uv.y * DISPLAY_HEIGHT);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const uv = screenUvAt(e.clientX, e.clientY);
      if (uv) {
        lastUv = uv;
        display.pointerDown(
          uv.x * DISPLAY_WIDTH,
          uv.y * DISPLAY_HEIGHT,
          stateRef.current.getData(),
        );
        return;
      }
      const action = buttonAt(e.clientX, e.clientY);
      if (action) hardware(action);
    };
    const onPointerUp = () => {
      display.pointerUp();
    };
    const onWheel = (e: WheelEvent) => {
      const uv = screenUvAt(e.clientX, e.clientY);
      if (uv && display.wheel(uv.x * DISPLAY_WIDTH, uv.y * DISPLAY_HEIGHT, e.deltaY)) {
        e.preventDefault();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        stateRef.current.onCloseRequest?.();
        return;
      }
      if (e.code === "Tab") return; // Godot presenter passes Tab/Esc through.
    };
    host.addEventListener("pointermove", onPointerMove);
    host.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup", onPointerUp);
    host.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    if (process.env.NODE_ENV !== "production") {
      const presenterDebug = () => ({
        phase: anim.phase,
        breath: { ...breathDebug },
        power: power.on,
        lastUv,
        tilt: { ...tiltOffset },
        droplets: glassRain ? glassRain.getDebugState() : null,
        setDebugMode: (mode: number) => glassRain?.setDebugMode(mode),
        screen: {
          powered: power.on,
          level: power.brightness,
          material: screenMat ? "tablet-self-lit-display" : "unloaded",
        },
        tex: {
          flipY: displayTex.flipY,
          repeat: displayTex.repeat.toArray(),
          offset: displayTex.offset.toArray(),
          wrapS: displayTex.wrapS,
          matrix: displayTex.matrix.toArray(),
        },
        display: display.debugState(),
      });
      presenterDebug.setTilt = (rx: number, ry: number, rz: number) => {
        tiltOffset.rx = rx;
        tiltOffset.ry = ry;
        tiltOffset.rz = rz;
      };
      (window as unknown as { __tabletPresenter?: unknown }).__tabletPresenter = presenterDebug;
    }

    // ------------------------------------------------------------- main loop
    let raf = 0;
    let running = true;
    const tick = () => {
      if (disposed || !running) return;
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      if (!stateRef.current.visible && anim.phase === "open") beginClose();
      if (!stepAnimation(now)) {
        running = false;
        return;
      }
      // Button press animation (travel .0006, .06s in / .12s out).
      for (const [name, entry] of [...buttonAnims.entries()]) {
        const t = (now - entry.start) / 1000;
        if (t >= 0.18) {
          entry.object.position.z = entry.baseZ;
          buttonAnims.delete(name);
        } else {
          const depth =
            t < 0.06
              ? (t / 0.06) * 0.0006
              : (1 - (t - 0.06) / 0.12) * 0.0006;
          entry.object.position.z = entry.baseZ - depth;
        }
      }
      // LED flash (device.flash_led parity: 2.2x for .12s).
      const flashing = now < ledFlashUntil;
      for (const led of leds) {
        led.mat.emissiveIntensity = led.base * (flashing ? 2.2 : 1);
      }
      // Idle breathing while fully open (see breathModel above).
      const dtBreath = Math.max(0, (now - lastTickMs) / 1000);
      lastTickMs = now;
      if (anim.phase === "open") {
        if (!breathWasOpen) {
          breathModel.reset();
          breathWasOpen = true;
          breathEnv = 0;
        }
        const breathOut = breathModel.update({
          dt: dtBreath,
          speed: 0,
          verticalVelocity: 0,
          grounded: true,
          crouched: false,
          state: "interact",
          yaw: 0,
        });
        breathEnv += (1 - breathEnv) * (1 - Math.exp(-dtBreath * 3));
        const breathScale = BREATH_SCALE * breathEnv;
        deviceGroup.position.set(
          REST_POS.x + breathOut.offsetX * breathScale,
          REST_POS.y + breathOut.offsetY * breathScale,
          REST_POS.z + breathOut.offsetZ * breathScale,
        );
        deviceGroup.rotation.set(
          REST_ROT.x + breathOut.pitch * breathScale + tiltOffset.rx,
          REST_ROT.y + breathOut.yaw * breathScale + tiltOffset.ry,
          REST_ROT.z + breathOut.roll * breathScale + tiltOffset.rz,
        );
        breathDebug.y = breathOut.offsetY * breathScale;
        breathDebug.pitch = breathOut.pitch * breathScale;
        breathDebug.roll = breathOut.roll * breathScale;
        breathDebug.env = breathEnv;
      } else {
        breathWasOpen = false;
      }
      // Opt-in full-tablet rain: display glass + complete physical body.
      // Rain is active only while the tablet is raised/open in bad weather;
      // on lowering it stops accumulating and clears before unmount.
      const weather = stateRef.current.getWeather?.() ?? null;
      if (glassRain) {
        deviceGroup.updateMatrixWorld(true);
        glassRain.step(
          dtBreath,
          now / 1000,
          deviceGroup.matrixWorld,
          weather,
          power.on,
          anim.phase === "open" || anim.phase === "opening",
        );
      }
      // Display surface: UPDATE_ALWAYS while presented.
      try {
        display.draw(stateRef.current.getData(), now / 1000);
        displayTex.needsUpdate = true;
      } catch {
        /* data hiccup must not kill the stage loop */
      }
      void tmpV2;
      void tmpDir;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    // React to visible prop after mount without re-creating the stage.
    const stopWatch = window.setInterval(() => {
      if (disposed) return;
      if (!stateRef.current.visible && anim.phase === "open") beginClose();
      if (
        !stateRef.current.visible &&
        anim.phase === "closed"
      ) {
        window.clearInterval(stopWatch);
      }
    }, 50);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearInterval(stopWatch);
      observer.disconnect();
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      host.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      if (process.env.NODE_ENV !== "production") {
        delete (window as unknown as { __tabletPresenter?: unknown })
          .__tabletPresenter;
      }
      delete (window as unknown as { __tabletOverlayOpen?: boolean })
        .__tabletOverlayOpen;
      deviceGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          for (const m of mats) {
            if (m === screenMat) continue; // owned below via displayTex dispose
            (m as THREE.Material).dispose?.();
          }
        }
      });
      screenMat?.dispose();
      glassRain?.dispose();
      displayTex.dispose();
      brandingTex?.dispose();
      renderer.dispose();
      canvas.remove();
    };
    // Stage is created once per mount; visibility is polled via stateRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={hostRef}
      className={className}
      data-testid="tablet-presenter"
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        touchAction: "none",
      }}
    />
  );
}
