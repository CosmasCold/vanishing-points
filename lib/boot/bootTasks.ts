import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

export interface BootTask {
  name: string;
  weight: number;
  run: () => Promise<void>;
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

export const bootTasks: BootTask[] = [
  {
    name: "Preload Primary 3D Carrel Assets",
    weight: 0.45,
    run: async () => {
      // Preload primary room GLBs
      PRIMARY_ARCHIVE_GLBS.forEach((path) => {
        try {
          useGLTF.preload(path);
        } catch {
          // Non-blocking
        }
      });

      // Secondary assets scheduled in deferred background callback
      if (typeof window !== "undefined") {
        const defer = (fn: () => void) => {
          if (typeof (window as any).requestIdleCallback === "function") {
            (window as any).requestIdleCallback(fn, { timeout: 6000 });
          } else {
            setTimeout(fn, 200);
          }
        };
        SECONDARY_ARCHIVE_GLBS.forEach((path) => {
          defer(() => {
            try {
              useGLTF.preload(path);
            } catch {}
          });
        });
      }

      // Allow browser to process
      await new Promise((resolve) => setTimeout(resolve, 80));
    },
  },
  {
    name: "Preload Wall & Floor Textures",
    weight: 0.35,
    run: async () => {
      const loader = new THREE.TextureLoader();
      const promises = PRIMARY_TEXTURES.map((url) => {
        return new Promise<void>((resolve) => {
          loader.load(
            url,
            () => resolve(),
            undefined,
            () => resolve() // Continue even if one texture fails
          );
        });
      });
      await Promise.all(promises);
    },
  },
  {
    name: "Initialize Web Audio Context",
    weight: 0.20,
    run: async () => {
      // Warm up audio buffer handles without blocking gesture lock
      const audioFiles = [
        "/audio/ForgottenArchive.mp3",
        "/audio/boot/boot-ambience.wav",
        "/audio/ambience/room-tone.mp3",
      ];
      audioFiles.forEach((file) => {
        const audio = new Audio();
        audio.preload = "auto";
        audio.src = file;
      });
    },
  },
];