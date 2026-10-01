"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import LoadingScreen from "@/components/boot/LoadingScreen";
import { bootTasks } from "@/lib/boot/bootTasks";

type BootSequenceProps = {
  onComplete: () => void;
};

export default function BootSequence({
  onComplete,
}: BootSequenceProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const runBoot = async () => {
      // Allow an intentional, restrained establishing breath (1000ms)
      // for the nocturnal rain to settle while genuine assets ready.
      const minSettle = new Promise<void>((resolve) => {
        window.setTimeout(resolve, 1000);
      });

      await Promise.all([
        ...bootTasks.map(async (task) => {
          try {
            await task.run();
          } catch {
            // Non-blocking fallback
          }
        }),
        minSettle,
      ]);

      if (!cancelled) {
        setReady(true);
      }
    };

    void runBoot();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleEnter = useCallback(() => {
    if (!ready) {
      return;
    }

    onComplete();
  }, [ready, onComplete]);

  return (
    <LoadingScreen
      ready={ready}
      onEnter={handleEnter}
    />
  );
}