"use client";

import React from "react";
import type { EquipmentId } from "@/lib/equipment/equipmentRegistry";
import { EQUIPMENT_PRESENTATION } from "@/lib/equipment/equipmentSwitching";
import { EquipmentIcon } from "./EquipmentIcons";

interface EquipmentRadialWheelProps {
  open: boolean;
  items: EquipmentId[];
  selectedId: EquipmentId | null;
  activeId: EquipmentId | null;
  keyLabel?: string;
}

/**
 * First-person quick-select wheel. Hold to open, move to highlight, release to
 * confirm. Dark translucent Vanishing Points surface with restrained amber accent.
 */
export function EquipmentRadialWheel({
  open,
  items,
  selectedId,
  activeId,
  keyLabel = "G",
}: EquipmentRadialWheelProps) {
  const selected = selectedId ? EQUIPMENT_PRESENTATION[selectedId] : null;
  const radius = 132;
  const centerX = 170;
  const centerY = 170;

  return (
    <div
      data-testid="vp-equipment-wheel"
      data-open={open ? "true" : "false"}
      aria-hidden={!open}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 55,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
        opacity: open ? 1 : 0,
        transform: open ? "scale(1)" : "scale(0.97)",
        transition: "opacity 180ms ease, transform 180ms ease",
        background:
          "radial-gradient(circle at 50% 48%, rgba(6, 10, 12, 0.5) 0%, rgba(4, 7, 9, 0.24) 46%, rgba(3, 5, 6, 0.06) 100%)",
        visibility: open ? "visible" : "hidden",
      }}
    >
      <style>{`
        @keyframes vpWheelItemIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
      <div style={{ position: "relative", width: 340, height: 380, marginTop: -24 }}>
        {/* Ring surface */}
        <div
          style={{
            position: "absolute",
            left: centerX - 160,
            top: centerY - 160,
            width: 320,
            height: 320,
            borderRadius: "50%",
            background:
              "radial-gradient(circle at 50% 50%, rgba(17, 23, 26, 0.78) 0%, rgba(10, 15, 17, 0.72) 58%, rgba(9, 13, 15, 0.42) 100%)",
            border: "1px solid rgba(190, 205, 200, 0.14)",
            boxShadow: "0 24px 70px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.04)",
            backdropFilter: "blur(10px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: centerX - 112,
            top: centerY - 112,
            width: 224,
            height: 224,
            borderRadius: "50%",
            border: "1px solid rgba(190, 205, 200, 0.08)",
          }}
        />

        {/* Center readout */}
        <div
          style={{
            position: "absolute",
            left: centerX - 92,
            top: centerY - 74,
            width: 184,
            textAlign: "center",
            color: "#dbe3e0",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontFamily: "var(--font-mono, ui-monospace, monospace)",
              fontSize: 8.5,
              letterSpacing: "0.26em",
              color: "#a58a57",
              textTransform: "uppercase",
            }}
          >
            Field Equipment
          </div>
          <div
            style={{
              fontFamily: "var(--font-editorial, Georgia, serif)",
              fontSize: 23,
              lineHeight: 1.1,
              marginTop: 7,
              color: "#edf1ef",
            }}
          >
            {selected?.name ?? "No Equipment"}
          </div>
          <div
            style={{
              height: 1,
              width: 34,
              margin: "10px auto 9px",
              background: "rgba(201, 154, 69, 0.55)",
            }}
          />
          <div
            style={{
              fontFamily: "var(--font-ui, system-ui, sans-serif)",
              fontSize: 10.5,
              lineHeight: 1.45,
              color: "#9fb0ad",
            }}
          >
            {selected?.description ?? "Acquire field instruments to select them here."}
          </div>
        </div>

        {/* Radial items */}
        {items.map((id, index) => {
          const angle =
            items.length === 1 ? -Math.PI / 2 : -Math.PI / 2 + (index / items.length) * Math.PI * 2;
          const x = centerX + Math.cos(angle) * radius;
          const y = centerY + Math.sin(angle) * radius;
          const isSelected = selectedId === id;
          const isActive = activeId === id;
          const pres = EQUIPMENT_PRESENTATION[id];
          return (
            <div
              key={id}
              data-wheel-item={id}
              data-selected={isSelected ? "true" : "false"}
              style={{
                position: "absolute",
                left: x - 32,
                top: y - 32,
                width: 64,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                animation: open ? "vpWheelItemIn 200ms ease-out" : undefined,
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: isSelected
                    ? "rgba(201, 154, 69, 0.18)"
                    : "rgba(14, 20, 22, 0.82)",
                  border: isSelected
                    ? "1px solid rgba(201, 154, 69, 0.82)"
                    : isActive
                      ? "1px solid rgba(160, 190, 184, 0.42)"
                      : "1px solid rgba(160, 178, 174, 0.16)",
                  boxShadow: isSelected
                    ? "0 0 0 4px rgba(201, 154, 69, 0.08), 0 8px 20px rgba(0, 0, 0, 0.45)"
                    : "0 6px 16px rgba(0, 0, 0, 0.35)",
                  color: isSelected ? "#eed3a0" : isActive ? "#c4d2cf" : "#93a5a2",
                  transition: "background 140ms ease, border-color 140ms ease, color 140ms ease, transform 140ms ease",
                  transform: isSelected ? "scale(1.06)" : "scale(1)",
                }}
              >
                <EquipmentIcon id={id} size={26} />
              </div>
              <div
                style={{
                  marginTop: 6,
                  fontFamily: "var(--font-mono, ui-monospace, monospace)",
                  fontSize: 8.5,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                  color: isSelected ? "#ecd2a0" : "#9caaa7",
                }}
              >
                {pres.name}
              </div>
              {isActive && (
                <div
                  style={{
                    marginTop: 2,
                    fontFamily: "var(--font-mono, ui-monospace, monospace)",
                    fontSize: 7,
                    letterSpacing: "0.16em",
                    color: "#7f948f",
                  }}
                >
                  ACTIVE
                </div>
              )}
            </div>
          );
        })}

        {/* Footer hint */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 344,
            textAlign: "center",
            fontFamily: "var(--font-mono, ui-monospace, monospace)",
            fontSize: 9,
            letterSpacing: "0.12em",
            color: "#8d9c99",
          }}
        >
          RELEASE [{keyLabel}] TO EQUIP · [ESC] CANCEL
        </div>
      </div>
    </div>
  );
}
