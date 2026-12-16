"use client";

/**
 * InvestigationTargets: Case 01 Physical Evidence & Departure Markers
 *
 * Repositioned for 2x scale property layout:
 * - `st-elmo-exit`: Field Trailhead Marker at Arrival (Z = -28.5)
 * - `keeper-log` [SE-01]: Keeper's parlour desk logbook (Inside House Parlor at X = -9.5, Z = -8.5)
 * - `lantern-receiver` [SE-05]: Lighthouse lantern-room receiver cabinet (Y = 37.5, X = 13.16, Z = 6.5)
 * - `callaghan-pin` [SE-03]: Callaghan's brass benchmark pin on the seaward boulder jetty (X = 13, Z = 22)
 *
 * Remaining canonical targets live in their natural homes:
 * `cellar-breaker` [SE-02] and `sealed-log-tube` [SE-06] in
 * KeeperHouseCellar.tsx; `weather-ledger` [SE-04] in StElmoShedInterior.tsx.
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

      {/* ---------------- 2. SE-01: KEEPER'S LOG (KEEPER'S QUARTERS PARLOR) ---------------- */}
      {/* Logbook in the parlour desk drawer at [-9.5, 0.8, -8.5] */}
      <group
        name="target-keeper-log"
        position={[-9.5, 0.8, -8.5]}
        userData={{ interactable: "keeper-log" }}
      >
        {/* Extended Raycast Hitbox */}
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[1.8, 1.8, 1.8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* ---------------- 3. SE-05: LANTERN-ROOM RECEIVER (LANTERN ROOM) ---------------- */}
      {/* Located in the upper lantern room platform at Y = 37.5, X = 13.16, Z = 6.5;
          the visible inspection door in LighthouseInterior carries the same
          interactable id. */}
      <group
        name="target-lantern-receiver"
        position={[13.16, 37.5, 6.5]}
        userData={{ interactable: "lantern-receiver" }}
      >
        {/* Extended Raycast Hitbox for player interaction in lantern room */}
        <mesh position={[0, 1.5, 0]}>
          <boxGeometry args={[3.2, 3.2, 3.2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>

      {/* ---------------- 4. SE-03: CALLAGHAN'S BRASS PIN (SEAWARD JETTY) ---------------- */}
      {/* Stamped benchmark pin M.C. #2 among the seaward boulders below the
          lighthouse headland at [13, 0.4, 22] — seaward of the coastal lip
          (lip Z ~= 15.2 at this X), on the shortened boulder apron. */}
      <group
        name="target-callaghan-pin"
        position={[13, 0.4, 22]}
        userData={{ interactable: "callaghan-pin" }}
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
