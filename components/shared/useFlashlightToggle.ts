"use client";

import { useEffect, useState } from 'react';
import { inputManager } from '@/lib/input/InputManager';

/** One keyboard owner per mounted scene, including the existing diagnostic setter. */
export function useFlashlightToggle(initial: boolean, archive = false) {
  const [on, setOn] = useState(initial);
  useEffect(() => setOn(initial), [initial]);
  useEffect(() => {
    const unsubscribe = inputManager.subscribeAction('flashlight', () => {
      if (!archive || !!(window as unknown as { __archiveReady?: boolean }).__archiveReady) setOn(previous => !previous);
    });
    const controls = window as unknown as {__setFlashlightEnabled?: (on: boolean) => void};
    const set = (on: boolean) => setOn(on);
    controls.__setFlashlightEnabled = set;
    const archiveToggle = (event: Event) => {
      const on = (event as CustomEvent<{ on?: boolean }>).detail?.on;
      setOn(previous => typeof on === 'boolean' ? on : !previous);
    };
    if (archive) window.addEventListener('archive:toggle-flashlight', archiveToggle);
    return () => {
      unsubscribe();
      if (archive) window.removeEventListener('archive:toggle-flashlight', archiveToggle);
      if (controls.__setFlashlightEnabled === set) delete controls.__setFlashlightEnabled;
    };
  }, [archive]);
  return on;
}
