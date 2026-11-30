"use client";

export type InitTaskPriority = "critical" | "high" | "normal" | "idle";

export interface InitTask {
  id: string;
  name: string;
  priority: InitTaskPriority;
  execute?: () => Promise<void> | void;
  completion: Promise<void>;
  settle?: { resolve: () => void; reject: (error: unknown) => void };
  status: "pending" | "running" | "completed" | "cancelled";
  enqueuedAt: number;
  durationMs?: number;
}

export interface SchedulerMetrics {
  tasksCompleted: number;
  tasksPending: number;
  totalTaskDurationMs: number;
  longestTaskDurationMs: number;
  longestTaskName: string;
  lastYieldDurationMs: number;
}

const PRIORITY_ORDER: Record<InitTaskPriority, number> = {
  critical: 0,
  high: 1,
  normal: 2,
  idle: 3,
};

class ArchiveInitializationScheduler {
  private queue: InitTask[] = [];
  private taskMap = new Map<string, InitTask>();
  private isProcessing = false;
  private metrics: SchedulerMetrics = {
    tasksCompleted: 0,
    tasksPending: 0,
    totalTaskDurationMs: 0,
    longestTaskDurationMs: 0,
    longestTaskName: "none",
    lastYieldDurationMs: 0,
  };

  /** Max main-thread slice per frame in milliseconds before yielding */
  private frameBudgetMs = 8.0;

  /**
   * Enqueues an initialization task with a priority and unique ID.
   * If task ID has already completed or is pending, returns the existing status.
   */
  schedule(
    id: string,
    name: string,
    priority: InitTaskPriority,
    execute: () => Promise<void> | void,
  ): Promise<void> {
    const existing = this.taskMap.get(id);
    if (existing) {
      if (existing.status === "completed") return Promise.resolve();
      if (existing.status === "running" || existing.status === "pending") {
        return existing.completion;
      }
    }

    let resolveCompletion!: () => void;
    let rejectCompletion!: (error: unknown) => void;
    const completion = new Promise<void>((resolve, reject) => {
      resolveCompletion = resolve;
      rejectCompletion = reject;
    });
    const task: InitTask = {
      id,
      name,
      priority,
      execute,
      completion,
      settle: { resolve: resolveCompletion, reject: rejectCompletion },
      status: "pending",
      enqueuedAt: typeof performance !== "undefined" ? performance.now() : Date.now(),
    };

    this.taskMap.set(id, task);
    this.insertSorted(task);
    this.metrics.tasksPending = this.queue.length;

    this.triggerProcessing();
    return completion;
  }

  private insertSorted(task: InitTask) {
    const taskPriorityVal = PRIORITY_ORDER[task.priority];
    let inserted = false;
    for (let i = 0; i < this.queue.length; i++) {
      if (taskPriorityVal < PRIORITY_ORDER[this.queue[i].priority]) {
        this.queue.splice(i, 0, task);
        inserted = true;
        break;
      }
    }
    if (!inserted) {
      this.queue.push(task);
    }
  }

  cancel(id: string) {
    const task = this.taskMap.get(id);
    if (task && task.status === "pending") {
      task.status = "cancelled";
      task.execute = undefined;
      task.settle?.resolve();
      task.settle = undefined;
      this.queue = this.queue.filter((t) => t.id !== id);
      this.metrics.tasksPending = this.queue.length;
    }
  }

  boostPriority(id: string, newPriority: InitTaskPriority) {
    const task = this.taskMap.get(id);
    if (!task || task.status !== "pending") return;
    if (PRIORITY_ORDER[newPriority] < PRIORITY_ORDER[task.priority]) {
      task.priority = newPriority;
      const idx = this.queue.indexOf(task);
      if (idx !== -1) {
        this.queue.splice(idx, 1);
        this.insertSorted(task);
      }
    }
  }

  isCompleted(id: string): boolean {
    return this.taskMap.get(id)?.status === "completed";
  }

  /** New Archive entry: release pending captures and permit fixed IDs to run again. */
  reset() {
    for (const task of this.taskMap.values()) {
      if (task.status === "pending") this.cancel(task.id);
    }
    this.taskMap.clear();
    this.metrics = {
      tasksCompleted: 0, tasksPending: 0, totalTaskDurationMs: 0,
      longestTaskDurationMs: 0, longestTaskName: "none", lastYieldDurationMs: 0,
    };
  }

