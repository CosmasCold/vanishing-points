"use client";

import { useCallback, useEffect, useState } from "react";

import LoadingScreen, { type BootExit } from "@/components/boot/LoadingScreen";
import { bootTasks } from "@/lib/boot/bootTasks";
import { createWarmupLifetime } from "@/lib/engine/engineLifecycle";

type BootSequenceProps = {
  onComplete: (exit: BootExit) => void;
};

/**
 * Drives boot tasks under the shared lifecycle: progress is weighted by real
 * asset readiness, and unmounting cancels every in-flight load so a retired
 * boot sequence cannot finish downloading or publish readiness.
 */
export default function BootSequence({ onComplete }: BootSequenceProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const lifetime = createWarmupLifetime();
    const totalWeight = bootTasks.reduce((sum, task) => sum + task.weight, 0) || 1;

    const runBoot = async () => {
      const completion = new Array<number>(bootTasks.length).fill(0);

      const publishProgress = () => {
        if (lifetime.cancelled) return;
        const weighted = bootTasks.reduce(
          (sum, task, index) => sum + task.weight * completion[index],
          0,
        );
        window.dispatchEvent(
          new CustomEvent("vp:boot-progress", {
            detail: { progress: Math.min(1, weighted / totalWeight) },
          }),
        );
      };

      await Promise.all(
        bootTasks.map(async (task, index) => {
          if (lifetime.cancelled) return;
          try {
            await task.run({
              isCancelled: () => lifetime.cancelled,
              reportProgress: (fraction) => {
                const next = Math.max(
                  completion[index],
                  Math.min(1, fraction),
                );
                completion[index] = next;
                publishProgress();
              },
            });
          } catch {
            // Non-blocking fallback: the scene resolves any missing asset lazily.
          }
        }),
      );

      if (lifetime.cancelled) return;
      publishProgress();
      if (!lifetime.cancelled) setReady(true);
    };

    void runBoot();

    return () => {
      lifetime.cancelled = true;
    };
  }, []);

  const handleEnter = useCallback(
    (exit: BootExit) => {
      if (!ready) {
        return;
      }

      onComplete(exit);
    },
    [ready, onComplete],
  );

  return (
    <LoadingScreen
      ready={ready}
      onEnter={handleEnter}
    />
  );
}
