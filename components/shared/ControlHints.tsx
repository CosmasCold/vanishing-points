"use client";

import { useEffect, useState } from "react";
import { inputManager, type ActionId } from "@/lib/input/InputManager";

/** Bindings that re-render when the player changes them in Controls. */
export function useControlLabels() {
  const [, force] = useState(0);
  useEffect(() => inputManager.subscribe(() => force((v) => v + 1)), []);
  const label = (action: ActionId) => inputManager.bindingLabel(action) || "—";
  return {
    label,
    movement: `${label("moveForward")}${label("moveLeft")}${label("moveBackward")}${label("moveRight")}`,
    run: label("run"),
    crouch: label("crouch"),
    flashlight: label("flashlight"),
    survey: label("survey"),
    journal: label("journal"),
    inventory: label("inventory"),
    equipment: label("equipment"),
    interact: label("interact"),
    sidle: label("sidle"),
    crawl: label("crawl"),
  };
}

export type ControlHintVariant = "ground" | "survey" | "dossier" | "lamp";

/**
 * One shared source of on-screen control hints. Case components must not
 * hardcode key names: the labels always come from the active bindings.
 */
export default function ControlHints({
  variant = "ground",
  className,
}: {
  variant?: ControlHintVariant;
  className?: string;
}) {
  const keys = useControlLabels();
  const parts = [
    `Click to look`,
    `${keys.movement} / arrows move`,
    `${keys.run} jog`,
    `${keys.crouch} crouch`,
    `${keys.flashlight} flashlight`,
  ];
  if (variant === "ground") parts.push(`${keys.sidle} sidle`, `${keys.crawl} crawl`);
  parts.push(`${keys.survey} ${variant === "dossier" ? "dossier" : "survey"}`);
  parts.push(
    `${keys.interact} ${
      variant === "lamp" ? "return lamp" : variant === "survey" ? "inspect / secret panels" : "examine"
    }`,
  );
  return (
    <span className={className} data-testid="control-hints">
      {parts.join(" · ")}
    </span>
  );
}
