"use client";

import { useEffect, useState } from 'react';
import { flashlightToggleKey } from '@/lib/cinematics/flashlightOptics';
import { inputManager } from '@/lib/input/InputManager';

/** One keyboard owner per mounted scene, including the existing diagnostic setter. */
export function useFlashlightToggle(initial: boolean, archive = false) {
  const [on, setOn] = useState(initial);
  useEffect(() => setOn(initial), [initial]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const element = event.target as HTMLElement | null;
      const typing = !!element?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element?.tagName ?? '');
      const modal = !!document.querySelector('[role="dialog"],.archiveInspectionModal,.archiveInspectionRoot');
      const ready =
        (!archive || !!(window as unknown as { __archiveReady?: boolean }).__archiveReady) &&
        inputManager.getContext() === 'EXPLORATION';
      if (flashlightToggleKey(event, ready, typing, modal, inputManager.settings.bindings.flashlight)) {
        event.preventDefault(); setOn(previous => !previous);
      }
    };
    const controls = window as unknown as {__setFlashlightEnabled?: (on: boolean) => void};
    const set = (on: boolean) => setOn(on);
    controls.__setFlashlightEnabled = set;
    const archiveToggle = (event: Event) => {
      const on = (event as CustomEvent<{ on?: boolean }>).detail?.on;
      setOn(previous => typeof on === 'boolean' ? on : !previous);
    };
    window.addEventListener('keydown', key);
    if (archive) window.addEventListener('archive:toggle-flashlight', archiveToggle);
    return () => {
      window.removeEventListener('keydown', key);
      if (archive) window.removeEventListener('archive:toggle-flashlight', archiveToggle);
      if (controls.__setFlashlightEnabled === set) delete controls.__setFlashlightEnabled;
    };
  }, [archive]);
  return on;
}
