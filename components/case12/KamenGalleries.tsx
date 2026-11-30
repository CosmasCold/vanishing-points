"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { KamenMaterials } from "./kamenMaterials";
import {
  ENTRY_TUNNELS,
  GALLERIES,
  PORTALS,
  ROOM_BY_ID,
} from "./kamenLayout";
import { Vault, ArchWall } from "./KamenVault";
import KamenRoomShell from "./KamenRoomShell";

const GALLERY_FLOOR = 0;

/** Service run: pipes, cable tray and brackets on a wall. */
function ServiceRun({
  length,
  y,
  z,
  materials: m,
  flip = false,
}: {
  length: number;
  y: number;
  z: number;
  materials: KamenMaterials;
  flip?: boolean;
}) {
  const brackets = Math.floor(length / 14);
  return (
    <group position={[0, 0, z]} rotation={[0, flip ? Math.PI : 0, 0]}>
      <mesh position={[0, y + 0.55, 0]} rotation={[0, 0, Math.PI / 2]} material={m.pipe} castShadow>
        <cylinderGeometry args={[0.16, 0.16, length, 10]} />
      </mesh>
      <mesh position={[0, y + 0.2, 0.28]} rotation={[0, 0, Math.PI / 2]} material={m.pipe} castShadow>
        <cylinderGeometry args={[0.1, 0.1, length, 8]} />
      </mesh>
      <mesh position={[0, y + 0.1, -0.3]} material={m.rust}>
        <boxGeometry args={[length, 0.09, 0.42]} />
      </mesh>
      <mesh position={[0, y + 0.3, -0.3]} material={m.cableTray}>
        <boxGeometry args={[length, 0.12, 0.34]} />
      </mesh>
      {Array.from({ length: brackets }, (_, i) => {
        const x = -length / 2 + (i + 0.5) * (length / brackets);
        return (
          <group key={i} position={[x, 0, 0]}>
            <mesh position={[0, y - 0.1, -0.16]} material={m.steelDark}>
              <boxGeometry args={[0.1, 1.5, 0.12]} />
            </mesh>
            <mesh position={[0, y + 0.2, -0.3]} material={m.steelDark}>
              <boxGeometry args={[0.08, 0.1, 0.8]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Emergency bulkhead fitting; emissive lens plus housing. */
function EmergencyLight({
  x,
  y,
  z,
  rotationY = 0,
  materials: m,
}: {
  x: number;
  y: number;
  z: number;
  rotationY?: number;
  materials: KamenMaterials;
}) {
  return (
    <group position={[x, y, z]} rotation={[0, rotationY, 0]}>
      <mesh material={m.steelDark} castShadow>
        <boxGeometry args={[0.4, 0.46, 0.28]} />
      </mesh>
      <mesh position={[0, -0.03, 0.15]} material={m.emergencyLamp}>
        <boxGeometry args={[0.3, 0.34, 0.05]} />
      </mesh>
    </group>
  );
}

/** Period airframe: MiG-21 scale reference, ~15.7 m long, 7.15 m span. */
export function KamenAircraft({
  position,
  rotationY = 0,
  materials: m,
}: {
  position: [number, number, number];
  rotationY?: number;
  materials: KamenMaterials;
}) {
  const wingShape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(-1.9, 7.0);
    s.lineTo(0.6, 6.4);
    s.lineTo(1.4, 0);
    s.lineTo(0, 0);
    return s;
  }, []);
  const wingGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(wingShape, { depth: 0.18, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, 0);
    return g;
  }, [wingShape]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} name="mig-21-static">
      {/* Fuselage, nose cone, intake shock cone */}
      <mesh position={[0, 2.1, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.steel} castShadow>
        <cylinderGeometry args={[0.62, 0.78, 11.4, 18]} />
      </mesh>
      <mesh position={[0, 2.1, 6.2]} rotation={[-Math.PI / 2, 0, 0]} material={m.steel} castShadow>
        <coneGeometry args={[0.6, 2.2, 18]} />
      </mesh>
      <mesh position={[0, 2.1, 7.5]} rotation={[-Math.PI / 2, 0, 0]} material={m.rust}>
        <coneGeometry args={[0.24, 1.1, 12]} />
      </mesh>
      {/* Spine and tail cone */}
      <mesh position={[0, 2.72, -2.0]} material={m.steel}>
        <boxGeometry args={[0.84, 0.5, 6.2]} />
      </mesh>
      <mesh position={[0, 2.1, -6.4]} rotation={[Math.PI / 2, 0, 0]} material={m.steelDark} castShadow>
        <coneGeometry args={[0.66, 2.0, 16]} />
      </mesh>
      {/* Delta wings (mirrored) */}
      <mesh geometry={wingGeo} material={m.steel} position={[0, 2.02, -0.4]} castShadow receiveShadow />
      <mesh
        geometry={wingGeo}
        material={m.steel}
        position={[0, 2.02, -0.4]}
        rotation={[0, Math.PI, 0]}
        castShadow
        receiveShadow
      />
      {/* Tailplane, fin, rudder */}
      <mesh position={[0, 2.3, -5.8]} rotation={[0, 0, 0.06]} material={m.steel}>
        <boxGeometry args={[5.2, 0.14, 1.5]} />
      </mesh>
      <mesh position={[0, 3.5, -5.4]} rotation={[0.18, 0, 0]} material={m.steel}>
        <boxGeometry args={[0.14, 2.5, 2.4]} />
      </mesh>
      {/* Canopy */}
      <mesh position={[0, 2.95, 3.6]} scale={[0.62, 0.5, 1.5]} material={m.glass}>
        <sphereGeometry args={[1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {/* Tricycle gear */}
      {[
        { p: [0, 1.0, 4.6] as [number, number, number], h: 1.5 },
        { p: [-1.45, 1.0, -2.2] as [number, number, number], h: 1.5 },
        { p: [1.45, 1.0, -2.2] as [number, number, number], h: 1.5 },
      ].map((g, i) => (
        <group key={i} position={g.p}>
          <mesh material={m.steelDark} castShadow>
            <cylinderGeometry args={[0.1, 0.1, g.h, 8]} />
          </mesh>
          <mesh position={[0, -g.h / 2, 0]} rotation={[0, 0, Math.PI / 2]} material={m.rubber}>
            <cylinderGeometry args={[0.34, 0.34, 0.22, 14]} />
          </mesh>
        </group>
      ))}
      {/* Pitot and drop tank */}
      <mesh position={[0, 2.1, 8.1]} rotation={[Math.PI / 2, 0, 0]} material={m.steelDark}>
        <cylinderGeometry args={[0.03, 0.03, 1.2, 6]} />
      </mesh>
      <mesh position={[0, 1.35, -1.2]} rotation={[Math.PI / 2, 0, 0]} material={m.steelDark} castShadow>
        <capsuleGeometry args={[0.32, 2.0, 4, 12]} />
      </mesh>
    </group>
  );
}

function MaintenanceHall({ materials: m }: { materials: KamenMaterials }) {
  const hall = ROOM_BY_ID["maint-hall"];
  const cx = (hall.x0 + hall.x1) / 2;
  const cz = (hall.z0 + hall.z1) / 2;
  return (
    <group>
      <KamenRoomShell room={hall} materials={m} withBeams={false} />
      {/* Overhead crane rails, bridge girder and hoist */}
      {[hall.z0 + 3.5, hall.z1 - 3.5].map((z) => (
        <group key={z}>
          <mesh position={[cx, 13.6, z]} material={m.steelDark} castShadow>
            <boxGeometry args={[hall.x1 - hall.x0 - 2, 0.6, 0.7]} />
          </mesh>
          <mesh position={[cx, 13.15, z]} material={m.steel}>
            <boxGeometry args={[hall.x1 - hall.x0 - 2, 0.16, 0.5]} />
          </mesh>
        </group>
      ))}
      <mesh position={[cx - 6, 13.9, cz]} material={m.steel} castShadow>
        <boxGeometry args={[1.4, 0.7, hall.z1 - hall.z0 - 7]} />
      </mesh>
      <mesh position={[cx - 6, 14.6, cz + 8]} material={m.steelDark} castShadow>
        <boxGeometry args={[2.2, 0.8, 2.6]} />
      </mesh>
      <mesh position={[cx - 6, 10.5, cz + 8]} material={m.rust}>
        <cylinderGeometry args={[0.035, 0.035, 7.6, 6]} />
      </mesh>
      <mesh position={[cx - 6, 6.6, cz + 8]} material={m.steelDark} castShadow>
        <boxGeometry args={[0.5, 0.8, 0.5]} />
      </mesh>
      {/* Inspection pit */}
      <mesh position={[cx, -0.9, cz - 6]} material={m.pitFloor} receiveShadow>
        <boxGeometry args={[14, 1.8, 3.2]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[cx, -0.45, cz - 6 + s * 1.75]} material={m.concreteWet}>
          <boxGeometry args={[14, 0.9, 0.35]} />
        </mesh>
      ))}
      <mesh position={[cx, -0.05, cz - 6]} material={m.steelDark}>
        <boxGeometry args={[13.6, 0.1, 0.12]} />
      </mesh>
      {/* Work stands beside the aircraft */}
      <KamenAircraft position={[cx + 12, 0, cz + 6]} rotationY={Math.PI / 2} materials={m} />
      <KamenAircraft position={[cx - 14, 0, cz - 8]} rotationY={-Math.PI / 2 + 0.12} materials={m} />
      {[
        [cx + 12, cz + 1.5],
        [cx - 14, cz - 13],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.9, 0]} material={m.steel} castShadow>
            <boxGeometry args={[4.2, 0.14, 1.2]} />
          </mesh>
          {[-1.8, 1.8].map((lx) => (
            <mesh key={lx} position={[lx, 0.45, 0]} material={m.steelDark} castShadow>
              <boxGeometry args={[0.12, 0.9, 0.12]} />
            </mesh>
          ))}
          <mesh position={[0, 1.0, 0.55]} material={m.steelDark}>
            <boxGeometry args={[4.2, 0.05, 0.06]} />
          </mesh>
        </group>
      ))}
      {/* Equipment cabinets and benches */}
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} position={[hall.x0 + 2.0, 1.0, hall.z0 + 6 + i * 6]} material={m.steelDark} castShadow>
          <boxGeometry args={[1.0, 2.0, 2.4]} />
        </mesh>
      ))}
      <mesh position={[hall.x1 - 2.5, 1.05, cz + 4]} material={m.timber} castShadow>
        <boxGeometry args={[0.9, 0.12, 8]} />
      </mesh>
      {/* Hall lighting */}
      {[0.3, 0.7].map((t) => (
        <group key={t} position={[hall.x0 + (hall.x1 - hall.x0) * t, 14.2, cz]}>
          <mesh material={m.steelDark}>
            <boxGeometry args={[2.4, 0.2, 0.5]} />
          </mesh>
          <mesh position={[0, -0.14, 0]} material={m.lamp}>
            <boxGeometry args={[2.2, 0.08, 0.36]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function VentilationPlant({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["vent-plant"];
  const cx = (room.x0 + room.x1) / 2;
  const cz = (room.z0 + room.z1) / 2;
  return (
    <group>
      <KamenRoomShell room={room} materials={m} />
      {/* Four axial fan sets on plinths, with inlet boxes and discharge ducts */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => {
          const x = cx + sx * 11;
          const z = cz + sz * 9;
          return (
            <group key={`${sx}-${sz}`} position={[x, 0, z]}>
              <mesh position={[0, 0.45, 0]} material={m.concreteWet} receiveShadow castShadow>
                <boxGeometry args={[5.4, 0.9, 4.2]} />
              </mesh>
              <mesh position={[0, 2.2, 0]} rotation={[0, 0, Math.PI / 2]} material={m.duct} castShadow>
                <cylinderGeometry args={[1.55, 1.55, 3.6, 20]} />
              </mesh>
              <mesh position={[0, 2.2, 2.0]} material={m.steelDark} castShadow>
                <boxGeometry args={[3.2, 3.0, 0.6]} />
              </mesh>
              {/* impeller face */}
              <mesh position={[0, 2.2, 2.36]} material={m.steel}>
                <circleGeometry args={[1.35, 24]} />
              </mesh>
              <mesh position={[0, 2.2, 2.42]} material={m.rust}>
                <torusGeometry args={[1.1, 0.09, 8, 24]} />
              </mesh>
              {/* motor and belt guard */}
              <mesh position={[2.5, 1.55, 0]} rotation={[0, 0, Math.PI / 2]} material={m.steelDark}>
                <cylinderGeometry args={[0.62, 0.62, 1.7, 16]} />
              </mesh>
              <mesh position={[2.5, 1.55, 0.9]} material={m.steelDark}>
                <boxGeometry args={[0.9, 1.3, 0.14]} />
              </mesh>
              {/* discharge duct rising to the shaft */}
              <mesh position={[-2.2, 6.0, 0]} material={m.duct} castShadow>
                <boxGeometry args={[2.6, 8.4, 2.2]} />
              </mesh>
              <mesh position={[-2.2, 10.4, 0]} material={m.concreteWet}>
                <boxGeometry args={[3.6, 0.5, 3.2]} />
              </mesh>
            </group>
          );
        }),
      )}
      {/* Inlet louvre grilles on the south wall */}
      {[-12, 0, 12].map((x) => (
        <mesh key={x} position={[cx + x, 4.2, room.z1 - 0.3]} material={m.steelDark}>
          <boxGeometry args={[6, 4, 0.4]} />
        </mesh>
      ))}
      {/* Control panel */}
      <mesh position={[cx, 1.3, room.z1 - 2]} material={m.instrument} castShadow>
        <boxGeometry args={[5.4, 2.6, 0.8]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[cx - 1.8 + i * 1.2, 2.0, room.z1 - 2.4]} material={i % 2 ? m.emergencyLamp : m.lamp}>
          <boxGeometry args={[0.22, 0.22, 0.06]} />
        </mesh>
      ))}
      <mesh position={[cx, room.ceiling - 0.5, cz]} material={m.lamp}>
        <boxGeometry args={[7, 0.1, 0.4]} />
      </mesh>
    </group>
  );
}

