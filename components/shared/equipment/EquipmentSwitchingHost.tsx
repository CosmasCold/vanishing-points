"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { inputManager } from "@/lib/input/InputManager";
import { useGameStore } from "@/stores/gameStore";
import type { EquipmentId } from "@/lib/equipment/equipmentRegistry";
import { EQUIPMENT_SHORTCUT_IDS } from "@/lib/equipment/equipmentSwitching";
import { useEquipmentStore } from "@/lib/equipment/equipmentStore";
import {
  cycleEquipment,
  equipmentSwitchBlockReason,
  EQUIPMENT_PRESENTATION,
  fieldAvailableEquipmentIds,
  ownedEquipmentIds,
  switchToEquipment,
  syncEquipmentWorld,
  toggleActiveEquipment,
  toggleActiveEquipmentMode,
} from "@/lib/equipment/equipmentSwitching";
import { syncEquipmentInventory } from "@/lib/equipment/equipmentCustody";
import {
  confirmWheelSession,
  moveWheelSelection,
  openWheelSession,
} from "@/lib/equipment/equipmentWheel";
import { useInventoryStore } from "@/stores/inventoryStore";
import { EquipmentRadialWheel } from "./EquipmentRadialWheel";
import { EquipmentSwitchingHUD } from "./EquipmentSwitchingHUD";

const MOVE_THRESHOLD = 34;

/**
 * Global host for universal equipment switching: direct shortcuts, cycling,
 * hold-to-open radial wheel and the active-equipment HUD. Mount once in GameShell.
 */
