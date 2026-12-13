/**
 * EnvironmentManager — environmental *state* for the framework layer.
 *
 * Actual environmental rendering (sky, fog, lights, HDRIs, post-processing)
 * stays in each environment and in `components/shared/`. This manager records
 * the state those systems already produce — active world, transition stage,
 * streaming pressure, recorded diagnostics — so the runtime has one place to
 * read "what is the environment doing right now" without owning any of it.
 *
 * It deliberately does not create lights, fog, sky or post-processing passes.
 */

export type EnvironmentPhase =
  | "boot"
  | "archive"
  | "transition"
  | "case"
  | "loading"
  | "ready"
  | "error";

export interface EnvironmentSnapshot {
  phase: EnvironmentPhase;
  activeWorldId: string | null;
  pendingWorldId: string | null;
  diagnostics: Readonly<Record<string, string>>;
  updatedAt: number;
}

export class EnvironmentManager {
  private phase: EnvironmentPhase = "boot";
  private activeWorldId: string | null = null;
  private pendingWorldId: string | null = null;
  private readonly diagnostics = new Map<string, string>();
  private updatedAt = 0;

  start(): void {
    this.touch();
  }

  stop(): void {
    this.phase = "boot";
    this.diagnostics.clear();
    this.touch();
  }

  setPhase(phase: EnvironmentPhase): void {
    this.phase = phase;
    this.touch();
  }

  setActiveWorld(worldId: string | null): void {
    this.activeWorldId = worldId;
    this.touch();
  }

  setPendingWorld(worldId: string | null): void {
    this.pendingWorldId = worldId;
    if (worldId && this.phase !== "ready") this.phase = "transition";
    this.touch();
  }

  recordDiagnostic(key: string, value: string): void {
    this.diagnostics.set(key, value);
    this.touch();
  }

  clearDiagnostic(key: string): void {
    this.diagnostics.delete(key);
    this.touch();
  }

  getSnapshot(): EnvironmentSnapshot {
    return {
      phase: this.phase,
      activeWorldId: this.activeWorldId,
      pendingWorldId: this.pendingWorldId,
      diagnostics: Object.fromEntries(this.diagnostics),
      updatedAt: this.updatedAt,
    };
  }

  private touch(): void {
    this.updatedAt = Date.now();
  }
}
