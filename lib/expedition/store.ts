"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ROUTE_TUNING, routeBreak, simplifyRoute } from "./routes";
import type {
  ExpeditionRecord,
  FieldAnnotation,
  RouteSample,
} from "./types";

const MAX_RECORDS = 120;

export interface ExpeditionStore {
  /** Every finalized expedition, newest last. */
  records: ExpeditionRecord[];
  /** The expedition currently in the field, if any. */
  active: ExpeditionRecord | null;
  annotations: FieldAnnotation[];
  hydrated: boolean;
  begin: (record: ExpeditionRecord) => void;
  updateActive: (patch: Partial<ExpeditionRecord>) => void;
  pushIncident: (record: ExpeditionRecord, incident: ExpeditionRecord["incidents"][number]) => void;
  pushInjury: (record: ExpeditionRecord, injury: ExpeditionRecord["injuries"][number]) => void;
  finalize: (record: ExpeditionRecord) => void;
  appendRoute: (sample: RouteSample) => void;
  addAnnotation: (annotation: FieldAnnotation) => void;
  updateAnnotation: (id: string, patch: Partial<FieldAnnotation>) => void;
  removeAnnotation: (id: string) => void;
  setHydrated: (hydrated: boolean) => void;
}

export const useExpeditionStore = create<ExpeditionStore>()(
  persist(
    (set, get) => ({
      records: [],
      active: null,
      annotations: [],
      hydrated: false,
      setHydrated: (hydrated) => set({ hydrated }),
      begin: (record) =>
        set((state) => ({
          active: record,
          records: state.records,
        })),
      updateActive: (patch) =>
        set((state) => (state.active ? { active: { ...state.active, ...patch } } : state)),
      pushIncident: (record, incident) =>
        set((state) => ({
          active:
            state.active && state.active.id === record.id
              ? { ...state.active, incidents: [...state.active.incidents, incident] }
              : state.active,
        })),
      pushInjury: (record, injury) =>
        set((state) => ({
          active:
            state.active && state.active.id === record.id
              ? { ...state.active, injuries: [...state.active.injuries, injury] }
              : state.active,
        })),
      finalize: (record) =>
        set((state) => ({
          active: state.active && state.active.id === record.id ? null : state.active,
          records: [...state.records.filter((r) => r.id !== record.id), record].slice(-MAX_RECORDS),
        })),
      appendRoute: (sample) =>
        set((state) => {
          if (!state.active || ![sample.x, sample.y, sample.z, sample.t].every(Number.isFinite)) return state;
          const route = state.active.route;
          const last = route[route.length - 1];
          if (last) {
            const dx = sample.x - last.x;
            const dz = sample.z - last.z;
            if (
              !routeBreak(last, sample) &&
              Math.hypot(dx, dz) < ROUTE_TUNING.minDistance &&
              sample.t - last.t < ROUTE_TUNING.intervalMs
            ) {
              return state;
            }
          }
          const next = route.length >= ROUTE_TUNING.maxSamples ? simplifyRoute(route, state.active.incidents) : route.slice();
          next.push(sample);
          return { active: { ...state.active, route: next } };
        }),
      addAnnotation: (annotation) =>
        set((state) => ({ annotations: [...state.annotations, annotation] })),
      updateAnnotation: (id, patch) =>
        set((state) => ({
          annotations: state.annotations.map((a) =>
            a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a,
          ),
        })),
      removeAnnotation: (id) =>
        set((state) => ({ annotations: state.annotations.filter((a) => a.id !== id) })),
    }),
    {
      name: "vp.expedition.v1",
      version: 1,
      partialize: (state) => ({
        records: state.records,
        active: state.active,
        annotations: state.annotations,
      }),
      migrate: (persisted: unknown, version: number) => {
        // Version 1 is the first schema; unknown/older payloads keep their data
        // and gain the missing containers instead of being discarded.
        const data = (persisted ?? {}) as Partial<ExpeditionStore>;
        if (version < 1) {
          return {
            records: Array.isArray(data.records) ? data.records : [],
            active: data.active ?? null,
            annotations: Array.isArray(data.annotations) ? data.annotations : [],
          } as Partial<ExpeditionStore>;
        }
        return data as Partial<ExpeditionStore>;
      },
      onRehydrateStorage: () => (state) => state?.setHydrated(true),
    },
  ),
);

export function expeditionsForCase(caseId: string): ExpeditionRecord[] {
  return useExpeditionStore.getState().records.filter((r) => r.caseId === caseId);
}

export function nextExpeditionNumber(caseId: string): number {
  const existing = useExpeditionStore.getState().records.filter((r) => r.caseId === caseId);
  const active = useExpeditionStore.getState().active;
  const all = active && active.caseId === caseId ? [...existing, active] : existing;
  return all.reduce((max, r) => Math.max(max, r.number), 0) + 1;
}

export function annotationsForCase(caseId: string): FieldAnnotation[] {
  return useExpeditionStore.getState().annotations.filter((a) => a.caseId === caseId);
}
