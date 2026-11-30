"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { STRUCTURES, groundHeight, MINE_BUILDINGS } from "./wittenoomLayout";
import StElmoRecurringVictorianLamp from "../case01/StElmoRecurringVictorianLamp";

const PALETTE = {
  concrete: "#978c77",
  wall: "#d0c7a5",
  roof: "#a6a89b",
  rust: "#684639",
  wood: "#8e7b60",
  glass: "#536064",
  dark: "#383c35",
  brick: "#9c7860",
};
type Finish = keyof typeof PALETTE;
function buildTown() {
  const batches = new Map<Finish, THREE.BufferGeometry[]>();
  const add = (finish: Finish, g: THREE.BufferGeometry) => {
    if (!batches.has(finish)) batches.set(finish, []);
    batches.get(finish)!.push(g);
  };
  const box = (
    m: Finish,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateZ(rz);
    g.translate(x, y, z);
    add(m, g);
  };
  for (const s of STRUCTURES) {
    const y = groundHeight(s.x, s.z),
      w = s.width,
      d = s.depth,
      h = s.height;
    box("concrete", s.x, y + 0.09, s.z, w + 0.5, 0.18, d + 0.5);
    if (s.kind === "pad") {
      for (const dx of [-w / 2, w / 2])
        box("brick", s.x + dx, y + 0.22, s.z, 0.18, 0.28, d);
      continue;
    }
    if (s.kind === "civic") {
      box("wall", s.x, y + h / 2, s.z + d / 2, w, h, 0.23);
      box("wall", s.x - w / 2, y + h * 0.32, s.z, 0.23, h * 0.64, d);
      box("rust", s.x, y + h - 0.2, s.z + d / 2, 0.8, 0.1, 0.5);
      for (let i = 0; i < 4; i++)
        box(
          "dark",
          s.x - 3 + i * 2,
          y + 1.8,
          s.z + d / 2 - 0.13,
          0.045,
          0.045,
          0.08,
        );
      continue;
    }
    // Wall panels around actual openings, 0.9m doors and 1.25m windows.
    box("wall", s.x, y + h / 2, s.z + d / 2, w, h, 0.18);
    for (const dx of [-w / 2, w / 2])
      box("wall", s.x + dx, y + h / 2, s.z, 0.18, h, d);
    const front = s.z - d / 2;
    box("wall", s.x, y + 0.4, front, w, 0.8, 0.18);
    box("wall", s.x, y + h - 0.25, front, w, 0.5, 0.18);
    for (let i = 0; i < 4; i++) {
      const cx = s.x - w / 2 + ((i + 0.5) * w) / 4;
      box("wall", cx - w / 8 + 0.21, y + h / 2, front, 0.42, h, 0.18);
      box(
        i === 1 ? "dark" : "glass",
        cx,
        y + 1.57,
        front + 0.04,
        w / 4 - 0.48,
        1.1,
        0.06,
      );
      box("wood", cx, y + 0.99, front - 0.08, w / 4 - 0.32, 0.09, 0.17);
    }
    const doorX = s.x - w / 2 + w * 0.375;
    box("wood", doorX, y + 1.1, front - 0.09, 0.94, 2.04, 0.07);
    box("dark", doorX + 0.32, y + 1.03, front - 0.15, 0.04, 0.05, 0.04);
    // Gabled corrugated sheets, 15 degrees, 170mm ribs. No arbitrary cube roof.
    const pitch = Math.PI / 12,
      half = w / 2 + 0.45,
      rise = Math.tan(pitch) * half;
    for (const end of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [
            s.x - w / 2,
            y + h,
            s.z + (end * d) / 2,
            s.x + w / 2,
            y + h,
            s.z + (end * d) / 2,
            s.x,
            y + h + rise,
            s.z + (end * d) / 2,
          ],
          3,
        ),
      );
      g.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2),
      );
      g.setIndex([0, 1, 2]);
      g.computeVertexNormals();
      add("wall", g);
    }
    for (const side of [-1, 1]) {
      const positions: number[] = [],
        indices: number[] = [],
        uvs: number[] = [];
      const n = Math.ceil(half / 0.0425);
      for (let i = 0; i <= n; i++)
        for (const end of [-1, 1]) {
          const u = (half * i) / n;
          positions.push(
            s.x + side * u,
            y +
              h +
              rise -
              u * Math.tan(pitch) +
              Math.sin((u * Math.PI * 2) / 0.17) * 0.012,
            s.z + end * (d / 2 + 0.5),
          );
          uvs.push(u, end);
        }
      for (let i = 0; i < n; i++) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3),
      );
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      add("roof", g);
    }
    // Shaded verandah rather than a deep black doorway.
    box("roof", s.x, y + 2.42, front - 1.2, w + 0.6, 0.065, 2.5, 0.015);
    for (const dx of [-w / 2, 0, w / 2])
      box("wood", s.x + dx, y + 1.2, front - 2.3, 0.1, 2.4, 0.1);
    box("concrete", s.x, y + 0.13, front - 1.1, w + 0.4, 0.26, 2.7);
  }
  // Former power reticulation; poles remain, no modern active lighting.
  for (let z = -220; z <= 150; z += 55) {
    const x = -9,
      y = groundHeight(x, z);
    box("wood", x, y + 3.8, z, 0.19, 7.6, 0.19);
    box("wood", x, y + 6.8, z, 2.1, 0.12, 0.13);
    for (const dx of [-0.8, 0.8])
      box("glass", x + dx, y + 6.95, z, 0.12, 0.2, 0.12);
  }
  // Postal fixture and removed-name panel: no active evidence glow.
  const py = groundHeight(42, -20.8);
  box("rust", 42, py + 0.65, -20.8, 0.12, 1.3, 0.12);
  box("rust", 42, py + 1.31, -20.8, 0.65, 0.4, 0.38);
  box("dark", 42, py + 1.38, -21.01, 0.42, 0.025, 0.025);
  const cy = groundHeight(-42, 24.7);
  box("wood", -42, cy + 1, 24.7, 0.85, 1.1, 0.11);
  box("wall", -42, cy + 1, 24.62, 0.72, 0.96, 0.02);
  for (const dx of [-0.3, 0.3])
    box("wood", -42 + dx, cy + 0.24, 24.7, 0.07, 0.48, 0.09);
  // Controlled gorge boundary and warning posts.
  for (let x = 76; x < 113; x += 4) {
    const end = Math.min(113, x + 4),
      a = groundHeight(x, 473),
      b = groundHeight(end, 473);
    box(
      "rust",
      (x + end) / 2,
      (a + b) / 2 + 1,
      473,
      Math.hypot(end - x, b - a),
      0.1,
      0.12,
      Math.atan2(b - a, end - x),
    );
    box("rust", x, a + 0.6, 473, 0.12, 1.2, 0.12);
  }
  box("rust", 113, groundHeight(113, 473) + 0.6, 473, 0.12, 1.2, 0.12);
  // Distant, inactive mining massing lies up-gorge (~2.5km), not in the town.
  for (const [x, z] of MINE_BUILDINGS) {
    const y = groundHeight(x, z);
    box("rust", x, y + 3, z, 15, 6, 28);
    box("roof", x, y + 6.1, z, 16, 0.15, 29);
  }
  // Inactive narrow-gauge haulage remnant; typological mining reconstruction.
  const railY = groundHeight(120, 2450) + 0.18;
  for (const dx of [-0.4, 0.4])
    box("rust", 120 + dx, railY, 2450, 0.055, 0.08, 42);
  for (let z = 2430; z <= 2470; z += 2)
    box("wood", 120, railY - 0.1, z, 1.1, 0.12, 0.15);
  box("rust", 120, railY + 0.72, 2439, 1.3, 0.9, 1.9);
  for (const dx of [-0.5, 0.5])
    for (const dz of [-0.6, 0.6]) {
      const wheel = new THREE.CylinderGeometry(0.23, 0.23, 0.1, 8);
      wheel.rotateZ(Math.PI / 2);
      wheel.translate(120 + dx, railY + 0.2, 2439 + dz);
      add("dark", wheel);
    }
  const output = [...batches.entries()].map(([finish, geometries]) => {
    const geometry = mergeGeometries(geometries)!;
    geometry.computeBoundingSphere();
    for (const g of geometries) g.dispose();
    return { finish, geometry };
  });
  return output;
}
function Sign({
  x,
  z,
  label,
  small = false,
  erased = false,
}: {
  x: number;
  z: number;
  label: string;
  small?: boolean;
  erased?: boolean;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const c = canvas.getContext("2d")!;
    c.fillStyle = erased ? "#c9c1a4" : "#c4b898";
    c.fillRect(0, 0, 1024, 256);
    c.strokeStyle = "#5d6258";
    c.lineWidth = 12;
    c.strokeRect(12, 12, 1000, 232);
    c.fillStyle = erased ? "#777b65" : "#373f36";
    c.font = "bold 100px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(label, 512, 132);
    if (erased) {
      c.globalAlpha = 0.79;
      c.fillStyle = "#c2b89f";
      c.fillRect(30, 63, 875, 36);
      c.fillRect(90, 118, 890, 48);
      c.globalAlpha = 0.3;
      c.fillStyle = "#735d45";
      for (let i = 0; i < 70; i++)
        c.fillRect((i * 167) % 1024, (i * 73) % 256, 40, 2);
    }
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [label, erased]);
  const y = groundHeight(x, z),
    w = small ? 2 : 3.8,
    h = w / 4;
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group position={[x, y, z]}>
      {[-w * 0.36, w * 0.36].map((dx) => (
        <mesh key={dx} position={[dx, 0.95, 0.06]} castShadow>
          <boxGeometry args={[0.075, 1.9, 0.075]} />
          <meshStandardMaterial
            color="#7d7464"
            roughness={0.9}
            metalness={0.3}
          />
        </mesh>
      ))}
      <mesh position={[0, 1.75, 0]} castShadow>
        <boxGeometry args={[w, h, 0.045]} />
        <meshStandardMaterial color="#8d8b73" roughness={0.93} />
      </mesh>
      <mesh position={[0, 1.75, -0.025]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={texture} roughness={0.94} />
      </mesh>
    </group>
  );
}
export default function WittenoomBlockout() {
  const batches = useMemo(buildTown, []);
  return (
    <group name="wittenoom-static-structures">
      {batches.map(({ finish, geometry }) => (
        <mesh key={finish} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial
            color={PALETTE[finish]}
            roughness={finish === "glass" ? 0.65 : 0.9}
            metalness={finish === "roof" ? 0.25 : finish === "rust" ? 0.15 : 0}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      <Sign x={190} z={-210} label="WITTENOOM" erased />
      <Sign x={86} z={466} label="DANGER · ASBESTOS" small />
      <Sign x={42} z={-31.58} label="POST OFFICE" small />
      {/* Canonical Victorian Return Lamp for Return to Archive (Anchor: [220, -226]) */}
      <group position={[220, groundHeight(220, -226), -226]} name="wittenoom-victorian-return-lamp">
        <StElmoRecurringVictorianLamp position={[0, 0, 0]} />
        {/* Subtle warm amber illumination on ground around return landmark */}
        <pointLight position={[0, 3.2, 0]} color="#ffeedd" intensity={25} distance={12} decay={2} />
      </group>
    </group>
  );
}
