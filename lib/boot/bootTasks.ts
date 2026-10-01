import { bootAudio } from "@/lib/boot/audio/bootAudio";

export type BootTask = {
  id: string;
  label: string;
  duration?: number;
  run: () => Promise<void>;
};

export const bootTasks: BootTask[] = [
  {
    id: "typography",
    label: "ARCHIVAL TYPOGRAPHY",
    run: async () => {
      if (typeof document !== "undefined" && "fonts" in document) {
        try {
          await document.fonts.ready;
        } catch {
          // Non-blocking fallback
        }
      }
    },
  },
  {
    id: "environment",
    label: "NOCTURNAL PLATE",
    run: async () => {
      if (typeof window !== "undefined") {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.src = "/assets/boot/archive-night.png";
          if (img.complete) {
            resolve();
          } else {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          }
        });
      }
    },
  },
  {
    id: "acoustic",
    label: "ACOUSTIC BED",
    run: async () => {
      await bootAudio.initialize();
    },
  },
  {
    id: "archive-surface",
    label: "ARCHIVE SURFACE",
    run: async () => {
      if (typeof window !== "undefined") {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.src = "/images/window-view.png";
          if (img.complete) {
            resolve();
          } else {
            img.onload = () => resolve();
            img.onerror = () => resolve();
          }
        });
      }
    },
  },
];