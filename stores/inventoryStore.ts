"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type InventoryCategory =
  | "physical"
  | "sample"
  | "document"
  | "access"
  | "equipment";

export type InventoryStorage = "carried" | "archive" | "unavailable";

export interface InventoryItemInstance {
  instanceId: string;
  itemId: string;
  category: InventoryCategory;
  name: string;
  description: string;
  caseId: string | null;
  acquiredAt: string;
  storage: InventoryStorage;
  examined: boolean;
  metadata: Record<string, unknown>;
}

interface InventoryState {
  items: InventoryItemInstance[];
  addItem: (item: Omit<InventoryItemInstance, "instanceId" | "acquiredAt" | "examined"> & Partial<Pick<InventoryItemInstance, "instanceId" | "acquiredAt" | "examined">>) => string;
  removeItem: (instanceId: string) => void;
  examineItem: (instanceId: string) => void;
  setStorage: (instanceId: string, storage: InventoryStorage) => void;
  itemsByCategory: (category: InventoryCategory) => InventoryItemInstance[];
  resetInventory: () => void;
}

function reconcileInventorySave(persisted: unknown, current: InventoryState): InventoryState {
  const saved = (persisted ?? {}) as Partial<InventoryState>;
  return {
    ...current,
    items: Array.isArray(saved.items) ? saved.items : current.items,
  };
}

export const useInventoryStore = create<InventoryState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) => {
        const instanceId = item.instanceId ?? `inv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        const acquiredAt = item.acquiredAt ?? new Date().toISOString();
        const examined = item.examined ?? false;
        set((state) => ({
          items: [
            {
              instanceId,
              itemId: item.itemId,
              category: item.category,
              name: item.name,
              description: item.description,
              caseId: item.caseId,
              acquiredAt,
              storage: item.storage,
              examined,
              metadata: item.metadata ?? {},
            },
            ...state.items,
          ],
        }));
        return instanceId;
      },
      removeItem: (instanceId) =>
        set((state) => ({ items: state.items.filter((item) => item.instanceId !== instanceId) })),
      examineItem: (instanceId) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.instanceId === instanceId ? { ...item, examined: true } : item,
          ),
        })),
      setStorage: (instanceId, storage) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.instanceId === instanceId ? { ...item, storage } : item,
          ),
        })),
      itemsByCategory: (category) => get().items.filter((item) => item.category === category),
      resetInventory: () => set({ items: [] }),
    }),
    {
      name: "vp.inventory.v1",
      version: 1,
      merge: reconcileInventorySave,
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

if (typeof window !== "undefined") {
  (window as unknown as { __vpInventoryStore?: typeof useInventoryStore }).__vpInventoryStore = useInventoryStore;
}
