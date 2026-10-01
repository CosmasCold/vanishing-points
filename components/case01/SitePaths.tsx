"use client";

import { useMemo } from "react";
import { createGravelPathTexture } from "@/lib/case01/textures";

/**
 * SitePaths: Organic Coastal Gravel & Packed Earth Circulation
 *
 * Recomposed for 2x scale property:
 * - Arrival Trailhead (Z = -29.0) -> Central Fork (Z = -22.0)
 * - West Branch -> Keeper's House Porch (X = -10.8, Z = -23.6)
 * - Central Sweeping Connector -> Lighthouse Apron (X = 13.16, Z = 6.5)
 * - Overlook Promenade -> Cliff Edge & Timber Safety Rail (X = 14.5, Z = 14.0)
 * - Textured with damp gravel/earth PBR surface with fine pebble detail
 */
export default function SitePaths() {
  const gravelTex = useMemo(() => createGravelPathTexture(), []);

  return (
    <group name="st-elmo-site-paths">
      {/* ---------------- 1. MAIN ARRIVAL APPROACH (Z = -29 to -16) ---------------- */}
      {/* Direct gravel trail from the trailhead post right past the arrival spawn */}
      <mesh position={[0.0, 0.012, -22.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.4, 14.0]} />
        <meshStandardMaterial map={gravelTex} roughness={0.88} metalness={0.06} />
      </mesh>

      {/* ---------------- 2. FORK TO KEEPER'S HOUSE FRONT PORCH ---------------- */}
      {/* Curved branch connecting arrival path to Victorian front porch steps */}
      <mesh position={[-3.3, 0.014, -16.2]} rotation={[-Math.PI / 2, 0, 0.58]} receiveShadow>
        <planeGeometry args={[3.0, 7.5]} />
        <meshStandardMaterial map={gravelTex} roughness={0.88} metalness={0.06} />
      </mesh>
      {/* Front porch threshold landing apron directly at base of steps */}
      <mesh position={[-6.6, 0.016, -14.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.8, 3.2]} />
        <meshStandardMaterial map={gravelTex} roughness={0.86} metalness={0.08} />
      </mesh>

      {/* ---------------- 3. CENTRAL CONNECTOR TO LIGHTHOUSE (Z = -16 to 4) ---------------- */}
      {/* Section 1: Sweeping north-east across central lawn from arrival */}
      <mesh position={[2.5, 0.013, -11.5]} rotation={[-Math.PI / 2, 0, -0.32]} receiveShadow>
        <planeGeometry args={[3.2, 9.5]} />
        <meshStandardMaterial map={gravelTex} roughness={0.88} metalness={0.06} />
      </mesh>
      {/* Section 2: Passing central yard between house and tower */}
      <mesh position={[6.5, 0.013, -3.8]} rotation={[-Math.PI / 2, 0, -0.45]} receiveShadow>
        <planeGeometry args={[3.4, 10.0]} />
        <meshStandardMaterial map={gravelTex} roughness={0.88} metalness={0.06} />
      </mesh>
      {/* Section 3: Joining lighthouse apron */}
      <mesh position={[10.5, 0.014, 3.0]} rotation={[-Math.PI / 2, 0, -0.55]} receiveShadow>
        <planeGeometry args={[3.6, 9.0]} />
        <meshStandardMaterial map={gravelTex} roughness={0.88} metalness={0.06} />
      </mesh>

      {/* ---------------- 4. LIGHTHOUSE APRON CIRCULATION (X = 13.16, Z = 6.5) ---------------- */}
      {/* Wide gravel apron surrounding the masonry tower plinth */}
      <mesh position={[13.16, 0.015, 6.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[5.6, 9.8, 32]} />
        <meshStandardMaterial map={gravelTex} roughness={0.86} metalness={0.08} />
      </mesh>

      {/* ---------------- 5. CLIFF OVERLOOK PROMENADE (To Z = 14.0) ---------------- */}
      {/* Path leading from tower to the cliff edge safety rail & E-04 */}
      <mesh position={[14.2, 0.015, 12.0]} rotation={[-Math.PI / 2, 0, 0.12]} receiveShadow>
        <planeGeometry args={[3.6, 6.5]} />
        <meshStandardMaterial map={gravelTex} roughness={0.86} metalness={0.08} />
      </mesh>
      {/* Overlook viewing pad beside the timber rail */}
      <mesh position={[14.8, 0.016, 14.0]} rotation={[-Math.PI / 2, 0, -0.1]} receiveShadow>
        <circleGeometry args={[3.2, 24]} />
        <meshStandardMaterial map={gravelTex} roughness={0.85} metalness={0.10} />
      </mesh>

      {/* ---------------- 6. HOUSE EAST SIDE CIRCULATION PATH ---------------- */}
      {/* Path running along the east garden wall of the keeper's house */}
      <mesh position={[-1.2, 0.012, -7.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.2, 22.0]} />
        <meshStandardMaterial map={gravelTex} roughness={0.90} metalness={0.05} />
      </mesh>
    </group>
  );
}
