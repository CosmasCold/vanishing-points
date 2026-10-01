"use client";

/**
 * InvestigationTargets: Case 01 Physical Evidence & Departure Markers
 *
 * Repositioned for 2x scale property layout:
 * - `st-elmo-exit`: Field Trailhead Marker at Arrival (Z = -28.5)
 * - `vance-recording` [E-02]: Keeper's Study Recording Machine (Inside House Parlor at X = -9.5, Z = -8.5)
 * - `st-elmo-lamp-mechanism` [E-03]: Lighthouse Lantern Clockwork & Fresnel Drive (Y = 37.5, X = 13.16, Z = 6.5)
 * - `case-01-field-observation` [E-04]: Headland Cliff Overlook Station (X = 14.8, Z = 14.0)
 * 
 * NOTE (Phase 1): All visible investigation props have been hidden. Only the hitboxes remain
 * so the interaction system and state machines do not break.
 */
export default function InvestigationTargets() {
  return (
    <group name="st-elmo-investigation-targets">
      {/* ---------------- 1. TRAILHEAD DEPARTURE MARKER (RETURN TO ARCHIVE) ---------------- */}
      {/* Located at the southern entrance trail (Z = -28.5) */}
      <group
        name="target-st-elmo-exit"
        position={[0, 0, -28.5]}
        userData={{ interactable: "st-elmo-exit" }}
      >
        {/* Extended Raycast Interaction Hitbox */}
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[1.6, 2.2, 1.6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* ---------------- 2. E-02: VANCE RECORDING (KEEPER'S QUARTERS PARLOR) ---------------- */}
      {/* Inside the Keeper's Quarters parlor study table at [-9.5, 0.8, -8.5] */}
      <group
        name="target-vance-recording"
        position={[-9.5, 0.8, -8.5]}
        userData={{ interactable: "vance-recording" }}
      >
        {/* Extended Raycast Hitbox */}
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[1.8, 1.8, 1.8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* ---------------- 3. E-03: ST. ELMO LAMP MECHANISM (LANTERN ROOM) ---------------- */}
      {/* Located in the upper lantern room platform at Y = 37.5, X = 13.16, Z = 6.5 */}
      <group
        name="target-st-elmo-lamp-mechanism"
        position={[13.16, 37.5, 6.5]}
        userData={{ interactable: "st-elmo-lamp-mechanism" }}
      >
        {/* Extended Raycast Hitbox for player interaction in lantern room */}
        <mesh position={[0, 1.5, 0]}>
          <boxGeometry args={[3.2, 3.2, 3.2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* ---------------- 4. E-04: FIELD OBSERVATION (COASTAL LOOKOUT) ---------------- */}
      {/* Located at the headland overlook beside the timber rail at [14.8, 0.0, 14.0] */}
      <group
        name="target-case-01-field-observation"
        position={[14.8, 0.0, 14.0]}
        userData={{ interactable: "case-01-field-observation" }}
      >
        {/* Extended Raycast Hitbox */}
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[1.8, 2.2, 1.8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
