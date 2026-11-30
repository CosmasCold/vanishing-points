"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { KamenMaterials } from "./kamenMaterials";
import { PORTALS, PortalDef, CLIFF_Z } from "./kamenLayout";
import { ArchWall } from "./KamenVault";

/**
 * The four aircraft portals cut through the limestone escarpment.
 * Each is individually proportioned; each blast door follows its opening and
 * runs on real rails with a guide beam and bogies.
 */

function BlastDoor({
  portal,
  materials: m,
}: {
  portal: PortalDef;
  materials: KamenMaterials;
}) {
  const leafW = (portal.width - 2.4) / 2;
  const leafH = portal.height - 2.2;
  const closed = portal.doorState === "closed";
  const damaged = portal.doorState === "damaged";
  const doorZ = -38.4;
  const jammed = portal.width / 2 - 1.2;
  // Closed leaves meet on the centreline; open leaves park in the side pockets.
  const leaves = closed
    ? [
        { side: -1 as const, x: -leafW / 2 - 0.05, tilt: 0 },
        { side: 1 as const, x: leafW / 2 + 0.05, tilt: 0 },
      ]
    : damaged
      ? [
          { side: -1 as const, x: -leafW / 2 + 0.1, tilt: 0 },
          { side: 1 as const, x: leafW / 2 + 0.7, tilt: 0.05 },
        ]
      : [
          { side: -1 as const, x: -jammed + 0.6, tilt: 0 },
          { side: 1 as const, x: jammed - 0.6, tilt: 0 },
        ];
  void portal.doorOpenFraction;

  return (
    <group name={`blast-doors-${portal.id}`}>
      {/* Door recess side walls & soffit */}
      <mesh position={[-portal.width / 2, portal.height / 2, doorZ - 1.2]} material={m.concreteWet} castShadow receiveShadow>
        <boxGeometry args={[1.1, portal.height, 9]} />
      </mesh>
      <mesh position={[portal.width / 2, portal.height / 2, doorZ - 1.2]} material={m.concreteWet} castShadow receiveShadow>
        <boxGeometry args={[1.1, portal.height, 9]} />
      </mesh>
      <mesh position={[0, portal.height - 0.5, doorZ - 1.2]} material={m.concreteSoffit} receiveShadow>
        <boxGeometry args={[portal.width, 1.2, 9.4]} />
      </mesh>

      {/* Sill rails + bogie guides */}
      <mesh position={[0, 0.16, doorZ]} material={m.rust} receiveShadow>
        <boxGeometry args={[portal.width + 1.4, 0.32, 0.5]} />
      </mesh>
      {[-leafW * 0.55, leafW * 0.55].map((rx) => (
        <mesh key={`rail-${rx}`} position={[rx, 0.34, doorZ]} material={m.steel} receiveShadow>
          <boxGeometry args={[1.1, 0.1, 0.7]} />
        </mesh>
      ))}
      {/* Overhead guide beam with brackets */}
      <mesh position={[0, portal.height - 1.55, doorZ + 0.9]} material={m.steelDark} castShadow>
        <boxGeometry args={[portal.width + 2.2, 0.5, 1.0]} />
      </mesh>
      {[-portal.width / 2 + 1, 0, portal.width / 2 - 1].map((bx) => (
        <mesh key={`brk-${bx}`} position={[bx, portal.height - 1.05, doorZ + 0.9]} material={m.steel} castShadow>
          <boxGeometry args={[0.34, 0.55, 0.7]} />
        </mesh>
      ))}
      {/* Door leaf hangers */}
      {leaves.map(({ side, x, tilt }) => {
        return (
          <group key={`leaf-${side}`} position={[x, 0, doorZ]} rotation={[0, 0, tilt]}>
            <mesh position={[0, leafH / 2 + 0.3, 0]} material={m.blastDoor} castShadow receiveShadow>
              <boxGeometry args={[leafW, leafH, 1.15]} />
            </mesh>
            {/* inner face stiffeners */}
            {[-0.3, 0, 0.3].map((f) => (
              <mesh key={`st-${f}`} position={[f * leafW, leafH / 2 + 0.3, -0.66]} material={m.blastDoorInner}>
                <boxGeometry args={[leafW * 0.16, leafH * 0.86, 0.16]} />
              </mesh>
            ))}
            <mesh position={[0, 0.45, -0.68]} material={m.rust}>
              <boxGeometry args={[leafW * 0.92, 0.14, 0.22]} />
            </mesh>
            {/* seal strip */}
            <mesh position={[0, leafH / 2 + 0.3, 0.62]} material={m.rubber}>
              <boxGeometry args={[leafW - 0.1, leafH - 0.1, 0.08]} />
            </mesh>
            {/* hanger brackets & wheels on the guide beam */}
            {[-leafW * 0.32, leafW * 0.32].map((hx) => (
              <group key={`hang-${hx}`}>
                <mesh position={[hx, leafH + 0.5, 0]} material={m.steel}>
                  <boxGeometry args={[0.28, 1.1, 0.38]} />
                </mesh>
                <mesh position={[hx, portal.height - 1.35, 0.55]} rotation={[0, 0, Math.PI / 2]} material={m.steelDark}>
                  <cylinderGeometry args={[0.26, 0.26, 0.24, 14]} />
                </mesh>
              </group>
            ))}
            {/* lower guide roller */}
            <mesh position={[0, 0.55, 0.5]} rotation={[0, 0, Math.PI / 2]} material={m.steelDark}>
              <cylinderGeometry args={[0.16, 0.16, 0.3, 12]} />
            </mesh>
          </group>
        );
      })}
      {/* Fixed jamb columns with hydraulic rams */}
      {[-1, 1].map((s) => (
        <group key={`jamb-${s}`}>
          <mesh position={[s * (portal.width / 2 - 0.4), portal.height / 2, doorZ + 1.4]} material={m.steel} castShadow>
            <boxGeometry args={[0.55, portal.height - 1.4, 0.7]} />
          </mesh>
          <mesh position={[s * (portal.width / 2 - 1.15), 2.1, doorZ + 1.9]} rotation={[0.18, 0, 0]} material={m.rust} castShadow>
            <cylinderGeometry args={[0.19, 0.19, 3.4, 12]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Portal({ portal, materials: m }: { portal: PortalDef; materials: KamenMaterials }) {
  const hw = portal.width / 2;
  const springing = 8.2;
  const wallHeight = portal.height + 10;
  void useMemo;

  return (
    <group name={portal.id} position={[portal.x, 0, 0]}>
      {/* Head wall through the rock face */}
      <group position={[0, 0, CLIFF_Z - 3.4]}>
        <ArchWall
          width={portal.width + 12}
          height={wallHeight}
          thickness={6.4}
          openingWidth={portal.width - 1.2}
          openingSpringing={springing}
          openingCrown={portal.height - 0.8}
          material={m.concrete}
        />
      </group>

      {/* Projecting lintel band (the arch itself is the head-wall opening) */}
      <mesh position={[0, wallHeight - 2.2, CLIFF_Z + 0.2]} material={m.concreteWet} castShadow>
        <boxGeometry args={[portal.width + 14.4, 1.0, 1.8]} />
      </mesh>

      {/* Wing walls into the rock, splayed slightly */}
      {[-1, 1].map((s) => (
        <group key={`wing-${s}`} rotation={[0, s * 0.07, 0]} position={[s * (hw + 7.2), wallHeight / 2 - 2, CLIFF_Z - 3.4]}>
          <mesh material={m.concreteWet} castShadow receiveShadow>
            <boxGeometry args={[5.2, wallHeight - 4, 9.2]} />
          </mesh>
          <mesh position={[0, 0, 4.8]} material={m.concrete} castShadow>
            <boxGeometry args={[5.6, wallHeight - 4.4, 0.5]} />
          </mesh>
        </group>
      ))}

      {/* Sill apron and approach pavement shoulders */}
      <mesh position={[0, 0.22, CLIFF_Z + 6]} material={m.concreteWet} receiveShadow>
        <boxGeometry args={[portal.width + 8, 0.44, 12]} />
      </mesh>
      <mesh position={[0, 0.12, CLIFF_Z + 13]} material={m.asphalt} receiveShadow>
        <boxGeometry args={[portal.width + 16, 0.24, 10]} />
      </mesh>

      {/* Buttresses either side of the head wall break up the flat elevation */}
      {[-1, 1].map((s) => (
        <group key={`butt-${s}`} position={[s * (hw + 4.6), 0, CLIFF_Z + 0.5]}>
          <mesh position={[0, (portal.height + 8) / 2, 0]} material={m.concrete} castShadow receiveShadow>
            <boxGeometry args={[2.6, portal.height + 8, 2.2]} />
          </mesh>
          <mesh position={[0, portal.height + 8.4, 0]} material={m.concreteWet} castShadow>
            <boxGeometry args={[3.0, 0.6, 2.6]} />
          </mesh>
          <mesh position={[0, portal.height * 0.45, 1.15]} material={m.concreteWet}>
            <boxGeometry args={[2.3, 0.22, 0.06]} />
          </mesh>
        </group>
      ))}
      {/* Damp streaking below the parapet */}
      {[-1, 0, 1].map((i) => (
        <mesh key={`streak-${i}`} position={[i * (hw * 0.55), portal.height + 2.2, CLIFF_Z + 0.22]} material={m.concreteWet}>
          <boxGeometry args={[1.4, 7.0, 0.04]} />
        </mesh>
      ))}

      {/* Parapet, coping and drainage outlet above the portal */}
      <mesh position={[0, wallHeight + 0.6, CLIFF_Z - 2.6]} material={m.concrete} castShadow>
        <boxGeometry args={[portal.width + 14, 1.0, 3.0]} />
      </mesh>
      <mesh position={[0, wallHeight + 1.25, CLIFF_Z - 2.5]} material={m.snow} castShadow>
        <boxGeometry args={[portal.width + 14.4, 0.28, 3.2]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`drain-${s}`} position={[s * (hw - 1.6), wallHeight - 0.2, CLIFF_Z + 0.5]} material={m.rust} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 1.4, 10]} />
        </mesh>
      ))}

      {/* Bulkhead luminaires in the portal reveals */}
      {[-1, 1].map((s) => (
        <group key={`bulk-${s}`} position={[s * (hw - 1.1), portal.height - 3.4, CLIFF_Z - 1.2]}>
          <mesh material={m.steelDark} castShadow>
            <boxGeometry args={[0.5, 0.7, 0.4]} />
          </mesh>
          <mesh position={[0, -0.02, 0.24]} material={m.lamp}>
            <boxGeometry args={[0.38, 0.5, 0.06]} />
          </mesh>
        </group>
      ))}

      {/* Recessed portal identification panel */}
      <mesh position={[0, portal.height + 4.4, CLIFF_Z + 0.35]} material={m.blastDoorInner}>
        <boxGeometry args={[7.8, 2.4, 0.18]} />
      </mesh>
      {[-2.2, -1.1, 0, 1.1, 2.2].map((x, i) => (
        <mesh key={`stencil-${x}`} position={[x, portal.height + 4.4, CLIFF_Z + 0.47]} material={m.rust}>
          <boxGeometry args={[i % 2 === 0 ? 0.32 : 0.12, 1.1, 0.02]} />
        </mesh>
      ))}

      <BlastDoor portal={portal} materials={m} />
      {/* Surviving mouth lighting so the tunnel throat is legible at night */}
      <pointLight position={[0, 8, CLIFF_Z - 7]} color="#d9c39a" intensity={70} distance={52} decay={2} />
      <pointLight position={[0, 5, CLIFF_Z - 2]} color="#c9d3d0" intensity={30} distance={26} decay={2} />
    </group>
  );
}

export default function KamenPortals({ materials }: { materials: KamenMaterials }) {
  return (
    <group name="kamen-portals">
      {PORTALS.map((p) => (
        <Portal key={p.id} portal={p} materials={materials} />
      ))}
    </group>
  );
}
