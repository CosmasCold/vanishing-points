"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import LoadingScreen from "@/components/boot/LoadingScreen";
import { bootTasks } from "@/lib/boot/bootTasks";

type TaskState =
  | "pending"
  | "running"
  | "complete";

type LoadingTask = {
  id: string;
  label: string;
  state: TaskState;
};

type BootSequenceProps = {
  onComplete: () => void;
};

export default function BootSequence({
  onComplete,
}: BootSequenceProps) {
  const [tasks, setTasks] =
    useState<LoadingTask[]>(() =>
      bootTasks.map((task) => ({
        id: task.id,
        label: task.label,
        state: "pending",
      })),
    );

  const [ready, setReady] =
    useState(false);

  useEffect(() => {
    let cancelled = false;

    const runBoot = async () => {
      for (const task of bootTasks) {
        if (cancelled) {
          return;
        }

        setTasks((current) =>
          current.map((item) =>
            item.id === task.id
              ? {
                  ...item,
                  state: "running",
                }
              : item,
          ),
        );

        await task.run();

        if (cancelled) {
          return;
        }

        setTasks((current) =>
          current.map((item) =>
            item.id === task.id
              ? {
                  ...item,
                  state: "complete",
                }
              : item,
          ),
        );
      }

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
      tasks={tasks}
      audioStatus="offline"
      ready={ready}
      onEnter={handleEnter}
    />
  );
}