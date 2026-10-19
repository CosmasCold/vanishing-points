import * as THREE from "three";

/**
 * 1x1 transparent PNG data URI.
 * Used to satisfy Three.js FBX/GLTF internal texture loaders for textures that are
 * either non-existent or replaced by custom PBR materials, preventing 404 HTTP requests.
 */
export const EMPTY_1X1_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

/**
 * Global asset URL resolver for St. Elmo.
 * Intercepts internal model texture paths before network fetch to resolve correct file paths
 * or supply dummy 1x1 data textures for missing/discarded FBX internal references.
 */
export function resolveAssetUrl(url: string): string {
  if (!url) return url;

  // 1. Dry branches & tree stump paths (relocated to case01 root)
  if (url.includes("/objects/case01/textures/dry_branches_medium_01_")) {
    return url.replace(
      "/objects/case01/textures/dry_branches_medium_01_",
      "/objects/case01/dry_branches_medium_01_"
    );
  }
  if (url.includes("/objects/case01/textures/tree_stump_02_")) {
    return url.replace(
      "/objects/case01/textures/tree_stump_02_",
      "/objects/case01/tree_stump_02_"
    );
  }

  // 2. Lighthouse FBX relative textures -> redirect to public/objects/case01/lighthouse_textures/
  // Catches /objects/case01/base_roughness.png, top_metallic.png, etc.
  const lighthouseMatch = url.match(
    /\/objects\/case01\/(base|top)_(basecolor|metallic|normal|roughness)\.png$/i
  );
  if (lighthouseMatch) {
    return `/objects/case01/lighthouse_textures/${lighthouseMatch[1]}_${lighthouseMatch[2]}.png`;
  }

  // 3. Foyer side table FBX embedded textures that don't exist on disk (custom materials bound in JSX)
  if (
    url.includes("/foyer_side_table/undefined") ||
    url.endsWith("/undefined") ||
    url.includes("L000618_glass_SG.png") ||
    url.includes("L000618_plastic_SG.png")
  ) {
    return EMPTY_1X1_PNG;
  }

  // 4. Fanghua cabinet FBX embedded textures (internal T_... paths in FBX)
  // Replaced completely by custom M_... PBR materials in JSX, so return dummy PNG to avoid 404s
  if (
    url.includes("/fanghua_cabinet/T_") ||
    url.includes("T_OldWood_") ||
    url.includes("T_Hande_") ||
    url.includes("T_Glass_")
  ) {
    return EMPTY_1X1_PNG;
  }

  return url;
}

let isInitialized = false;

/**
 * Configure THREE.DefaultLoadingManager to use resolveAssetUrl.
 * Safe to call multiple times.
 */
export function initAssetLoadingManager() {
  if (isInitialized) return;
  isInitialized = true;

  THREE.DefaultLoadingManager.setURLModifier((url: string) => {
    return resolveAssetUrl(url);
  });
}

// Auto-initialize in client/browser environments
if (typeof window !== "undefined") {
  initAssetLoadingManager();
}
