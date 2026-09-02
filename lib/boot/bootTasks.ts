import { bootAudio } from "@/lib/boot/audio/bootAudio";

export type BootTask = {
  id: string;
  label: string;
  duration: number;
  run: () => Promise<void>;
};

export const bootTasks: BootTask[] = [
  {
    id: "archive-index",
    label: "ARCHIVE INDEX",
    duration: 900,
    run: async () => {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 900);
      });

      await bootAudio.playInitializationTone();
    },
  },

  {
    id: "record-store",
    label: "RECORD STORE",
    duration: 850,
    run: async () => {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 850);
      });

      await bootAudio.playInitializationTone();
    },
  },

  {
    id: "persistence",
    label: "PERSISTENCE",
    duration: 950,
    run: async () => {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 950);
      });

      await bootAudio.playInitializationTone();
    },
  },

  {
    id: "observation",
    label: "OBSERVATION",
    duration: 1000,
    run: async () => {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 1000);
      });

      await bootAudio.playInitializationTone();
    },
  },
];