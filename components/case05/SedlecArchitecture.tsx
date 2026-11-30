"use client";
import { useEffect, useMemo } from "react";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SEDLEC, PIERS } from "./sedlecLayout";
type Finish = "plaster"|"stone"|"floor"|"wood"|"iron"|"roof"|"grass"|"gold"|"glass";
function texture(floor = false, masonry = false) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const ctx = c.getContext("2d")!;
  let seed = 514;
  const r = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.fillStyle = floor ? "#4f493c" : "#b8b2a2";
  ctx.fillRect(0, 0, 1024, 1024);
  if (floor) {
    const radius = 73;
    for (let row = -1; row < 11; row++)
      for (let col = -1; col < 9; col++) {
        const x = col * radius * 1.73 + (row % 2) * radius * 0.866,
          y = row * radius * 1.5;
        ctx.beginPath();
        for (let j = 0; j < 6; j++) {
          const a = (j * Math.PI) / 3 + Math.PI / 6;
          ctx.lineTo(
            x + Math.cos(a) * (radius - 1.6),
            y + Math.sin(a) * (radius - 1.6),
          );
        }
        const v = 80 + r() * 80;
        ctx.fillStyle = `rgb(${v + 10},${v + 3},${v - 9})`;
        ctx.fill();
        ctx.strokeStyle = "#34342b";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
  } else if (masonry) {
    ctx.fillStyle = "#7b7669";
    ctx.fillRect(0, 0, 1024, 1024);
    for (let row = -1; row < 11; row++)
      for (let col = -1; col < 7; col++) {
        const x = col * 171 + (row % 2) * 85.5,
          y = row * 103,
          v = 162 + r() * 26;
        ctx.fillStyle = `rgb(${v + 7},${v + 3},${v - 8})`;
        ctx.fillRect(x + 1.5, y + 1.5, 168, 100);
        ctx.strokeStyle = "#ded5bf30";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 3, 165, 97);
      }
  } else
    for (let i = 0; i < 140; i++) {
      const x = r() * 1024,
        y = r() * 1024,
        rad = 30 + r() * 170;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, i % 3 ? "#736c5c19" : "#e1d4b91c");
      g.addColorStop(1, "#7d786700");
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  for (let i = 0; i < 60000; i++) {
    const v = Math.floor(70 + r() * 150);
    ctx.fillStyle = `rgba(${v + 8},${v + 3},${v - 7},${r() * 0.14})`;
    ctx.fillRect(r() * 1024, r() * 1024, r() * 2 + 1, r() * 2 + 1);
  }
  for (let i = 0; i < 36; i++) {
    ctx.strokeStyle = floor ? "#32312638" : "#685e4c22";
    ctx.lineWidth = 0.5 + r();
    ctx.beginPath();
    let x = r() * 1024,
      y = r() * 1024;
    ctx.moveTo(x, y);
    for (let j = 0; j < 8; j++) {
      x += (r() - 0.5) * 25;
      y += r() * 20;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function vaultHeight(x: number, z: number, a: number, b: number, apex: number) {
  return (
    SEDLEC.spring +
    (apex - SEDLEC.spring) *
      Math.sqrt(Math.max(0, 1 - Math.min((x / a) ** 2, (z / b) ** 2)))
  );
}
function vault(cx: number, cz: number, a: number, b: number, apex: number) {
  const p: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const n = 32;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      const x = ((i / n) * 2 - 1) * a,
        z = ((j / n) * 2 - 1) * b;
      p.push(cx + x, vaultHeight(x, z, a, b, apex), cz + z);
      uv.push((cx + x) * 0.35, (cz + z) * 0.35);
    }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const k = i * (n + 1) + j;
      indices.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export default function SedlecArchitecture() {
  const data = useMemo(() => {
    const parts = new Map<
      string,
      { finish: Finish; zone: string; geometries: T.BufferGeometry[] }
    >();
    function add(
      g: T.BufferGeometry,
      finish: Finish,
      zone = "chapel",
      x = 0,
      y = 0,
      z = 0,
      rx = 0,
      ry = 0,
      rz = 0,
    ) {
      g.applyMatrix4(
        new T.Matrix4().compose(
          new T.Vector3(x, y, z),
          new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
          new T.Vector3(1, 1, 1),
        ),
      );
      g.deleteAttribute("normal");
      g.computeVertexNormals();
      if (!g.attributes.uv)
        g.setAttribute(
          "uv",
          new T.Float32BufferAttribute(
            new Float32Array(g.attributes.position.count * 2),
            2,
          ),
        );
      const key = zone + ":" + finish;
      if (!parts.has(key)) parts.set(key, { finish, zone, geometries: [] });
      parts.get(key)!.geometries.push(g.index ? g.toNonIndexed() : g);
    }
    const box = (
      f: Finish,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      zone = "chapel",
      ry = 0,
    ) => add(new T.BoxGeometry(w, h, d), f, zone, x, y, z, 0, ry);
    function tube(
      points: T.Vector3[],
      radius: number,
      f: Finish,
      zone = "chapel",
    ) {
      add(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points),
          Math.max(8, points.length * 2),
          radius,
          6,
          false,
        ),
        f,
        zone,
      );
    }
    function arch(
      cx: number,
      cz: number,
      alongX: boolean,
      half: number,
      base: number,
      rise: number,
      f: Finish,
      zone = "chapel",
      radius = 0.085,
    ) {
      const p = Array.from({ length: 33 }, (_, i) => {
        const u = (i / 32) * 2 - 1,
          y = base + rise * Math.sqrt(Math.max(0, 1 - u * u));
        return new T.Vector3(
          cx + (alongX ? u * half : 0),
          y,
          cz + (alongX ? 0 : u * half),
        );
      });
      tube(p, radius, f, zone);
    }
    // The nine vault webs meet along actual groins; mouldings vary by bay family.
    for (const x of [-4.2, 0, 4.2])
      for (const z of [-4.2, 0, 4.2]) {
        const a = 2.1,
          b = 2.1,
          apex = x === 0 && z === 0 ? 5.55 : 5.28;
        add(vault(x, z, a, b, apex), "plaster");
        for (const sign of [-1, 1]) {
          const p = Array.from({ length: 33 }, (_, i) => {
            const u = (i / 32) * 2 - 1;
            return new T.Vector3(
              x + u * a,
              vaultHeight(u * a, u * b * sign, a, b, apex) - 0.035,
              z + u * b * sign,
            );
          });
          tube(p, 0.052, "stone");
        }
        // Santini's angular petals and inset lozenges follow the curved web surface.
        for (let side = 0; side < 4; side++) {
          const angle = (side * Math.PI) / 2,
            shape =
              x === 0 || z === 0
                ? [
                    [0, 0],
                    [0.45, 0.35],
                    [0.9, 0.7],
                    [0.55, 1.12],
                    [0.18, 1.65],
                    [0, 1.9],
                    [-0.18, 1.65],
                    [-0.55, 1.12],
                    [-0.9, 0.7],
                    [-0.45, 0.35],
                    [0, 0],
                  ]
                : [
                    [0, 0],
                    [0.35, 0.65],
                    [0, 1.85],
                    [-0.35, 0.65],
                    [0, 0],
                  ];
          const p = shape.map(([u, v]) => {
            const xx = u * Math.cos(angle) - v * Math.sin(angle),
              zz = u * Math.sin(angle) + v * Math.cos(angle);
            return new T.Vector3(
              x + xx,
              vaultHeight(xx, zz, a, b, apex) - 0.042,
              z + zz,
            );
          });
          tube(p, 0.022, "stone");
        }
        add(
          new T.CylinderGeometry(0.13, 0.13, 0.08, 12),
          "stone",
          "chapel",
          x,
          apex - 0.07,
          z,
        );
      }
    for (const edge of [-6.3, -2.1, 2.1, 6.3])
      for (const c of [-4.2, 0, 4.2]) {
        arch(c, edge, true, 2.1, SEDLEC.spring, 2.38, "stone");
        arch(edge, c, false, 2.1, SEDLEC.spring, 2.38, "stone");
      }
    for (const [x, z] of PIERS) {
      box("stone", x, 0.12, z, 1.04, 0.24, 1.04);
      box("stone", x, 0.3, z, 0.86, 0.16, 0.86);
      box("plaster", x, 1.62, z, 0.73, 2.56, 0.73);
      box("stone", x, 2.86, z, 1.02, 0.22, 1.02);
      for (const dx of [-0.36, 0.36])
        for (const dz of [-0.36, 0.36])
          add(
            new T.CylinderGeometry(0.065, 0.07, 2.55, 8),
            "stone",
            "chapel",
            x + dx,
            1.58,
            z + dz,
          );
    }
    // Lower walls are pierced masonry, not opaque slabs with windows pasted on.
    function wall(
      length: number,
      height: number,
      windows: {
        u: number;
        y: number;
        w: number;
        h: number;
        round?: boolean;
      }[],
      f: Finish,
      zone: string,
      x: number,
      y: number,
      z: number,
      ry = 0,
      door?: { u: number; w: number; h: number },
    ) {
      const s = new T.Shape();
      s.moveTo(-length / 2, 0);
      s.lineTo(length / 2, 0);
      s.lineTo(length / 2, height);
      s.lineTo(-length / 2, height);
      s.closePath();
      for (const win of windows) {
        const h = new T.Path();
        if (win.round)
          h.absellipse(
            win.u,
            win.y,
            win.w / 2,
            win.h / 2,
            0,
            Math.PI * 2,
            true,
          );
        else {
          h.moveTo(win.u - win.w / 2, win.y);
          h.lineTo(win.u - win.w / 2, win.y + win.h * 0.64);
          h.quadraticCurveTo(
            win.u - win.w * 0.22,
            win.y + win.h * 0.92,
            win.u,
            win.y + win.h,
          );
          h.quadraticCurveTo(
            win.u + win.w * 0.22,
            win.y + win.h * 0.92,
            win.u + win.w / 2,
            win.y + win.h * 0.64,
          );
          h.lineTo(win.u + win.w / 2, win.y);
          h.closePath();
        }
        s.holes.push(h);
      }
      if (door) {
        // Door notch cuts all the way to the floor without a coplanar cap.
        const d = door;
        const shape = new T.Shape();
        shape.moveTo(-length / 2, 0);
        shape.lineTo(d.u - d.w / 2, 0);
        shape.lineTo(d.u - d.w / 2, d.h);
        shape.lineTo(d.u + d.w / 2, d.h);
        shape.lineTo(d.u + d.w / 2, 0);
        shape.lineTo(length / 2, 0);
        shape.lineTo(length / 2, height);
        shape.lineTo(-length / 2, height);
        shape.closePath();
        shape.holes = s.holes;
        add(
          new T.ExtrudeGeometry(shape, {
            depth: 0.65,
            bevelEnabled: false,
            curveSegments: 16,
          }),
          f,
          zone,
          x,
          y,
          z,
          0,
          ry,
        );
      } else
        add(
          new T.ExtrudeGeometry(s, {
            depth: 0.65,
            bevelEnabled: false,
            curveSegments: 16,
          }),
          f,
          zone,
          x,
          y,
          z,
          0,
          ry,
        );
      for (const win of windows) {
        if (win.round) {
          add(
            new T.TorusGeometry(win.w / 2, 0.075, 8, 32),
            "stone",
            zone,
            x + win.u,
            y + win.y,
            z,
            0,
            ry,
          );
        } else {
          const points = [
            [-win.w / 2, 0],
            [-win.w / 2, win.h * 0.64],
            [-win.w * 0.24, win.h * 0.9],
            [0, win.h],
            [win.w * 0.24, win.h * 0.9],
            [win.w / 2, win.h * 0.64],
            [win.w / 2, 0],
          ].map(([u, v]) =>
            new T.Vector3(win.u + u, win.y + v, 0)
              .applyAxisAngle(new T.Vector3(0, 1, 0), ry)
              .add(new T.Vector3(x, y, z)),
          );
          tube(points, 0.065, "stone", zone);
        }
        const point = (u: number, v: number) =>
          new T.Vector3(win.u + u, win.y + v, -0.018)
            .applyAxisAngle(new T.Vector3(0, 1, 0), ry)
            .add(new T.Vector3(x, y, z));
        tube(
          [
            point(0, win.round ? -win.h * 0.47 : 0),
            point(0, win.round ? win.h * 0.47 : win.h * 0.96),
          ],
          0.012,
          "iron",
          zone,
        );
        for (const v of win.round ? [0] : [win.h * 0.3, win.h * 0.64])
          tube(
            [point(-win.w * 0.46, v), point(win.w * 0.46, v)],
            0.012,
            "iron",
            zone,
          );
      }
    }
    const lowerWindows = [-4.2, 0, 4.2].map((u) => ({
      u,
      y: 3.48,
      w: 1.05,
      h: 1.05,
      round: true,
    }));
    wall(12.6, 5.6, lowerWindows, "plaster", "chapel", 0, 0, -6.95);
    wall(12.6, 5.6, lowerWindows, "plaster", "chapel", 0, 0, 6.3);
    wall(12.6, 5.6, [], "plaster", "chapel", -6.95, 0, 0, Math.PI / 2, {
      u: 0,
      w: 2.65,
      h: 4.8,
    });
    wall(12.6, 5.6, [], "plaster", "chapel", 6.3, 0, 0, Math.PI / 2, {
      u: 0,
      w: 4.2,
      h: 5.3,
    });
    // Hexagonal stonework at the centre; presbytery edges retain rhomboid accents.
    add(
      new T.PlaneGeometry(12.6, 12.6),
      "floor",
      "chapel",
      0,
      0.005,
      0,
      -Math.PI / 2,
    );
    box("stone", 8.4, 0.085, 0, 4.2, 0.17, 4.2);
    add(
      new T.PlaneGeometry(4.2, 4.2),
      "floor",
      "chapel",
      8.4,
      0.178,
      0,
      -Math.PI / 2,
    );
    wall(
      4.2,
      5.6,
      [{ u: 0, y: 1.9, w: 1.35, h: 2.9 }],
      "plaster",
      "chapel",
      10.5,
      0,
      0,
      Math.PI / 2,
    );
    for (const side of [-1, 1])
      wall(4.2, 5.6, [], "plaster", "chapel", 8.4, 0, side < 0 ? -2.75 : 2.1);
    for (const x of [7.35, 9.45]) {
      add(vault(x, 0, 1.05, 2.1, 5.3), "plaster");
      for (const sign of [-1, 1])
        tube(
          Array.from({ length: 25 }, (_, i) => {
            const u = (i / 24) * 2 - 1;
            return new T.Vector3(
              x + u * 1.05,
              vaultHeight(u * 1.05, u * 2.1, 1.05, 2.1, 5.3) - 0.04,
              u * 2.1 * sign,
            );
          }),
          0.045,
          "stone",
        );
    }
    // Historic broad west descent: seventeen 170 mm risers, 300 mm treads.
    for (let step = 0; step < 17; step++) {
      const y = SEDLEC.ground - (step + 1) * SEDLEC.riser;
      box(
        "stone",
        SEDLEC.stairStart + (step + 0.5) * 0.3,
        y - 0.09,
        0,
        0.3,
        0.18,
        2.8,
        "entrance",
      );
      box(
        "stone",
        SEDLEC.stairStart + (step + 0.5) * 0.3,
        y - 0.025,
        0,
        0.29,
        0.05,
        2.82,
        "entrance",
      );
    }
    for (const s of [-1, 1]) {
      box("plaster", -7.75, 2.12, s * 1.68, 5.6, 4.25, 0.32, "entrance");
      const p = [
        new T.Vector3(-10.3, 3.8, s * 1.45),
        new T.Vector3(-5.2, 0.92, s * 1.45),
      ];
      tube(p, 0.035, "wood", "entrance");
    }
    box("floor", -11.1, 2.8, 0, 1.6, 0.18, 3, "entrance");
    wall(5.2, 4.1, [], "plaster", "entrance", -12, 2.89, 0, Math.PI / 2, {
      u: 0,
      w: 2.2,
      h: 2.8,
    });
    for (const side of [-1, 1])
      wall(
        5.4,
        4.1,
        [{ u: 0, y: 1.4, w: 0.9, h: 1.65 }],
        "plaster",
        "entrance",
        -9.25,
        2.89,
        side < 0 ? -3.25 : 2.6,
      );
    // Exterior: narrower upper Gothic chapel, low side terraces, real twin west towers.
    for (const side of [-1, 1]) {
      box("stone", 0, 5.63, side * 4.65, 13.2, 0.28, 3.3, "exterior");
      wall(
        12.6,
        6.0,
        [-4.2, 0, 4.2].map((u) => ({ u, y: 1.1, w: 1.15, h: 3.8 })),
        "stone",
        "exterior",
        0,
        5.75,
        side < 0 ? -3.55 : 2.9,
        0,
        side > 0 ? { u: -4.95, w: 1.45, h: 2.4 } : undefined,
      );
      for (const x of [-5.8, -2, 1.8, 5.6, 9.4])
        box("stone", x, 8.38, side * 3.35, 0.34, 5.1, 0.65, "exterior");
      const roof = new T.BufferGeometry();
      roof.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            -6.85,
            14.8,
            0,
            8.4,
            14.8,
            0,
            10.75,
            11.78,
            side * 3.55,
            -6.85,
            11.78,
            side * 3.55,
          ],
          3,
        ),
      );
      roof.setAttribute(
        "uv",
        new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2),
      );
      roof.setIndex([0, 1, 2, 0, 2, 3]);
      add(roof, "roof", "exterior");
      box("stone", -6.25, 8.85, side * 3.05, 1.05, 12.0, 1.05, "exterior");
      for (const y of [4.0, 8.2, 11.4, 14.3])
        box("stone", -6.25, y, side * 3.05, 1.24, 0.15, 1.24, "exterior");
      for (const xoff of [-0.42, 0.42])
        for (const zoff of [-0.42, 0.42])
          box(
            "stone",
            -6.25 + xoff,
            15.0,
            side * 3.05 + zoff,
            0.12,
            1.2,
            0.12,
            "exterior",
          );
      const profile = [
        new T.Vector2(0.64, 0),
        new T.Vector2(0.5, 0.14),
        new T.Vector2(0.42, 0.34),
        new T.Vector2(0.52, 0.65),
        new T.Vector2(0.45, 0.92),
        new T.Vector2(0.18, 1.16),
        new T.Vector2(0.12, 1.4),
        new T.Vector2(0.21, 1.65),
        new T.Vector2(0.09, 1.92),
        new T.Vector2(0.02, 2.65),
      ];
      add(
        new T.LatheGeometry(profile, 8),
        "roof",
        "exterior",
        -6.25,
        15.55,
        side * 3.05,
      );
      box("gold", -6.25, 18.45, side * 3.05, 0.025, 0.65, 0.025, "exterior");
      box("gold", -6.25, 18.54, side * 3.05, 0.025, 0.025, 0.3, "exterior");
    }
    // Pitched west vestibule roof and Gothic upper gable.
    wall(
      5.8,
      6,
      [{ u: 0, y: 3.15, w: 1.35, h: 2.4 }],
      "stone",
      "exterior",
      -6.95,
      5.75,
      0,
      Math.PI / 2,
      { u: 0, w: 1.7, h: 2.55 },
    );
    wall(
      3.6,
      6,
      [{ u: 0, y: 1.1, w: 1.4, h: 3.8 }],
      "stone",
      "exterior",
      10.5,
      5.75,
      0,
      Math.PI / 2,
    );
    const hip = new T.BufferGeometry();
    hip.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [10.75, 11.78, -3.55, 10.75, 11.78, 3.55, 8.4, 14.8, 0],
        3,
      ),
    );
    hip.setAttribute(
      "uv",
      new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2),
    );
    add(hip, "roof", "exterior");
    const gable = new T.Shape();
    gable.moveTo(-2.9, 0);
    gable.lineTo(2.9, 0);
    gable.lineTo(0, 3.1);
    gable.closePath();
    add(
      new T.ExtrudeGeometry(gable, { depth: 0.3, bevelEnabled: false }),
      "stone",
      "exterior",
      -6.4,
      11.75,
      0,
      0,
      Math.PI / 2,
    );
    for (const side of [-1, 1])
      add(
        new T.PlaneGeometry(5.7, 3.5),
        "roof",
        "exterior",
        -9.2,
        7.96,
        side * 1.3,
        side < 0 ? -Math.PI / 2 - 0.64 : -Math.PI / 2 + 0.64,
      );
    // Ground, boundaries and grave placement are reconstructed from registered site data.
    // Central memorial slab; each storey's own altar is built from its reference.
    box("stone", 0, 0.035, 0, 1.15, 0.06, 2.0);
    // Sanctuary furnishings await measured placement against period photographs.
    const batches = [...parts.entries()].map(([key, p]) => ({
      key,
      finish: p.finish,
      zone: p.zone,
      geometry: mergeGeometries(p.geometries),
    }));
    for (const p of parts.values()) p.geometries.forEach((g) => g.dispose());
    const plaster = texture(),
      floor = texture(true),
      masonry = texture(false, true);
    masonry.repeat.set(0.35, 0.35);
    floor.repeat.set(3.4, 3.4);
    const materials: Record<Finish, T.MeshStandardMaterial> = {
      plaster: new T.MeshStandardMaterial({
        color: "#c7c1af",
        map: plaster,
        bumpMap: plaster,
        bumpScale: 0.006,
        roughness: 0.97,
        side: T.DoubleSide,
      }),
      stone: new T.MeshStandardMaterial({
        color: "#a19b88",
        map: masonry,
        bumpMap: masonry,
        bumpScale: 0.008,
        roughness: 0.92,
        side: T.DoubleSide,
      }),
      floor: new T.MeshStandardMaterial({
        color: "white",
        map: floor,
        roughness: 0.84,
      }),
      wood: new T.MeshStandardMaterial({
        color: "#4a3220",
        map: plaster,
        roughness: 0.88,
      }),
      iron: new T.MeshStandardMaterial({
        color: "#34322c",
        metalness: 0.65,
        roughness: 0.7,
      }),
      roof: new T.MeshStandardMaterial({
        color: "#4d5553",
        map: plaster,
        roughness: 0.82,
        metalness: 0.15,
        side: T.DoubleSide,
      }),
      grass: new T.MeshStandardMaterial({
        color: "#525546",
        map: plaster,
        roughness: 1,
      }),
      gold: new T.MeshStandardMaterial({
        color: "#aa8749",
        metalness: 0.7,
        roughness: 0.45,
      }),
      glass: new T.MeshStandardMaterial({
        color: "#d7dbd3",
        emissive: "#9fa99d",
        emissiveIntensity: 0.12,
        roughness: 0.65,
      }),
    };
    return { batches, materials, textures: [plaster, floor, masonry] };
  }, []);
  useEffect(
    () => () => {
      data.batches.forEach((b) => b.geometry.dispose());
      Object.values(data.materials).forEach((m) => m.dispose());
      data.textures.forEach((t) => t.dispose());
    },
    [data],
  );
  return (
    <group name="sedlec-reconstructed-architecture">
      {data.batches.map((b) => (
        <mesh
          key={b.key}
          name={`sedlec-${b.zone}-${b.finish}`}
          geometry={b.geometry}
          material={data.materials[b.finish]}
          castShadow={b.finish !== "grass"}
          receiveShadow
        />
      ))}
    </group>
  );
}