export default function KamenGalleries({ materials: m }: { materials: KamenMaterials }) {
  const main = GALLERIES[0];
  const north = GALLERIES[1];
  const linkW = GALLERIES[2];
  const linkE = GALLERIES[3];
  const mainCz = (main.z0 + main.z1) / 2;
  const mainCx = (main.x0 + main.x1) / 2;
  const northCz = (north.z0 + north.z1) / 2;

  const sideWall = m.concrete;

  return (
    <group name="kamen-galleries">
      {/* ---------------- entry tunnels ---------------- */}
      {ENTRY_TUNNELS.map((t, i) => {
        const portal = PORTALS[i];
        const width = portal.width - 3;
        const crown = portal.height - 1;
        return (
          <group key={t.id}>
            <Vault
              length={127}
              width={width}
              crown={crown}
              springing={7.4}
              position={[(t.x0 + t.x1) / 2, 0, -96.5]}
              material={m.concrete}
              ribSpacing={9}
              ribMaterial={m.concreteWet}
              name={t.id}
            />
            <mesh position={[(t.x0 + t.x1) / 2, -0.15, -96.5]} material={m.floorSlab} receiveShadow>
              <boxGeometry args={[width + 0.6, 0.3, 127]} />
            </mesh>
            {/* centre drainage channel with grating */}
            <mesh position={[(t.x0 + t.x1) / 2, 0.004, -96.5]} material={m.pitFloor}>
              <boxGeometry args={[0.6, 0.02, 127]} />
            </mesh>
            {Array.from({ length: 20 }, (_, g) => (
              <mesh
                key={`grate-${g}`}
                position={[(t.x0 + t.x1) / 2, 0.02, -157 + g * 6]}
                material={m.steelDark}
              >
                <boxGeometry args={[0.78, 0.04, 0.5]} />
              </mesh>
            ))}
            {/* transverse construction joints */}
            {Array.from({ length: 10 }, (_, j) => (
              <mesh
                key={`joint-${j}`}
                position={[(t.x0 + t.x1) / 2, 0.006, -155 + j * 12.4]}
                material={m.pitFloor}
              >
                <boxGeometry args={[width + 0.4, 0.015, 0.09]} />
              </mesh>
            ))}
            {/* services run along the tunnel axis, not across it */}
            <group position={[t.x0 + 1.0, 0, -96.5]} rotation={[0, Math.PI / 2, 0]}>
              <ServiceRun length={118} y={3.4} z={0} materials={m} />
            </group>
            <group position={[t.x1 - 1.0, 0, -96.5]} rotation={[0, -Math.PI / 2, 0]}>
              <ServiceRun length={118} y={3.4} z={0} materials={m} flip />
            </group>
            {[-145, -120, -95, -70, -50].map((z, k) => (
              <EmergencyLight
                key={`em-${z}`}
                x={k % 2 ? t.x0 + 0.9 : t.x1 - 0.9}
                y={4.6}
                z={z}
                rotationY={k % 2 ? Math.PI / 2 : -Math.PI / 2}
                materials={m}
              />
            ))}
            <pointLight position={[(t.x0 + t.x1) / 2, 9, -120]} color="#c9b48a" intensity={45} distance={38} decay={2} />
          </group>
        );
      })}

      {/* ---------------- main gallery ---------------- */}
      <Vault
        length={main.x1 - main.x0}
        width={main.z1 - main.z0}
        crown={main.crown}
        springing={main.springing}
        position={[mainCx, GALLERY_FLOOR, mainCz]}
        rotationY={Math.PI / 2}
        material={m.concrete}
        ribSpacing={10}
        ribMaterial={m.concreteWet}
        name={main.id}
      />
      <mesh position={[mainCx, -0.15, mainCz]} material={m.floorSlab} receiveShadow>
        <boxGeometry args={[main.x1 - main.x0, 0.3, main.z1 - main.z0]} />
      </mesh>
      {/* taxi line, drainage and construction bays */}
      <mesh position={[mainCx, 0.006, mainCz]} material={m.markingYellow}>
        <boxGeometry args={[main.x1 - main.x0 - 6, 0.015, 0.28]} />
      </mesh>
      <mesh position={[mainCx, 0.004, mainCz - 9]} material={m.pitFloor}>
        <boxGeometry args={[main.x1 - main.x0 - 4, 0.02, 0.8]} />
      </mesh>
      <mesh position={[mainCx, 0.004, mainCz + 9]} material={m.pitFloor}>
        <boxGeometry args={[main.x1 - main.x0 - 4, 0.02, 0.8]} />
      </mesh>
      {Array.from({ length: 17 }, (_, i) => (
        <mesh key={`mg-joint-${i}`} position={[main.x0 + 12.4 * (i + 0.5), 0.007, mainCz]} material={m.pitFloor}>
          <boxGeometry args={[0.1, 0.015, main.z1 - main.z0 - 2]} />
        </mesh>
      ))}
      <ServiceRun length={400} y={4.6} z={main.z1 - 1.2} materials={m} flip />
      <ServiceRun length={400} y={4.6} z={main.z0 + 1.2} materials={m} />
      {Array.from({ length: 15 }, (_, i) => {
        const x = main.x0 + 14 + i * 28;
        const north = i % 2 === 0;
        return (
          <EmergencyLight
            key={`mg-em-${i}`}
            x={x}
            y={5.2}
            z={north ? main.z0 + 1.4 : main.z1 - 1.4}
            rotationY={north ? 0 : Math.PI}
            materials={m}
          />
        );
      })}
      {[main.x0 + 55, -110, -20, 80, main.x1 - 55].map((x) => (
        <pointLight key={`mgl-${x}`} position={[x, 12, mainCz]} color="#d3bd93" intensity={110} distance={62} decay={2} />
      ))}

      {/* ---------------- main gallery side walls & arches ---------------- */}
      {(() => {
        const openings = ENTRY_TUNNELS.map((t) => ({
          x0: t.x0,
          x1: t.x1,
          crown: t.crown - 1,
        }));
        const sorted = openings.sort((a, b) => a.x0 - b.x0);
        const solids: Array<[number, number]> = [];
        let cursor: number = main.x0;
        for (const o of sorted) {
          if (o.x0 > cursor) solids.push([cursor, o.x0]);
          cursor = o.x1;
        }
        if (cursor < main.x1) solids.push([cursor, main.x1]);
        return (
          <>
            {solids.map(([s0, s1], i) => (
              <mesh
                key={`mg-south-${i}`}
                position={[(s0 + s1) / 2, main.crown / 2, main.z1]}
                material={sideWall}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[s1 - s0, main.crown, 1.2]} />
              </mesh>
            ))}
            {openings.map((o) => (
              <ArchWall
                key={`mg-south-arch-${o.x0}`}
                width={o.x1 - o.x0 + 9}
                height={main.crown}
                thickness={1.2}
                openingWidth={o.x1 - o.x0}
                openingSpringing={7.4}
                openingCrown={o.crown}
                position={[(o.x0 + o.x1) / 2, 0, main.z1]}
                material={sideWall}
              />
            ))}
          </>
        );
      })()}

      {(() => {
        const openings = [
          { x0: linkW.x0, x1: linkW.x1, crown: linkW.crown },
          { x0: linkE.x0, x1: linkE.x1, crown: linkE.crown },
        ].sort((a, b) => a.x0 - b.x0);
        const solids: Array<[number, number]> = [];
        let cursor: number = main.x0;
        for (const o of openings) {
          if (o.x0 > cursor) solids.push([cursor, o.x0]);
          cursor = o.x1;
        }
        if (cursor < main.x1) solids.push([cursor, main.x1]);
        return (
          <>
            {solids.map(([s0, s1], i) => (
              <mesh
                key={`mg-north-${i}`}
                position={[(s0 + s1) / 2, main.crown / 2, main.z0]}
                material={sideWall}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[s1 - s0, main.crown, 1.2]} />
              </mesh>
            ))}
            {openings.map((o) => (
              <ArchWall
                key={`mg-north-arch-${o.x0}`}
                width={o.x1 - o.x0 + 9}
                height={main.crown}
                thickness={1.2}
                openingWidth={o.x1 - o.x0}
                openingSpringing={6}
                openingCrown={o.crown}
                position={[(o.x0 + o.x1) / 2, 0, main.z0]}
                material={sideWall}
              />
            ))}
          </>
        );
      })()}

      {/* main gallery end walls with personnel doors */}
      {[main.x0, main.x1].map((x, i) => (
        <group key={`end-${x}`}>
          <mesh position={[x, main.crown / 2, mainCz]} material={sideWall} castShadow receiveShadow>
            <boxGeometry args={[1.4, main.crown, main.z1 - main.z0]} />
          </mesh>
          <mesh position={[x + (i ? -0.75 : 0.75), 1.15, mainCz]} material={m.steelDark}>
            <boxGeometry args={[0.12, 2.3, 1.2]} />
          </mesh>
        </group>
      ))}

      {/* ---------------- cross galleries ---------------- */}
      {[linkW, linkE].map((g) => {
        const cx = (g.x0 + g.x1) / 2;
        const cz = (g.z0 + g.z1) / 2;
        const leftOpen = g.id === "gallery-link-west";
        return (
          <group key={g.id}>
            <Vault
              length={g.z1 - g.z0}
              width={g.x1 - g.x0}
              crown={g.crown}
              springing={g.springing}
              position={[cx, 0, cz]}
              material={m.concrete}
              ribSpacing={9}
              ribMaterial={m.concreteWet}
              name={g.id}
            />
            <mesh position={[cx, -0.15, cz]} material={m.floorSlab} receiveShadow>
              <boxGeometry args={[g.x1 - g.x0, 0.3, g.z1 - g.z0]} />
            </mesh>
            <mesh position={[cx, 0.006, cz]} material={m.markingYellow}>
              <boxGeometry args={[0.26, 0.015, g.z1 - g.z0 - 4]} />
            </mesh>
            <ServiceRun length={g.z1 - g.z0 - 6} y={4.0} z={cz} materials={m} />
            <group rotation={[0, Math.PI / 2, 0]} position={[leftOpen ? cx - 7 : cx + 7, 0, cz]}>
              <ServiceRun length={g.z1 - g.z0 - 6} y={4.0} z={0} materials={m} />
            </group>
            {[g.z0 + 12, cz, g.z1 - 12].map((z, k) => (
              <EmergencyLight key={z} x={k % 2 ? g.x0 + 1 : g.x1 - 1} y={4.4} z={z} rotationY={k % 2 ? Math.PI / 2 : -Math.PI / 2} materials={m} />
            ))}
            <pointLight position={[cx, 8, cz]} color="#c9b48a" intensity={46} distance={40} decay={2} />
          </group>
        );
      })}

      {/* ---------------- north gallery ---------------- */}
      <Vault
        length={north.x1 - north.x0}
        width={north.z1 - north.z0}
        crown={north.crown}
        springing={north.springing}
        position={[(north.x0 + north.x1) / 2, 0, northCz]}
        rotationY={Math.PI / 2}
        material={m.concrete}
        ribSpacing={9}
        ribMaterial={m.concreteWet}
        name={north.id}
      />
      <mesh position={[(north.x0 + north.x1) / 2, -0.15, northCz]} material={m.floorSlab} receiveShadow>
        <boxGeometry args={[north.x1 - north.x0, 0.3, north.z1 - north.z0]} />
      </mesh>
      <mesh position={[(north.x0 + north.x1) / 2, 0.006, northCz]} material={m.markingYellow}>
        <boxGeometry args={[north.x1 - north.x0 - 4, 0.015, 0.24]} />
      </mesh>
      <ServiceRun length={north.x1 - north.x0 - 4} y={3.9} z={north.z0 + 1.2} materials={m} />
      {[-110, -20, 70, 130].map((x, k) => (
        <EmergencyLight key={x} x={x} y={4.4} z={k % 2 ? north.z1 - 1.2 : north.z0 + 1.2} rotationY={k % 2 ? Math.PI : 0} materials={m} />
      ))}
      {[-110, 0, 110].map((x) => (
        <pointLight key={`ngl-${x}`} position={[x, 9, northCz]} color="#cbb68d" intensity={55} distance={50} decay={2} />
      ))}

      {/* north gallery south wall (open to cross galleries) */}
      {(() => {
        const openings = [
          { x0: linkW.x0, x1: linkW.x1, crown: linkW.crown },
          { x0: linkE.x0, x1: linkE.x1, crown: linkE.crown },
        ].sort((a, b) => a.x0 - b.x0);
        const solids: Array<[number, number]> = [];
        let cursor: number = north.x0;
        for (const o of openings) {
          if (o.x0 > cursor) solids.push([cursor, o.x0]);
          cursor = o.x1;
        }
        if (cursor < north.x1) solids.push([cursor, north.x1]);
        return (
          <>
            {solids.map(([s0, s1], i) => (
              <mesh key={`ng-s-${i}`} position={[(s0 + s1) / 2, north.crown / 2, north.z0]} material={sideWall} castShadow receiveShadow>
                <boxGeometry args={[s1 - s0, north.crown, 1.2]} />
              </mesh>
            ))}
            {openings.map((o) => (
              <ArchWall
                key={`ng-arch-${o.x0}`}
                width={o.x1 - o.x0 + 9}
                height={north.crown}
                thickness={1.2}
                openingWidth={o.x1 - o.x0}
                openingSpringing={6}
                openingCrown={o.crown}
                position={[(o.x0 + o.x1) / 2, 0, north.z0]}
                material={sideWall}
              />
            ))}
          </>
        );
      })()}

      {/* north gallery north wall: annex doorways */}
      {(() => {
        const doorOpenings = [
          { x0: -30, x1: -8 },
          { x0: 88, x1: 104 },
          { x0: -128, x1: -116 },
        ].sort((a, b) => a.x0 - b.x0);
        const solids: Array<[number, number]> = [];
        let cursor: number = north.x0;
        for (const o of doorOpenings) {
          if (o.x0 > cursor) solids.push([cursor, o.x0]);
          cursor = o.x1;
        }
        if (cursor < north.x1) solids.push([cursor, north.x1]);
        return (
          <>
            {solids.map(([s0, s1], i) => (
              <mesh key={`ng-n-${i}`} position={[(s0 + s1) / 2, north.crown / 2, north.z1]} material={sideWall} castShadow receiveShadow>
                <boxGeometry args={[s1 - s0, north.crown, 1.2]} />
              </mesh>
            ))}
            {doorOpenings.map((o) => (
              <ArchWall
                key={`ng-door-${o.x0}`}
                width={o.x1 - o.x0 + 5}
                height={north.crown}
                thickness={1.2}
                openingWidth={o.x1 - o.x0}
                openingSpringing={2.6}
                openingCrown={Math.min(north.crown - 1, 5.2)}
                position={[(o.x0 + o.x1) / 2, 0, north.z1]}
                material={sideWall}
              />
            ))}
          </>
        );
      })()}

      <MaintenanceHall materials={m} />
      <VentilationPlant materials={m} />
    </group>
  );
}
