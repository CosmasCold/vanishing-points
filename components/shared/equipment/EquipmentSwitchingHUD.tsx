"use client";

import React, { useEffect, useState } from "react";
import { useEquipmentStore } from "@/lib/equipment/equipmentStore";
import { useLaserPrismStore } from "@/lib/equipment/laserPrismStore";
import { useUvLampStore } from "@/lib/equipment/uvLampStore";
import { useTimingCalibratorStore } from "@/lib/equipment/timingCalibratorStore";
import {
  activeEquipmentStatus,
  EQUIPMENT_PRESENTATION,
  isEquipmentOwned,
} from "@/lib/equipment/equipmentSwitching";
import { EquipmentIcon } from "./EquipmentIcons";

/**
 * Compact active-equipment indicator. Shows icon, name, mode and status for the
 * single active instrument, plus brief switch feedback.
 */
export function EquipmentSwitchingHUD() {
  const activeToolId = useEquipmentStore((s) => s.activeToolId);
  const worldId = useEquipmentStore((s) => s.worldId);
  const stage = useEquipmentStore((s) => s.stage);
  const recording = useEquipmentStore((s) => s.recording);
  const monitoring = useEquipmentStore((s) => s.monitoring);
  const laserStage = useLaserPrismStore((s) => s.stage);
  const uvMode = useUvLampStore((s) => s.mode);
  const timingMode = useTimingCalibratorStore((s) => s.mode);
  const notice = useEquipmentStore((s) => s.switchNotice);
  const [visibleNotice, setVisibleNotice] = useState<{ key: number; message: string; tone: string } | null>(null);

  // Re-evaluate status when any backing store changes.
  void worldId;
  void stage;
  void recording;
  void monitoring;
  void laserStage;
  void uvMode;
  void timingMode;

  useEffect(() => {
    if (!notice) return;
    setVisibleNotice({ key: notice.id, message: notice.message, tone: notice.tone });
    const t = window.setTimeout(() => setVisibleNotice(null), 2000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const showActive = activeToolId && isEquipmentOwned(activeToolId) ? activeToolId : null;
  const status = showActive ? activeEquipmentStatus(showActive) : null;
  const def = showActive ? EQUIPMENT_PRESENTATION[showActive] : null;

  return (
    <>
      <style>{`
        @keyframes vpEquipHudIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
        @keyframes vpEquipNoticeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
      `}</style>
      {showActive && def && status && (
        <div
          data-testid="vp-equipment-indicator"
          aria-live="polite"
          style={{
            position: "fixed",
            right: 22,
            bottom: 84,
            zIndex: 40,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "8px 12px 8px 10px",
            borderRadius: 8,
            background: "rgba(8, 12, 14, 0.66)",
            border: "1px solid rgba(190, 205, 200, 0.16)",
            boxShadow: "0 10px 26px rgba(0, 0, 0, 0.35)",
            backdropFilter: "blur(8px)",
            color: "#d6e0dd",
            pointerEvents: "none",
            animation: "vpEquipHudIn 180ms ease-out",
          }}
        >
          <span
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 28,
              height: 28,
              borderRadius: 6,
              background: "rgba(201, 154, 69, 0.1)",
              border: "1px solid rgba(201, 154, 69, 0.28)",
              color: "#d8b06a",
              flexShrink: 0,
            }}
          >
            <EquipmentIcon id={showActive} size={18} />
          </span>
          <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.25 }}>
            <span
              style={{
                fontFamily: "var(--font-mono, ui-monospace, monospace)",
                fontSize: 10,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#e2e9e6",
              }}
            >
              {def.name}
            </span>
            <span
              style={{
                fontFamily: "var(--font-mono, ui-monospace, monospace)",
                fontSize: 10,
                letterSpacing: "0.08em",
                color: "#93a8a4",
              }}
            >
              {status.mode ? `${status.mode} · ` : ""}
              {status.status}
            </span>
          </span>
        </div>
      )}
      {visibleNotice && (
        <div
          key={visibleNotice.key}
          data-testid="vp-equipment-notice"
          role="status"
          style={{
            position: "fixed",
            left: "50%",
            bottom: 58,
            transform: "translateX(-50%)",
            zIndex: 44,
            pointerEvents: "none",
            padding: "7px 14px",
            borderRadius: 6,
            background: "rgba(9, 14, 16, 0.86)",
            border:
              visibleNotice.tone === "warn"
                ? "1px solid rgba(217, 114, 92, 0.42)"
                : visibleNotice.tone === "ok"
                  ? "1px solid rgba(201, 154, 69, 0.4)"
                  : "1px solid rgba(154, 178, 176, 0.24)",
            color:
              visibleNotice.tone === "warn"
                ? "#ebb3a5"
                : visibleNotice.tone === "ok"
                  ? "#e6c98f"
                  : "#cad8d6",
            fontFamily: "var(--font-mono, ui-monospace, monospace)",
            fontSize: 11,
            letterSpacing: "0.04em",
            whiteSpace: "nowrap",
            backdropFilter: "blur(6px)",
            animation: "vpEquipNoticeIn 160ms ease-out",
          }}
        >
          {visibleNotice.message}
        </div>
      )}
    </>
  );
}
