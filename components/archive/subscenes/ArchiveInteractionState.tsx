"use client";
import { createContext, useContext, type MutableRefObject } from "react";

/** Authoritative hub state stays above disposable scene trees. No saved keys change. */
export const ArchiveInteractionStateContext = createContext<{
  openDoors: MutableRefObject<Set<string>>;
  uvLampOn: MutableRefObject<boolean>;
  repositoryLampOn: MutableRefObject<boolean>;
  independentLifecycle: boolean;
} | null>(null);

export function useArchiveInteractionState() { return useContext(ArchiveInteractionStateContext); }
