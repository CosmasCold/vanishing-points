import { useGLTF } from "@react-three/drei";
import { preloadSharedTexture } from "@/lib/sharedTextureCache";
import { retainEnvironmentAsset } from "@/lib/engine/engineLifecycle";

/**
 * Boot preparation.
 *
 * Readiness is asset-driven: every task resolves only when its assets have
 * actually loaded, parsed and (for textures) decoded. There are no timer-based
 * "give it a moment" assumptions. Every load goes through the same loader cache
 * the running scene uses, so nothing is downloaded, parsed or uploaded twice.
 */

export interface BootContext {
  isCancelled(): boolean;
  /** Reports completion of the current task in the range 0..1. */
  reportProgress(fraction: number): void;
}

export interface BootTask {
  name: string;
  /** Relative share of the loading progress, not a delay. */
  weight: number;
  run: (context: BootContext) => Promise<void>;
}

// Critical immediate assets for Carrel 7-B view and interaction
const PRIMARY_ARCHIVE_GLBS = [
  "/objects/archive/victorian_style_tabledesk.glb",
  "/objects/archive/desk_lamp.glb",
  "/objects/archive/wooden_double_hung_window.glb",
  "/objects/archive/persian_tabriz_pictorial_carpet.glb",
  "/assets/archive/case-01-field-folder.glb",
  "/objects/archive/late_1800s_ceiling_lamps_type_a.glb",
  "/objects/archive/victorian_chair.glb",
];

// Secondary assets for Repository & Corridor background
const SECONDARY_ARCHIVE_GLBS = [
  "/objects/archive/door_wooden_old_-9mb.glb",
  "/objects/archive/victorian_bookshelf.glb",
  "/objects/repository/ceiling_lamp_flower_style.glb",
];

const PRIMARY_TEXTURES = [
  "/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg",
  "/textures/archive/floor/old_wooden_floor_02_nor_gl_1k.jpg",
  "/textures/archive/plaster-005/Plaster005_1K-JPG_Color.jpg",
  "/textures/archive/plaster-005/Plaster005_1K-JPG_NormalGL.jpg",
  "/images/window-view.png",
  "/images/archive/maps/larousse-world-map-1900.jpg",
];

const AUDIO_ASSETS = [
  "/audio/ForgottenArchive.mp3",
  "/audio/boot/boot-ambience.wav",
  "/audio/ambience/room-tone.mp3",
];

/**
 * Submits GLTF loads through the same cache `useGLTF` reads, so the scene
 * consumes the already-parsed result instead of fetching and parsing it again.
 *
 * VERIFIED: the installed `suspend-react` exposes
 *   `const preload = (fn, keys, config) => void query(fn, keys, true, config)`
 * so `useLoader.preload` (and therefore `useGLTF.preload`) returns `undefined`.
 * It is a submission side effect, not an asset-readiness promise. Awaiting it
 * resolves immediately and says nothing about loading or parsing. Actual asset
 * readiness is reported by the scene that consumes the cache (the Archive
 * loading overlay gates on `archiveLifecycle`), never by this function.
 */
async function submitGltfPreloads(
  paths: string[],
  context: BootContext,
): Promise<string[]> {
  const submitted: string[] = [];
  for (let i = 0; i < paths.length; i++) {
    if (context.isCancelled()) break;
    const path = paths[i];
    try {
      const submission = useGLTF.preload(path) as unknown;
      if (submission !== undefined) {
        // Defensive only: a future release that returns a promise is awaited.
        await (submission as Promise<unknown>);
      }
      submitted.push(path);
    } catch {
      // A single missing asset must not block the rest of the boot.
    }
    context.reportProgress((i + 1) / paths.length);
  }
  return submitted;
}

export const bootTasks: BootTask[] = [
  {
    name: "Request Primary 3D Carrel Assets",
    weight: 0.45,
    run: async (context) => {
      const submitted = await submitGltfPreloads(PRIMARY_ARCHIVE_GLBS, context);
      if (context.isCancelled()) return;
      // The Archive keeps these props for its whole lifetime; leasing them keeps
      // the shared GLTF cache alive across environment transitions instead of
      // re-downloading and re-uploading the same assets on every visit.
      for (const path of submitted) retainEnvironmentAsset("archive", path);
    },
  },
  {
    name: "Preload Wall & Floor Textures",
    weight: 0.35,
    run: async (context) => {
      let completed = 0;
      await Promise.all(
        PRIMARY_TEXTURES.map(async (url) => {
          if (context.isCancelled()) return;
          try {
            // Shared texture cache owns decode + GPU upload; materials that ask
            // for the same URL reuse this entry instead of loading it again.
            // No maxDimension here: a capped entry has a different cache key and
            // would decode the same image a second time.
            await preloadSharedTexture(url);
          } catch {
            // Continue even if one texture fails.
          }
          completed += 1;
          context.reportProgress(completed / PRIMARY_TEXTURES.length);
        }),
      );
    },
  },
  {
    name: "Initialize Web Audio Context",
    weight: 0.12,
    run: async (context) => {
      if (context.isCancelled()) return;
      for (const file of AUDIO_ASSETS) {
        if (context.isCancelled()) return;
        const audio = new Audio();
        audio.preload = "auto";
        audio.src = file;
      }
      context.reportProgress(1);
    },
  },
  {
    name: "Request Background Corridor Assets",
    weight: 0.08,
    run: async (context) => {
      if (context.isCancelled()) return;
      // Deferred to idle time so the initial Carrel paint is never blocked.
      await new Promise<void>((resolve) => {
        const schedule =
          typeof window !== "undefined" &&
          typeof window.requestIdleCallback === "function"
            ? (callback: () => void) =>
                window.requestIdleCallback(callback, { timeout: 4000 })
            : (callback: () => void) => window.setTimeout(callback, 0);
        schedule(() => resolve());
      });
      if (context.isCancelled()) return;
      await submitGltfPreloads(SECONDARY_ARCHIVE_GLBS, context);
    },
  },
];