  /**
   * Slices an array of items across multiple frame ticks or idle callbacks,
   * processing `batchSize` items per slice to avoid main-thread blocking.
   */
  async scheduleChunked<T>(
    id: string,
    name: string,
    items: T[],
    processItem: (item: T, index: number) => Promise<void> | void,
    batchSize = 4,
    priority: InitTaskPriority = "normal"
  ): Promise<void> {
    return this.schedule(id, name, priority, async () => {
      for (let i = 0; i < items.length; i += batchSize) {
        const slice = items.slice(i, i + batchSize);
        for (let j = 0; j < slice.length; j++) {
          await processItem(slice[j], i + j);
        }
        // Yield execution to the browser rendering loop
        await new Promise((r) => {
          if (typeof window !== "undefined" && typeof (window as any).requestIdleCallback === "function") {
            (window as any).requestIdleCallback(r, { timeout: 16 });
          } else {
            setTimeout(r, 0);
          }
        });
      }
    });
  }

  /**
   * Executes heavy scene graph modifications in micro-batches across frame ticks.
   */
  async sliceSceneGraphModifications(
    tasks: Array<() => void>,
    batchSize = 4
  ): Promise<void> {
    for (let i = 0; i < tasks.length; i += batchSize) {
      const slice = tasks.slice(i, i + batchSize);
      for (const fn of slice) {
        fn();
      }
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  getMetrics(): SchedulerMetrics {
    return { ...this.metrics, tasksPending: this.queue.length };
  }

  private triggerProcessing() {
    if (this.isProcessing || this.queue.length === 0) return;
    this.isProcessing = true;

    const runSlice = (deadline?: IdleDeadline) => {
      void this.processSlice(deadline);
    };

    if (typeof window !== "undefined" && typeof (window as any).requestIdleCallback === "function") {
      (window as any).requestIdleCallback(runSlice, { timeout: 32 });
    } else if (typeof requestAnimationFrame !== "undefined") {
      requestAnimationFrame(() => setTimeout(runSlice, 0));
    } else {
      setTimeout(runSlice, 0);
    }
  }

  private async processSlice(deadline?: IdleDeadline) {
    const sliceStart = typeof performance !== "undefined" ? performance.now() : Date.now();

    while (this.queue.length > 0) {
      // Check time budget
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const elapsed = now - sliceStart;

      const hasIdleTime = deadline ? deadline.timeRemaining() > 2.0 : elapsed < this.frameBudgetMs;
      if (!hasIdleTime && elapsed >= this.frameBudgetMs) {
        // Yield to browser rendering loop to prevent Long Tasks (> 50ms)
        this.metrics.lastYieldDurationMs = +(elapsed).toFixed(2);
        break;
      }

      const task = this.queue.shift();
      if (!task || task.status === "cancelled") continue;

      task.status = "running";
      const taskStart = typeof performance !== "undefined" ? performance.now() : Date.now();

      try {
        await task.execute?.();
        task.settle?.resolve();
      } catch (err) {
        task.settle?.reject(err);
        console.warn(`[ArchiveInitScheduler] Execution error in "${task.name}":`, err);
      } finally {
        const taskEnd = typeof performance !== "undefined" ? performance.now() : Date.now();
        const taskDuration = taskEnd - taskStart;
        task.durationMs = +taskDuration.toFixed(2);
        task.status = "completed";
        // Completed task metadata must never keep a scene/renderer closure alive.
        task.execute = undefined;
        task.settle = undefined;

        if (this.taskMap.get(task.id) === task) {
          this.metrics.tasksCompleted += 1;
          this.metrics.totalTaskDurationMs += taskDuration;
          if (taskDuration > this.metrics.longestTaskDurationMs) {
            this.metrics.longestTaskDurationMs = +taskDuration.toFixed(2);
            this.metrics.longestTaskName = task.name;
          }
        }
      }
    }

    this.metrics.tasksPending = this.queue.length;
    this.isProcessing = false;

    if (this.queue.length > 0) {
      // Re-trigger for next idle frame
      this.triggerProcessing();
    }
  }

  /** Force synchronous wait for an array of task IDs (only used if immediately needed) */
  async waitFor(id: string): Promise<void> {
    const task = this.taskMap.get(id);
    if (!task || task.status === "completed") return;
    return new Promise((resolve) => {
      const check = () => {
        if (task.status === "completed" || task.status === "cancelled") {
          resolve();
        } else {
          setTimeout(check, 16);
        }
      };
      check();
    });
  }
}

export const archiveInitScheduler = new ArchiveInitializationScheduler();

if (typeof window !== "undefined") {
  (window as unknown as { __archiveInitScheduler?: ArchiveInitializationScheduler }).__archiveInitScheduler =
    archiveInitScheduler;
}
