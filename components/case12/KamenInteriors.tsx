"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { KamenMaterials } from "./kamenMaterials";
import { ROOM_BY_ID } from "./kamenLayout";
import KamenRoomShell from "./KamenRoomShell";

/* ------------------------------------------------------------------ */
/* Command                                                             */
/* ------------------------------------------------------------------ */

function ConsolePosition({
  x,
  z,
  rotation,
  materials: m,
  index,
}: {
  x: number;
  z: number;
  rotation: number;
  materials: KamenMaterials;
  index: number;
}) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
      {/* pedestal desk with knee space */}
      <mesh position={[0, 0.72, 0]} material={m.steelDark} castShadow receiveShadow>
        <boxGeometry args={[1.7, 0.08, 0.85]} />
      </mesh>
      <mesh position={[0, 0.36, 0]} material={m.steelDark}>
        <boxGeometry args={[0.5, 0.72, 0.7]} />
      </mesh>
      {/* sloped instrument panel */}
      <mesh position={[0, 1.02, -0.22]} rotation={[-0.5, 0, 0]} material={m.instrument} castShadow>
        <boxGeometry args={[1.55, 0.7, 0.1]} />
      </mesh>
      {/* panel instruments: dials, switches, placards */}
      {[-0.5, -0.17, 0.17, 0.5].map((px, i) => (
        <group key={i} position={[px, 1.04, -0.02]} rotation={[-0.5, 0, 0]}>
          <mesh material={m.steelDark} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.075, 0.075, 0.03, 14]} />
          </mesh>
          <mesh position={[0, 0, 0.02]} material={m.mapPaper}>
            <circleGeometry args={[0.055, 14]} />
          </mesh>
          <mesh position={[0, 0.005, 0.03]} rotation={[0, 0, i * 0.6]} material={m.steelDark}>
            <boxGeometry args={[0.006, 0.045, 0.005]} />
          </mesh>
        </group>
      ))}
      {[0.28, 0.4, 0.52].map((px, i) => (
        <mesh key={`sw-${i}`} position={[px, 0.88, 0.2]} material={i === 0 ? m.emergencyLamp : m.lamp}>
          <boxGeometry args={[0.035, 0.035, 0.012]} />
        </mesh>
      ))}
      {/* telephone and log pad */}
      <group position={[-0.62, 0.78, 0.16]}>
        <mesh material={m.steelDark} castShadow>
          <boxGeometry args={[0.3, 0.09, 0.22]} />
        </mesh>
        <mesh position={[0, 0.08, 0]} material={m.steelDark} rotation={[0, 0, 0.18]}>
          <boxGeometry args={[0.26, 0.05, 0.06]} />
        </mesh>
      </group>
      <mesh position={[0.5, 0.77, 0.2]} material={m.mapPaper}>
        <boxGeometry args={[0.28, 0.012, 0.22]} />
      </mesh>
      {/* operator stool */}
      <group position={[0, 0, 0.85]}>
        <mesh position={[0, 0.47, 0]} material={m.timber}>
          <cylinderGeometry args={[0.21, 0.21, 0.07, 12]} />
        </mesh>
        <mesh position={[0, 0.23, 0]} material={m.steelDark}>
          <cylinderGeometry args={[0.045, 0.045, 0.46, 8]} />
        </mesh>
      </group>
      <mesh position={[0, 0.77, 0.3]} rotation={[0, 0.2, 0]} material={m.mapPaper}>
        <boxGeometry args={[0.24, 0.01, 0.3]} />
      </mesh>
      {index % 3 === 0 && (
        <pointLight position={[0, 1.4, 0.4]} color="#ffd9a6" intensity={6} distance={5} decay={2} />
      )}
    </group>
  );
}

