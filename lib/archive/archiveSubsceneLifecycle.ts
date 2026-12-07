import type { ArchiveSubsceneId } from "./archiveSubsceneLayout";

export type SubsceneState = "Unloaded" | "Loading" | "Preparing" | "Ready" | "Active" | "Retained" | "Released";
export type ManagedArchiveSubscene = ArchiveSubsceneId;
export interface SubsceneRecord {
  state: SubsceneState;
  epoch: number;
  /** Native rendering residency, independent of a reusable CPU construction. */
  mounted: boolean;
  prepared: boolean;
  active: boolean;
  demanded: boolean;
  lastDemandAt: number;
  error?: string;
}

/** Small deterministic state machine; rendering, loading and ownership are adapters. */
export class ArchiveSubsceneLifecycle {
  readonly records: Record<ManagedArchiveSubscene, SubsceneRecord> = {
    "carrel-repository": this.empty(), "east-corridor": this.empty(), "west-corridor": this.empty(),
    stairwell: this.empty(), floor2: this.empty(), floor1: this.empty(), basement: this.empty(), floor4: this.empty(),
  };
  readonly events: { id: ManagedArchiveSubscene; state: SubsceneState; at: number; epoch: number }[] = [];
  private changed: () => void;
  private now: () => number;
  constructor(changed: () => void = () => {}, now = () => performance.now()) { this.changed = changed; this.now = now; }
  private empty(): SubsceneRecord {
    return { state: "Unloaded", epoch: 0, mounted: false, prepared: false, active: false, demanded: false, lastDemandAt: 0 };
  }
  private transition(id: ManagedArchiveSubscene, state: SubsceneState) {
    const record = this.records[id];
    if (record.state === state) return;
    record.state = state;
    this.events.push({ id, state, at: this.now(), epoch: record.epoch });
    if (this.events.length > 256) this.events.shift();
    this.changed();
  }
  demand(id: ManagedArchiveSubscene, active: boolean) {
    const record = this.records[id];
    record.demanded = true; record.active = active; record.lastDemandAt = this.now();
    if (record.state === "Unloaded" || record.state === "Released") {
      record.epoch++; record.error = undefined; this.transition(id, "Loading");
    } else if (record.prepared) this.transition(id, active ? "Active" : "Retained");
    return record.epoch;
  }
  loaded(id: ManagedArchiveSubscene, epoch: number) {
    const record = this.records[id];
    if (!this.current(id, epoch)) return false;
    record.mounted = true; this.changed(); return true;
  }
  preparing(id: ManagedArchiveSubscene, epoch: number) {
    if (!this.current(id, epoch)) return false;
    this.transition(id, "Preparing"); return true;
  }
  ready(id: ManagedArchiveSubscene, epoch: number) {
    if (!this.current(id, epoch)) return false;
    const record = this.records[id]; record.prepared = true;
    this.transition(id, "Ready");
    this.transition(id, record.active ? "Active" : "Retained"); return true;
  }
  current(id: ManagedArchiveSubscene, epoch: number) {
    const record = this.records[id]; return record.epoch === epoch && record.state !== "Released" && record.state !== "Unloaded";
  }
  undemand(id: ManagedArchiveSubscene) {
    const record = this.records[id]; record.demanded = false; record.active = false;
    if (record.prepared) this.transition(id, "Retained");
  }
  canRelease(id: ManagedArchiveSubscene, graceMs = 2000) {
    const r = this.records[id]; return !r.demanded && r.prepared && this.now() - r.lastDemandAt >= graceMs;
  }
  release(id: ManagedArchiveSubscene) {
    const r = this.records[id]; r.epoch++; r.mounted = false; r.prepared = false; r.active = false; r.demanded = false;
    this.transition(id, "Released");
  }
  fail(id: ManagedArchiveSubscene, epoch: number, error: unknown) {
    if (!this.current(id, epoch)) return;
    this.records[id].error = String(error); this.changed();
  }
  snapshot() { return Object.fromEntries(Object.entries(this.records).map(([id, r]) => [id, { ...r }])); }
}
