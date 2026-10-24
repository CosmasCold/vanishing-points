"use client";

import { useEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { runStElmoUnrealExport } from "@/lib/migration/stElmoUnrealExportUtility";

export function StElmoMigrationExporter() {
  const { scene } = useThree();

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;

    (window as unknown as { __stElmoExportUnrealMigration?: () => Promise<unknown> }).__stElmoExportUnrealMigration = async () => {
      console.log("[StElmoMigrationExporter] Triggering Unreal Engine migration export...");
      const targetScene = (window as unknown as { __stElmoScene?: THREE.Scene }).__stElmoScene ?? scene;
      return await runStElmoUnrealExport(targetScene);
    };

    return () => {
      delete (window as unknown as { __stElmoExportUnrealMigration?: () => Promise<unknown> }).__stElmoExportUnrealMigration;
    };
  }, [scene]);

  return null;
}

export default StElmoMigrationExporter;