function OperationsRoom({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["command-ops"];
  const cx = (room.x0 + room.x1) / 2;
  const cz = (room.z0 + room.z1) / 2;
  const h = room.ceiling;
  const consoles = useMemo(() => {
    const out: Array<{ x: number; z: number; rotation: number }> = [];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 4; i++) {
        out.push({
          x: room.x0 + 9 + i * 8.2,
          z: room.z0 + 10 + row * 9,
          rotation: Math.PI,
        });
      }
    }
    return out;
  }, [room.x0, room.z0]);

  return (
    <group>
      <KamenRoomShell room={room} materials={m} wallMaterial={m.concreteWet} ceilingMaterial={m.concreteSoffit} />
      {/* Wall map: dark plotting board with a drawn grid, not a lightbox */}
      <mesh position={[cx, 4.4, room.z0 + 0.3]}>
        <planeGeometry args={[14, 5.2]} />
        <meshStandardMaterial color="#4c4a3c" roughness={0.94} metalness={0.02} />
      </mesh>
      <mesh position={[cx, 4.4, room.z0 + 0.34]} material={m.timber}>
        <boxGeometry args={[14.4, 5.6, 0.08]} />
      </mesh>
      {[-4.5, -1.5, 1.5, 4.5].map((x) => (
        <mesh key={x} position={[cx + x, 4.4, room.z0 + 0.4]} material={m.steelDark}>
          <boxGeometry args={[0.02, 5.0, 0.02]} />
        </mesh>
      ))}
      {[-1.4, 0, 1.4].map((y) => (
        <mesh key={y} position={[cx, 4.4 + y, room.z0 + 0.4]} material={m.steelDark}>
          <boxGeometry args={[13.8, 0.02, 0.02]} />
        </mesh>
      ))}
      {/* Controller's desk facing the room */}
      <mesh position={[cx, 0.75, room.z0 + 3]} material={m.timber} castShadow>
        <boxGeometry args={[6.4, 0.1, 1.2]} />
      </mesh>
      <mesh position={[cx, 0.38, room.z0 + 3]} material={m.steelDark}>
        <boxGeometry args={[0.6, 0.76, 1.0]} />
      </mesh>
      <mesh position={[cx, 0.9, room.z0 + 2.6]} material={m.instrument} rotation={[-0.2, 0, 0]}>
        <boxGeometry args={[4.6, 0.5, 0.16]} />
      </mesh>

      {consoles.map((c, i) => (
        <ConsolePosition key={i} index={i} {...c} materials={m} />
      ))}

      {/* Status board with indicator lamps (not screens) */}
      <group position={[cx, 3.0, room.z1 - 0.4]}>
        <mesh material={m.steelDark} castShadow>
          <boxGeometry args={[9, 3.2, 0.2]} />
        </mesh>
        {Array.from({ length: 24 }, (_, i) => (
          <mesh
            key={i}
            position={[-3.9 + (i % 8) * 1.1, 1.0 - Math.floor(i / 8) * 0.72, 0.12]}
            material={i % 5 === 0 ? m.emergencyLamp : i % 3 === 0 ? m.lamp : m.steelDark}
          >
            <boxGeometry args={[0.16, 0.16, 0.04]} />
          </mesh>
        ))}
      </group>

      {/* Ceiling service grid and two fluorescent housings */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[cx + s * 10, h - 0.35, cz]} material={m.lamp}>
          <boxGeometry args={[8, 0.12, 0.5]} />
        </mesh>
      ))}
      <pointLight position={[cx, h - 1.2, cz]} color="#e8d9b8" intensity={26} distance={26} decay={2} />
      <pointLight position={[cx, 3.2, room.z0 + 6]} color="#cfd8c9" intensity={14} distance={16} decay={2} />
      <pointLight position={[cx + 14, 2.4, room.z1 - 4]} color="#cbb68d" intensity={10} distance={14} decay={2} />
      {/* Central plotting table with a raised map board */}
      <group position={[cx, 0, cz + 6]}>
        <mesh position={[0, 0.82, 0]} material={m.timber} castShadow receiveShadow>
          <boxGeometry args={[7.4, 0.12, 3.2]} />
        </mesh>
        {[-3, 0, 3].map((x) => (
          <mesh key={x} position={[x, 0.4, 0]} material={m.steelDark}>
            <boxGeometry args={[0.14, 0.8, 2.8]} />
          </mesh>
        ))}
        <mesh position={[0, 0.86, 0]}>
          <planeGeometry args={[4.6, 1.9]} />
          <meshStandardMaterial color="#5b5747" roughness={0.95} />
        </mesh>
        {[-1.6, -0.8, 0, 0.8, 1.6].map((x) => (
          <mesh key={`gl-${x}`} position={[x, 0.875, 0]} material={m.steelDark}>
            <boxGeometry args={[0.02, 1.7, 0.02]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function CommunicationsCentre({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["command-comms"];
  const cx = (room.x0 + room.x1) / 2;
  return (
    <group>
      <KamenRoomShell room={room} materials={m} wallMaterial={m.concreteWet} />
      {/* Radio rack rows */}
      {[0, 1, 2].map((row) =>
        [0, 1, 2, 3].map((col) => (
          <group key={`${row}-${col}`} position={[room.x0 + 4 + col * 6.4, 0, room.z0 + 5 + row * 7.5]}>
            <mesh position={[0, 1.05, 0]} material={m.instrument} castShadow receiveShadow>
              <boxGeometry args={[1.5, 2.1, 0.9]} />
            </mesh>
            {[0.35, 0.95, 1.55].map((y) => (
              <mesh key={y} position={[0, y, 0.47]} material={m.steelDark}>
                <boxGeometry args={[1.3, 0.5, 0.04]} />
              </mesh>
            ))}
            {[0.62, 0.84, 1.22, 1.44, 1.82].map((y, i) => (
              <mesh key={y} position={[-0.35 + (i % 3) * 0.45, y, 0.5]} material={i % 2 ? m.emergencyLamp : m.lamp}>
                <boxGeometry args={[0.07, 0.07, 0.02]} />
              </mesh>
            ))}
            <mesh position={[0.3, 2.2, 0]} material={m.rust}>
              <cylinderGeometry args={[0.03, 0.03, 0.3, 6]} />
            </mesh>
          </group>
        )),
      )}
      {/* Cipher room partition with steel door */}
      <mesh position={[room.x1 - 12, 1.7, room.z0 + 7]} material={m.concreteWet} castShadow>
        <boxGeometry args={[0.3, 3.4, 14]} />
      </mesh>
      <mesh position={[room.x1 - 12, 1.1, room.z0 + 14.4]} material={m.steelDark}>
        <boxGeometry args={[0.12, 2.2, 1.0]} />
      </mesh>
      {/* Teleprinter table */}
      <mesh position={[cx, 0.78, room.z1 - 2.4]} material={m.timber} castShadow>
        <boxGeometry args={[5, 0.1, 1.0]} />
      </mesh>
      {[-1.4, 0, 1.4].map((x) => (
        <group key={x} position={[cx + x, 0.9, room.z1 - 2.4]}>
          <mesh material={m.instrument} castShadow>
            <boxGeometry args={[0.9, 0.4, 0.6]} />
          </mesh>
          <mesh position={[0, 0.28, 0]} material={m.mapPaper}>
            <boxGeometry args={[0.5, 0.02, 0.4]} />
          </mesh>
        </group>
      ))}
      <mesh position={[cx, room.ceiling - 0.4, (room.z0 + room.z1) / 2]} material={m.lamp}>
        <boxGeometry args={[9, 0.1, 0.4]} />
      </mesh>
      <pointLight position={[cx, 3.0, (room.z0 + room.z1) / 2]} color="#cfd8c9" intensity={30} distance={24} decay={2} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Personnel                                                           */
/* ------------------------------------------------------------------ */

function Dormitory({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["pers-dorm"];
  const bunk = (x: number, z: number) => (
    <group key={`${x}-${z}`} position={[x, 0, z]}>
      {[0.45, 1.55].map((y) => (
        <group key={y}>
          <mesh position={[0, y, 0]} material={m.timber} castShadow>
            <boxGeometry args={[2.0, 0.12, 0.85]} />
          </mesh>
          <mesh position={[0, y + 0.12, 0]} material={m.canvas}>
            <boxGeometry args={[1.9, 0.08, 0.8]} />
          </mesh>
          <mesh position={[0, y + 0.22, -0.28]} material={m.canvas}>
            <boxGeometry args={[1.5, 0.16, 0.28]} />
          </mesh>
        </group>
      ))}
      {[-0.95, 0.95].map((sx) =>
        [-0.38, 0.38].map((sz) => (
          <mesh key={`${sx}-${sz}`} position={[sx, 0.9, sz]} material={m.steelDark}>
            <boxGeometry args={[0.06, 1.8, 0.06]} />
          </mesh>
        )),
      )}
    </group>
  );

  return (
    <group>
      <KamenRoomShell room={room} materials={m} />
      {[0, 1, 2].map((row) =>
        [0, 1].map((col) => bunk(room.x0 + 4.4 + col * 8.4, room.z0 + 4.6 + row * 7.2)),
      )}
      {/* lockers along the east wall */}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[room.x1 - 1.0, 0.95, room.z0 + 3 + i * 1.3]} material={m.steelDark} castShadow>
          <boxGeometry args={[0.9, 1.9, 1.1]} />
        </mesh>
      ))}
      <pointLight position={[(room.x0 + room.x1) / 2, 3.2, (room.z0 + room.z1) / 2]} color="#cbb68d" intensity={20} distance={18} decay={2} />
    </group>
  );
}

function MessHall({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["pers-mess"];
  return (
    <group>
      <KamenRoomShell room={room} materials={m} />
      {[0, 1, 2, 3].map((row) =>
        [0, 1].map((col) => (
          <group key={`${row}-${col}`} position={[room.x0 + 6 + col * 8, 0, room.z0 + 5 + row * 6]}>
            <mesh position={[0, 0.78, 0]} material={m.timber} castShadow>
              <boxGeometry args={[3.2, 0.09, 0.9]} />
            </mesh>
            {[-1.5, 1.5].map((x) => (
              <mesh key={x} position={[x, 0.38, 0]} material={m.steelDark}>
                <boxGeometry args={[0.08, 0.76, 0.8]} />
              </mesh>
            ))}
            {[-0.62, 0.62].map((z) => (
              <mesh key={z} position={[0, 0.45, z]} material={m.timber} castShadow>
                <boxGeometry args={[3.0, 0.07, 0.3]} />
              </mesh>
            ))}
          </group>
        )),
      )}
      {/* servery counter and kitchen range */}
      <mesh position={[room.x1 - 3, 1.05, (room.z0 + room.z1) / 2]} material={m.steel} castShadow>
        <boxGeometry args={[0.9, 0.1, 12]} />
      </mesh>
      <mesh position={[room.x1 - 3, 0.5, (room.z0 + room.z1) / 2]} material={m.steelDark}>
        <boxGeometry args={[0.8, 1.0, 12]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[room.x1 - 1.2, 0.55, room.z0 + 4 + i * 3]} material={m.steelDark} castShadow>
          <boxGeometry args={[1.2, 1.1, 2.2]} />
        </mesh>
      ))}
      <pointLight position={[(room.x0 + room.x1) / 2, 3.6, (room.z0 + room.z1) / 2]} color="#d8c49a" intensity={26} distance={20} decay={2} />
    </group>
  );
}

function MedicalBay({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["pers-medical"];
  return (
    <group>
      <KamenRoomShell room={room} materials={m} wallMaterial={m.concreteWet} />
      {[0, 1].map((i) => (
        <group key={i} position={[room.x0 + 4, 0, room.z0 + 5 + i * 6]}>
          <mesh position={[0, 0.62, 0]} material={m.enamelWhite} castShadow>
            <boxGeometry args={[2.0, 0.14, 0.95]} />
          </mesh>
          <mesh position={[0, 0.3, 0]} material={m.steelDark}>
            <boxGeometry args={[1.7, 0.6, 0.7]} />
          </mesh>
          <mesh position={[0, 0.72, -0.3]} material={m.canvas}>
            <boxGeometry args={[0.9, 0.12, 0.3]} />
          </mesh>
        </group>
      ))}
      <mesh position={[room.x1 - 1.0, 1.0, room.z0 + 4]} material={m.enamelWhite} castShadow>
        <boxGeometry args={[0.6, 2.0, 2.4]} />
      </mesh>
      <pointLight position={[(room.x0 + room.x1) / 2, 3.0, (room.z0 + room.z1) / 2]} color="#dfe6df" intensity={15} distance={14} decay={2} />
    </group>
  );
}

function TrainingRoom({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["pers-training"];
  return (
    <group>
      <KamenRoomShell room={room} materials={m} />
      {[0, 1, 2].map((row) => (
        <group key={row} position={[room.x0 + 4 + row * 2.2, 0, room.z0 + 6]}>
          <mesh position={[0, 1.0, 0]} material={m.timber} castShadow>
            <boxGeometry args={[1.6, 0.08, 5.4]} />
          </mesh>
          <mesh position={[0, 0.5, 0]} material={m.steelDark}>
            <boxGeometry args={[1.4, 1.0, 5.2]} />
          </mesh>
        </group>
      ))}
      <mesh position={[room.x1 - 0.4, 2.0, (room.z0 + room.z1) / 2]} material={m.steelDark}>
        <planeGeometry args={[6, 2.6]} />
      </mesh>
      <pointLight position={[(room.x0 + room.x1) / 2, 3.4, (room.z0 + room.z1) / 2]} color="#d8c9a6" intensity={16} distance={16} decay={2} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Archive                                                             */
/* ------------------------------------------------------------------ */

function ArchiveVault({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["archive-hall"];
  const rows = useMemo(() => {
    const out: Array<{ x: number; z: number; rot: number }> = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        out.push({ x: room.x0 + 9 + c * 22, z: room.z0 + 8 + r * 9, rot: 0 });
      }
    }
    return out;
  }, [room.x0, room.z0]);
  return (
    <group>
      <KamenRoomShell room={room} materials={m} wallMaterial={m.concreteWet} />
      {/* steel shelving ranges */}
      {rows.map((r, i) => (
        <group key={i} position={[r.x, 0, r.z]} rotation={[0, r.rot, 0]}>
          <mesh position={[0, 1.25, 0]} material={m.steelDark} castShadow receiveShadow>
            <boxGeometry args={[9, 2.5, 0.9]} />
          </mesh>
          <mesh position={[0, 2.55, 0]} material={m.steel}>
            <boxGeometry args={[9.2, 0.1, 1.0]} />
          </mesh>
          {[0.55, 1.2, 1.85].map((y) => (
            <mesh key={y} position={[0, y, 0]} material={m.steel}>
              <boxGeometry args={[9.0, 0.06, 0.86]} />
            </mesh>
          ))}
          {Array.from({ length: 14 }, (_, k) => (
            <mesh
              key={k}
              position={[-4 + k * 0.6, 1.05 + (k % 3) * 0.65, 0]}
              material={k % 4 === 0 ? m.canvas : m.mapPaper}
              castShadow
            >
              <boxGeometry args={[0.44, 0.34, 0.6]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* map and document table */}
      <mesh position={[(room.x0 + room.x1) / 2, 0.82, room.z1 - 4]} material={m.timber} castShadow>
        <boxGeometry args={[7, 0.1, 2.2]} />
      </mesh>
      {[-3, 0, 3].map((x) => (
        <mesh key={x} position={[(room.x0 + room.x1) / 2 + x, 0.4, room.z1 - 4]} material={m.steelDark}>
          <boxGeometry args={[0.08, 0.8, 1.8]} />
        </mesh>
      ))}
      <mesh position={[(room.x0 + room.x1) / 2, 0.9, room.z1 - 4]} material={m.mapPaper}>
        <boxGeometry args={[4.4, 0.02, 1.4]} />
      </mesh>
      {/* vault door at the entry */}
      <mesh position={[-140, 1.45, room.z1 - 0.45]} material={m.blastDoor} castShadow>
        <boxGeometry args={[3.4, 2.9, 0.35]} />
      </mesh>
      <pointLight position={[room.x0 + 20, 4.2, room.z0 + 10]} color="#cbb68d" intensity={30} distance={24} decay={2} />
      <pointLight position={[room.x1 - 16, 4.2, room.z1 - 8]} color="#cbb68d" intensity={22} distance={20} decay={2} />
    </group>
  );
}

function ArchiveControl({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["archive-control"];
  return (
    <group>
      <KamenRoomShell room={room} materials={m} wallMaterial={m.concreteWet} />
      <mesh position={[room.x1 - 3, 0.8, (room.z0 + room.z1) / 2]} material={m.instrument} castShadow>
        <boxGeometry args={[1.2, 0.12, 8]} />
      </mesh>
      {[-2.4, 0, 2.4].map((z) => (
        <group key={z} position={[room.x1 - 3, 1.0, (room.z0 + room.z1) / 2 + z]}>
          <mesh material={m.steelDark} castShadow>
            <boxGeometry args={[0.6, 1.6, 1.2]} />
          </mesh>
          <mesh position={[-0.32, 0.1, 0]} material={m.glass}>
            <boxGeometry args={[0.04, 0.5, 0.8]} />
          </mesh>
        </group>
      ))}
      {/* glazed partition to the vault */}
      <mesh position={[room.x0 + 0.4, 1.8, (room.z0 + room.z1) / 2]} material={m.glass}>
        <boxGeometry args={[0.08, 3.0, 10]} />
      </mesh>
      {[-3.6, 0, 3.6].map((z) => (
        <mesh key={z} position={[room.x0 + 0.4, 1.8, (room.z0 + room.z1) / 2 + z]} material={m.steelDark}>
          <boxGeometry args={[0.12, 3.2, 0.12]} />
        </mesh>
      ))}
      <pointLight position={[room.x1 - 1, 2.6, (room.z0 + room.z1) / 2]} color="#ffd9a6" intensity={16} distance={12} decay={2} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Surface buildings                                                   */
/* ------------------------------------------------------------------ */

function SurfaceRoom({ id, materials: m }: { id: string; materials: KamenMaterials }) {
  const room = ROOM_BY_ID[id];
  const w = room.x1 - room.x0;
  const d = room.z1 - room.z0;
  const cx = (room.x0 + room.x1) / 2;
  const cz = (room.z0 + room.z1) / 2;
  const h = room.ceiling - room.floor;
  const roofH = 1.4 + (w > 25 ? 1.2 : 0);
  return (
    <group>
      <KamenRoomShell room={room} materials={m} wallMaterial={m.concrete} withBeams={false} />
      {/* floor slab plinth and roof */}
      <mesh position={[cx, room.floor - 0.28, cz]} material={m.concreteWet} receiveShadow>
        <boxGeometry args={[w + 1.6, 0.56, d + 1.6]} />
      </mesh>
      <mesh position={[cx, room.ceiling + 0.6, cz]} material={m.concreteWet} castShadow receiveShadow>
        <boxGeometry args={[w + 1.2, 0.5, d + 1.2]} />
      </mesh>
      <mesh position={[cx, room.ceiling + 0.95, cz]} material={m.snow}>
        <boxGeometry args={[w + 1.3, 0.22, d + 1.3]} />
      </mesh>
      <mesh position={[cx, room.ceiling + roofH, cz]} material={m.concrete} castShadow>
        <boxGeometry args={[w * 0.42, 1.2, d * 0.42]} />
      </mesh>
      {/* windows with dark frames and sills */}
      {(() => {
        const count = Math.max(2, Math.floor(w / 4.5));
        return Array.from({ length: count }, (_, i) => {
          const x = room.x0 + (i + 1) * (w / (count + 1));
          return (
            <group key={i} position={[x, room.floor + 2.0, room.z1 + 0.06]}>
              <mesh material={m.steelDark}>
                <boxGeometry args={[1.5, 1.4, 0.1]} />
              </mesh>
              <mesh position={[0, 0, 0.06]} material={m.glass}>
                <boxGeometry args={[1.34, 1.24, 0.03]} />
              </mesh>
              <mesh position={[0, 0, 0.1]} material={m.steelDark}>
                <boxGeometry args={[0.05, 1.24, 0.03]} />
              </mesh>
              <mesh position={[0, -0.78, 0.16]} material={m.concreteWet}>
                <boxGeometry args={[1.7, 0.12, 0.3]} />
              </mesh>
            </group>
          );
        });
      })()}
      {/* door surround and step */}
      {room.door && (
        <group position={[room.door.x, 0, room.z1 + 0.1]}>
          <mesh position={[0, 1.6, 0]} material={m.steelDark}>
            <boxGeometry args={[room.door.width + 0.5, 3.2, 0.2]} />
          </mesh>
          <mesh position={[0, 1.5, 0.12]} material={m.timber}>
            <boxGeometry args={[room.door.width, 3.0, 0.08]} />
          </mesh>
          <mesh position={[0, -0.09, 0.6]} material={m.concreteWet} receiveShadow>
            <boxGeometry args={[room.door.width + 1.4, 0.18, 1.4]} />
          </mesh>
        </group>
      )}
      <pointLight position={[cx, h - 0.4, cz]} color="#d8c9a6" intensity={14} distance={Math.max(w, d) * 1.1} decay={2} />
    </group>
  );
}

function RadarStation({ materials: m }: { materials: KamenMaterials }) {
  const room = ROOM_BY_ID["radar-tech"];
  const cx = (room.x0 + room.x1) / 2;
  const cz = (room.z0 + room.z1) / 2;
  const mastY = room.ceiling + 2.2;
  return (
    <group>
      <SurfaceRoom id="radar-tech" materials={m} />
      {/* Support plinth into the rock bench */}
      <mesh position={[cx, room.floor / 2, cz]} material={m.concreteWet} receiveShadow castShadow>
        <boxGeometry args={[room.x1 - room.x0 + 3, room.floor, room.z1 - room.z0 + 3]} />
      </mesh>
      {/* Radar pedestal and parabolic dish on a braced tower */}
      <group position={[cx, room.ceiling + 0.9, cz]}>
        <mesh position={[0, 1.0, 0]} material={m.steelDark} castShadow>
          <cylinderGeometry args={[1.0, 1.3, 2.0, 12]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 1.6, 1.0, Math.sin(a) * 1.6]} rotation={[Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]} material={m.steel} castShadow>
              <boxGeometry args={[0.16, 3.4, 0.16]} />
            </mesh>
          );
        })}
        <mesh position={[0, 2.7, 0]} material={m.steel} castShadow>
          <cylinderGeometry args={[0.5, 0.7, 1.0, 12]} />
        </mesh>
        {/* Dish */}
        <group position={[0, 4.0, 0]} rotation={[-0.42, 0.5, 0]}>
          <mesh material={m.radarDish} castShadow>
            <sphereGeometry args={[3.2, 26, 14, 0, Math.PI * 2, 0, Math.PI / 3]} />
          </mesh>
          <mesh position={[0, 0.2, 0]} rotation={[Math.PI, 0, 0]} material={m.steelDark}>
            <cylinderGeometry args={[0.06, 0.06, 3.4, 8]} />
          </mesh>
          <mesh position={[0, 1.9, 0]} material={m.steelDark}>
            <boxGeometry args={[0.3, 0.3, 0.3]} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0, 0.6, 0]} rotation={[0, (i / 3) * Math.PI, 0]} material={m.steel}>
              <boxGeometry args={[6.0, 0.1, 0.1]} />
            </mesh>
          ))}
        </group>
        {/* Ladder and cable tray down the tower */}
        <mesh position={[1.9, 1.6, 0]} material={m.steelDark}>
          <boxGeometry args={[0.3, 5.2, 0.3]} />
        </mesh>
      </group>
      {/* Weather mast and obstruction light */}
      <mesh position={[room.x0 + 3, room.ceiling + 4.4, room.z0 + 4]} material={m.steel}>
        <cylinderGeometry args={[0.09, 0.12, 7.4, 8]} />
      </mesh>
      <mesh position={[room.x0 + 3, room.ceiling + 8.2, room.z0 + 4]} material={m.emergencyLamp}>
        <sphereGeometry args={[0.16, 10, 8]} />
      </mesh>
      <pointLight position={[cx, room.ceiling + 3, cz]} color="#dfe6e8" intensity={18} distance={18} decay={2} />
    </group>
  );
}

export default function KamenInteriors({ materials }: { materials: KamenMaterials }) {
  return (
    <group name="kamen-interiors">
      <OperationsRoom materials={materials} />
      <CommunicationsCentre materials={materials} />
      <Dormitory materials={materials} />
      <MessHall materials={materials} />
      <MedicalBay materials={materials} />
      <TrainingRoom materials={materials} />
      <ArchiveVault materials={materials} />
      <ArchiveControl materials={materials} />
      {[
        "guardhouse",
        "barracks-admin",
        "barracks-block",
        "vehicle-workshop",
        "airfield-ops",
      ].map((id) => (
        <SurfaceRoom key={id} id={id} materials={materials} />
      ))}
      <RadarStation materials={materials} />
    </group>
  );
}
