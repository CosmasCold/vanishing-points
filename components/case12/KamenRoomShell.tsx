"use client";

import React from "react";
import * as THREE from "three";
import { KamenMaterials } from "./kamenMaterials";
import { KamenRoom } from "./kamenLayout";

/**
 * Rectangular annex shell: floor slab, ceiling, four walls with one real
 * doorway. Walls are 0.5 m reinforced concrete with skirting and ceiling beams.
 */
export default function KamenRoomShell({
  room,
  materials: m,
  wallMaterial,
  ceilingMaterial,
  withBeams = true,
}: {
  room: KamenRoom;
  materials: KamenMaterials;
  wallMaterial?: THREE.Material;
  ceilingMaterial?: THREE.Material;
  withBeams?: boolean;
}) {
  const walls = wallMaterial ?? m.concrete;
  const ceiling = ceilingMaterial ?? m.concreteSoffit;
  const h = room.ceiling - room.floor;
  const w = room.x1 - room.x0;
  const d = room.z1 - room.z0;
  const cx = (room.x0 + room.x1) / 2;
  const cz = (room.z0 + room.z1) / 2;
  const t = 0.5;

  const door = room.door;
  const doorOnNorth = door ? Math.abs(door.z - room.z0) < Math.abs(door.z - room.z1) : true;
  const doorOnWest = door ? Math.abs(door.x - room.x0) < Math.abs(door.x - room.x1) : true;
  const nearX = door ? Math.min(Math.abs(door.x - room.x0), Math.abs(door.x - room.x1)) : 99;
  const nearZ = door ? Math.min(Math.abs(door.z - room.z0), Math.abs(door.z - room.z1)) : 99;
  const doorAxis: "x" | "z" = nearX < nearZ ? "x" : "z";
  const doorHeadH = h - 3.0;

  // Wall segments (two per face, split around the doorway)
  const segments: Array<{ pos: [number, number, number]; size: [number, number, number] }> = [];
  const pushXFace = (x: number, isWest: boolean) => {
    if (door && doorAxis === "x" && isWest === doorOnWest) {
      const half = door.width / 2;
      const frontLen = door.z - half - room.z0;
      const backLen = room.z1 - (door.z + half);
      if (frontLen > 0.05) segments.push({ pos: [x, room.floor + h / 2, room.z0 + frontLen / 2], size: [t, h, frontLen] });
      if (backLen > 0.05) segments.push({ pos: [x, room.floor + h / 2, room.z1 - backLen / 2], size: [t, h, backLen] });
      if (doorHeadH > 0.1) segments.push({ pos: [x, room.floor + 3.0 + doorHeadH / 2, door.z], size: [t, doorHeadH, door.width] });
    } else {
      segments.push({ pos: [x, room.floor + h / 2, cz], size: [t, h, d] });
    }
  };
  const pushZFace = (z: number, isNorth: boolean) => {
    if (door && doorOnNorth === isNorth) {
      const half = door.width / 2;
      const leftLen = door.x - half - room.x0;
      const rightLen = room.x1 - (door.x + half);
      if (leftLen > 0.05) segments.push({ pos: [room.x0 + leftLen / 2, room.floor + h / 2, z], size: [leftLen, h, t] });
      if (rightLen > 0.05) segments.push({ pos: [room.x1 - rightLen / 2, room.floor + h / 2, z], size: [rightLen, h, t] });
      // door head
      const headH = h - 3.0;
      if (headH > 0.1) {
        segments.push({ pos: [door.x, room.floor + 3.0 + headH / 2, z], size: [door.width, headH, t] });
      }
    } else {
      segments.push({ pos: [cx, room.floor + h / 2, z], size: [w, h, t] });
    }
  };

  pushXFace(room.x0, true);
  pushXFace(room.x1, false);
  pushZFace(room.z0, true);
  pushZFace(room.z1, false);

  return (
    <group name={`room-${room.id}`}>
      <mesh position={[cx, room.floor - 0.15, cz]} material={m.floorSlab} receiveShadow>
        <boxGeometry args={[w + 1, 0.3, d + 1]} />
      </mesh>
      <mesh position={[cx, room.ceiling + 0.2, cz]} material={ceiling} receiveShadow castShadow>
        <boxGeometry args={[w + 1, 0.4, d + 1]} />
      </mesh>
      {segments.map((s, i) => (
        <mesh key={i} position={s.pos} material={walls} castShadow receiveShadow>
          <boxGeometry args={s.size} />
        </mesh>
      ))}
      {/* skirting */}
      {[
        { pos: [room.x0 + t / 2, room.floor + 0.14, cz] as [number, number, number], size: [0.08, 0.28, d] as [number, number, number] },
        { pos: [room.x1 - t / 2, room.floor + 0.14, cz] as [number, number, number], size: [0.08, 0.28, d] as [number, number, number] },
        { pos: [cx, room.floor + 0.14, room.z0 + t / 2] as [number, number, number], size: [w, 0.28, 0.08] as [number, number, number] },
        { pos: [cx, room.floor + 0.14, room.z1 - t / 2] as [number, number, number], size: [w, 0.28, 0.08] as [number, number, number] },
      ].map((s, i) => (
        <mesh key={`sk-${i}`} position={s.pos} material={m.concreteWet}>
          <boxGeometry args={s.size} />
        </mesh>
      ))}
      {withBeams &&
        Array.from({ length: Math.max(2, Math.floor(w / 7)) }, (_, i) => {
          const count = Math.max(2, Math.floor(w / 7));
          const step = w / count;
          const x = room.x0 + step * (i + 0.5);
          return (
            <mesh key={`beam-${i}`} position={[x, room.ceiling - 0.22, cz]} material={m.concreteWet} castShadow>
              <boxGeometry args={[0.34, 0.44, d]} />
            </mesh>
          );
        })}
      {/* door frame */}
      {door && (
        <group>
          <mesh
            position={[door.x, room.floor + 1.55, door.z]}
            material={m.steelDark}
            rotation={[0, doorAxis === "x" ? Math.PI / 2 : 0, 0]}
          >
            <boxGeometry args={[door.width + 0.3, 3.1, 0.16]} />
          </mesh>
          <mesh
            position={[door.x, room.floor + 1.5, door.z]}
            material={m.concreteWet}
            rotation={[0, doorAxis === "x" ? Math.PI / 2 : 0, 0]}
          >
            <boxGeometry args={[door.width - 0.2, 3.0, 0.1]} />
          </mesh>
        </group>
      )}
    </group>
  );
}