export default function EquipmentSwitchingHost() {
  const sessionPhase = useGameStore((s) => s.session.phase);
  const currentCaseId = useGameStore((s) => s.session.currentCaseId);
  const worldId =
    sessionPhase === "case" ? currentCaseId : sessionPhase === "archive" ? "archive" : null;

  const activeToolId = useEquipmentStore((s) => s.activeToolId);
  const narrativeTools = useGameStore((s) => s.narrativeTools);
  const invItems = useInventoryStore((s) => s.items);
  void narrativeTools;
  void invItems;
  const [wheelOpen, setWheelOpen] = useState(false);
  const [wheelItems, setWheelItems] = useState<EquipmentId[]>([]);
  const [wheelSelected, setWheelSelected] = useState<EquipmentId | null>(null);
  const [keyLabel, setKeyLabel] = useState(() => inputManager.bindingLabel("equipmentWheel") || "G");

  const openRef = useRef(false);
  const itemsRef = useRef<EquipmentId[]>([]);
  const selectedRef = useRef<EquipmentId | null>(null);
  const moveAccum = useRef({ x: 0, y: 0 });

  // Reconcile narrative tool grants into real inventory equipment records.
  useEffect(() => {
    const created = syncEquipmentInventory();
    if (created.length) {
      const names = created.map((id) => EQUIPMENT_PRESENTATION[id]?.name ?? id).join(", ");
      useEquipmentStore.getState().setSwitchNotice(
        `${names} acquired — inspect it in the Archive inventory`,
        "ok",
      );
    }
  }, [narrativeTools]);

  useEffect(() => {
    syncEquipmentWorld(worldId);
  }, [worldId]);

  useEffect(() => inputManager.subscribe(() => {
    setKeyLabel(inputManager.bindingLabel("equipmentWheel") || "G");
  }), []);

  const applyItems = useCallback((items: EquipmentId[], selected: EquipmentId | null) => {
    itemsRef.current = items;
    selectedRef.current = selected;
    setWheelItems(items);
    setWheelSelected(selected);
  }, []);

  const stepSelection = useCallback((delta: 1 | -1) => {
    const next = moveWheelSelection(
      { open: openRef.current, items: itemsRef.current, selectedId: selectedRef.current },
      delta,
    );
    selectedRef.current = next.selectedId;
    setWheelSelected(next.selectedId);
  }, []);

  const closeWheel = useCallback(() => {
    openRef.current = false;
    setWheelOpen(false);
    moveAccum.current = { x: 0, y: 0 };
  }, []);

  const openWheel = useCallback(() => {
    if (openRef.current) return;
    const items = fieldAvailableEquipmentIds();
    if (!items.length) {
      useEquipmentStore.getState().setSwitchNotice("No field equipment acquired", "warn");
      return;
    }
    const blocked = equipmentSwitchBlockReason();
    if (blocked) {
      useEquipmentStore.getState().setSwitchNotice(blocked, "warn");
      return;
    }
    const current = useEquipmentStore.getState().activeToolId;
    const session = openWheelSession(items, current);
    applyItems(session.items, session.selectedId);
    moveAccum.current = { x: 0, y: 0 };
    openRef.current = true;
    setWheelOpen(true);
  }, [applyItems]);

  const confirmWheel = useCallback(() => {
    const confirmed = confirmWheelSession({
      open: openRef.current,
      items: itemsRef.current,
      selectedId: selectedRef.current,
    });
    closeWheel();
    if (confirmed) switchToEquipment(confirmed);
  }, [closeWheel]);

  // Action bindings through the single InputManager owner.
  useEffect(() => {
    const subs: Array<() => void> = [];
    subs.push(inputManager.subscribeAction("equipment", () => {
      if (openRef.current) return;
      const ctx = inputManager.getContext();
      if (ctx !== "EXPLORATION" && ctx !== "AWAITING_POINTER_LOCK") return;
      toggleActiveEquipment();
    }));
    subs.push(inputManager.subscribeAction("equipmentNext", () => {
      if (openRef.current) { stepSelection(1); return; }
      if (inputManager.getContext() !== "EXPLORATION") return;
      cycleEquipment(1);
    }));
    subs.push(inputManager.subscribeAction("equipmentPrev", () => {
      if (openRef.current) { stepSelection(-1); return; }
      if (inputManager.getContext() !== "EXPLORATION") return;
      cycleEquipment(-1);
    }));
    for (const [action, id] of Object.entries(EQUIPMENT_SHORTCUT_IDS) as Array<
      [keyof typeof EQUIPMENT_SHORTCUT_IDS, EquipmentId]
    >) {
      subs.push(inputManager.subscribeAction(action, () => {
        if (openRef.current) {
          if (itemsRef.current.includes(id)) {
            selectedRef.current = id;
            setWheelSelected(id);
          }
          return;
        }
        if (inputManager.getContext() !== "EXPLORATION") return;
        switchToEquipment(id);
      }));
    }
    subs.push(inputManager.subscribeAction("equipmentMode", () => {
      if (inputManager.getContext() !== "EXPLORATION") return;
      const result = toggleActiveEquipmentMode();
      if (result.ok) useEquipmentStore.getState().setSwitchNotice(result.reason, "info");
    }));
    subs.push(inputManager.subscribeActionPhase("equipmentWheel", (phase) => {
      if (inputManager.getContext() !== "EXPLORATION") {
        if (phase !== "down") closeWheel();
        return;
      }
      if (phase === "down") openWheel();
      else if (phase === "up") confirmWheel();
      else closeWheel();
    }));
    return () => subs.forEach((unsub) => unsub());
  }, [openWheel, confirmWheel, closeWheel, stepSelection]);

  // Selection direction from held pointer movement, arrows and Escape cancel.
  useEffect(() => {
    if (!wheelOpen) return;
    const onMove = (event: MouseEvent) => {
      const dx = event.movementX ?? 0;
      const dy = event.movementY ?? 0;
      if (!dx && !dy) return;
      moveAccum.current.x += dx;
      moveAccum.current.y += dy;
      const { x, y } = moveAccum.current;
      if (Math.abs(x) < MOVE_THRESHOLD && Math.abs(y) < MOVE_THRESHOLD) return;
      if (Math.abs(x) >= Math.abs(y)) {
        stepSelection(x > 0 ? 1 : -1);
      } else {
        stepSelection(y > 0 ? 1 : -1);
      }
      moveAccum.current = { x: 0, y: 0 };
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeWheel();
        return;
      }
      if (event.code === "ArrowRight" || event.code === "ArrowDown") {
        event.preventDefault();
        event.stopImmediatePropagation();
        stepSelection(1);
      } else if (event.code === "ArrowLeft" || event.code === "ArrowUp") {
        event.preventDefault();
        event.stopImmediatePropagation();
        stepSelection(-1);
      }
    };
    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      closeWheel();
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("contextmenu", onContextMenu, true);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("contextmenu", onContextMenu, true);
    };
  }, [wheelOpen, stepSelection, closeWheel]);

  const safeActive = activeToolId && ownedEquipmentIds().includes(activeToolId) ? activeToolId : null;

  return (
    <>
      <EquipmentRadialWheel
        open={wheelOpen}
        items={wheelItems}
        selectedId={wheelSelected}
        activeId={safeActive}
        keyLabel={keyLabel}
      />
      <EquipmentSwitchingHUD />
    </>
  );
}
