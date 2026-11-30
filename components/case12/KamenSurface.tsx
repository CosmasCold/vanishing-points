"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { KamenMaterials } from "./kamenMaterials";
import {
  AIRFIELD,
  CLIFF_HEIGHT,
  CLIFF_Z,
  PORTALS,
  RADAR_STAIR,
  RADAR_TERRACE,
  RUNWAYS,
  TAXIWAY,
  mountainHeight,
} from "./kamenLayout";

/* ------------------------------------------------------------------ */
/* Mountain                                                            */
/* ------------------------------------------------------------------ */

function Mountain({ materials: m }: { materials: KamenMaterials }) {
  const geometry = useMemo(() => {
    const width = 900;
    const depth = 500;
    const segX = 190;
    const segZ = 130;
    const g = new THREE.PlaneGeometry(width, depth, segX, segZ);
    g.rotateX(-Math.PI / 2);

    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors: number[] = [];
    const rock = new THREE.Color("#8d9598");
    const darkRock = new THREE.Color("#59646a");
    const snow = new THREE.Color("#dae3e8");
    const forest = new THREE.Color("#414c39");
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      // Front edge starts behind the escarpment so the terrain can never form a
      // ramp across a portal mouth.
      const z = pos.getZ(i) - 296;
      const h = mountainHeight(x, z);
      // Ridged relief: narrow gullies, buttresses and broken benches rather than
      // a single smooth cone.
      const ridge = Math.abs(Math.sin(x * 0.021 + z * 0.012));
      const gully = Math.sin(x * 0.071 + z * 0.043) * 2.6 + Math.sin(x * 0.019 - z * 0.031) * 5.4;
      const bench = Math.sin(h * 0.09) * 2.2;
      const y = Math.max(46, h + (gully + ridge * 6.5 + bench) * Math.min(1, Math.max(0, h - 30) / 90));
      pos.setY(i, y);
      pos.setZ(i, z);

      const snowline = 84 + Math.sin(x * 0.028) * 14 + Math.abs(Math.sin(z * 0.04)) * 9;
      const strata = (y % 9) / 9;
      // Patchy snow caught on benches and in gullies, independent of altitude
      const patch = Math.sin(x * 0.09 + z * 0.05) * Math.sin(x * 0.031 - z * 0.08);
      if (z > -190) c.copy(rock).lerp(darkRock, 0.25 + 0.3 * strata);
      else if (y > snowline || (y > 58 && patch > 0.55)) c.copy(snow).lerp(rock, 0.1 + 0.4 * (1 - strata));
      else if (y > 58) c.copy(rock).lerp(darkRock, 0.22 + 0.42 * strata);
      else c.copy(forest).lerp(rock, 0.55);
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);

  const material = useMemo(() => {
    const mat = m.limestone.clone();
    mat.vertexColors = true;
    mat.map = m.limestone.map;
    mat.color = new THREE.Color("#cfcabd");
    mat.roughness = 0.97;
    mat.flatShading = true;
    return mat;
  }, [m.limestone]);

  return (
    <mesh geometry={geometry} material={material} receiveShadow name="kamen-massif" />
  );
}

/** Far ridge line closing the horizon north of the massif. */
function DistantRidges({ materials: m }: { materials: KamenMaterials }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1600, 260, 90, 10);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ridge = 90 + Math.sin(x * 0.004) * 46 + Math.sin(x * 0.011 + 1.2) * 22;
      const taper = Math.max(0, 1 - Math.abs(z) / 130);
      pos.setY(i, ridge * taper);
      pos.setZ(i, z - 900);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return <mesh geometry={geo} material={m.limestoneDark} receiveShadow name="kamen-distant-ridges" />;
}

/* ------------------------------------------------------------------ */
/* Escarpment                                                          */
/* ------------------------------------------------------------------ */

function RockApron({ materials: m }: { materials: KamenMaterials }) {
  const geo = useMemo(() => {
    const n = 60;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= n; i++) {
      const x = -460 + (i / n) * 920;
      const n1 = Math.sin(x * 0.031) * 2.2 + Math.sin(x * 0.011 + 1.3) * 3.4;
      // rear edge meets the massif front, front edge sits on the cliff top
      positions.push(x, 30 + n1 * 0.4, CLIFF_Z - 2);
      positions.push(x, 47 + n1, CLIFF_Z - 13);
      uvs.push(i / n, 0, i / n, 1);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }, []);

  return (
    <group>
      <mesh geometry={geo} material={m.limestoneDark} receiveShadow castShadow name="kamen-rock-apron" />
      {/* Vertical rock wall closing the escarpment-to-massif transition: without
          it the heightfield reads as a floating ceiling with sky beneath. */}
      {Array.from({ length: 48 }, (_, i) => {
        const x = -470 + i * 19.6;
        const n = Math.sin(i * 1.7) * 1.6;
        return (
          <mesh
            key={i}
            position={[x, 39 + n * 0.5, CLIFF_Z - 12]}
            rotation={[0, n * 0.02, 0]}
            material={m.limestoneDark}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[20.4, 24 + n * 2.4, 9]} />
          </mesh>
        );
      })}
    </group>
  );
}

function Escarpment({ materials: m }: { materials: KamenMaterials }) {
  const blocks = useMemo(() => {
    const out: Array<{ x: number; y: number; z: number; w: number; h: number; d: number; rot: number }> = [];
    const step = 15;
    for (let x = -470; x < 470; x += step) {
      const nearPortal = PORTALS.some((p) => Math.abs(x - p.x) < p.width / 2 + 9);
      if (nearPortal) continue;
      const n = Math.sin(x * 0.11) * 0.5 + Math.sin(x * 0.037 + 2.1) * 0.5;
      const crag = Math.sin(x * 0.043 + 0.8) * 6.5 + Math.sin(x * 0.017) * 5;
      const h = CLIFF_HEIGHT - 2 + n * 4.5 + crag;
      out.push({
        x, y: h / 2 - 2, z: CLIFF_Z - 5 + n * 2.4,
        w: step + 1.6, h, d: 12 + crag * 0.4,
        rot: n * 0.03,
      });
    }
    return out;
  }, []);

  return (
    <group name="kamen-escarpment">
      {blocks.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} rotation={[0, b.rot, 0]} material={m.limestone} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
        </mesh>
      ))}
      {/* Rock headers above each portal so no sky shows through the head wall */}
      {PORTALS.map((p) => (
        <group key={`header-${p.id}`}>
          <mesh position={[p.x, CLIFF_HEIGHT - 1.5, CLIFF_Z - 6]} material={m.limestone} castShadow receiveShadow>
            <boxGeometry args={[p.width + 18, 9, 10]} />
          </mesh>
          <mesh position={[p.x, CLIFF_HEIGHT - 6.2, CLIFF_Z - 0.2]} material={m.limestoneDark} castShadow>
            <boxGeometry args={[p.width + 19, 1.6, 3.2]} />
          </mesh>
        </group>
      ))}
      {/* Concrete pilaster rhythm and string courses across the long elevation */}
      {Array.from({ length: 18 }, (_, i) => {
        const x = -420 + i * 49.4;
        if (PORTALS.some((p) => Math.abs(x - p.x) < p.width / 2 + 6)) return null;
        return (
          <group key={`pil-${i}`} position={[x, 0, CLIFF_Z + 2.4]}>
            <mesh position={[0, 12, 0]} material={m.concrete} castShadow>
              <boxGeometry args={[2.0, 24, 1.4]} />
            </mesh>
            <mesh position={[0, 24.4, 0]} material={m.concreteWet} castShadow>
              <boxGeometry args={[2.4, 0.5, 1.8]} />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 22.6, CLIFF_Z + 0.2]} material={m.concreteWet}>
        <boxGeometry args={[900, 0.35, 0.5]} />
      </mesh>
      {/* Damp streaks under the cornice */}
      {Array.from({ length: 26 }, (_, i) => (
        <mesh
          key={`cl-streak-${i}`}
          position={[-420 + i * 33.6, 17.5, CLIFF_Z + 0.35]}
          material={m.concreteWet}
        >
          <boxGeometry args={[1.1, 7 + (i % 4) * 2.4, 0.05]} />
        </mesh>
      ))}
      {/* Ventilation exhaust louvres for the underground plant */}
      {[-316, -262, 262, 316].map((x) => (
        <group key={`louvre-${x}`} position={[x, 8.5, CLIFF_Z + 0.42]}>
          <mesh material={m.steelDark}>
            <boxGeometry args={[5.4, 3.6, 0.3]} />
          </mesh>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} position={[0, 1.3 - k * 0.65, 0.18]} material={m.steel}>
              <boxGeometry args={[5.0, 0.22, 0.08]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Snow on the escarpment ledges */}
      {blocks.filter((_, i) => i % 2 === 0).map((b, i) => (
        <mesh key={`cap-${i}`} position={[b.x, b.y + b.h / 2 + 0.12, b.z]} material={m.snow} castShadow>
          <boxGeometry args={[b.w - 1.2, 0.24, b.d - 2.4]} />
        </mesh>
      ))}
      {/* Talus and scree at the foot */}
      {Array.from({ length: 26 }, (_, i) => {
        const x = -440 + i * 35 + Math.sin(i * 3.1) * 10;
        const z = CLIFF_Z + 5 + Math.abs(Math.sin(i * 1.7)) * 5;
        if (PORTALS.some((p) => Math.abs(x - p.x) < p.width / 2 + 10)) return null;
        return (
          <mesh key={`scree-${i}`} position={[x, 0.5, z]} rotation={[0.1, i * 0.7, 0.12]} material={m.limestoneDark} castShadow receiveShadow>
            <dodecahedronGeometry args={[1.8 + Math.abs(Math.sin(i)) * 2.4, 0]} />
          </mesh>
        );
      })}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Airfield                                                            */
/* ------------------------------------------------------------------ */

function Runway({
  runway,
  materials: m,
}: {
  runway: (typeof RUNWAYS)[number];
  materials: KamenMaterials;
}) {
  const length = runway.z1 - runway.z0;
  const cz = (runway.z0 + runway.z1) / 2;
  const lights = Math.floor(length / 26);
  return (
    <group key={runway.id} name={runway.id}>
      {/* pavement and gravel shoulders */}
      <mesh position={[runway.x, 0.09, cz]} material={m.runwayConcrete} receiveShadow>
        <boxGeometry args={[runway.width, 0.22, length]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[runway.x + s * (runway.width / 2 + 4), 0.02, cz]} material={m.asphalt} receiveShadow>
          <boxGeometry args={[8, 0.08, length]} />
        </mesh>
      ))}
      {/* centreline dashes */}
      {Array.from({ length: Math.floor(length / 30) }, (_, i) => (
        <mesh key={`dash-${i}`} position={[runway.x, 0.215, runway.z0 + 18 + i * 30]} material={m.markingWhite}>
          <boxGeometry args={[0.9, 0.012, 16]} />
        </mesh>
      ))}
      {/* threshold bars */}
      {[runway.z0 + 12, runway.z1 - 12].map((z) =>
        [-1, 1].map((s) =>
          Array.from({ length: 6 }, (_, i) => (
            <mesh key={`th-${z}-${s}-${i}`} position={[runway.x + s * (3 + i * 2.1), 0.218, z]} material={m.markingWhite}>
              <boxGeometry args={[1.1, 0.012, 12]} />
            </mesh>
          )),
        ),
      )}
      {/* runway designator bars */}
      {[runway.z0 + 40, runway.z1 - 40].map((z) =>
        Array.from({ length: 3 }, (_, i) => (
          <mesh key={`des-${z}-${i}`} position={[runway.x, 0.218, z + i * 3]} material={m.markingWhite}>
            <boxGeometry args={[6, 0.012, 1.4]} />
          </mesh>
        )),
      )}
      {/* edge and threshold lights */}
      {Array.from({ length: lights }, (_, i) => (
        <group key={`edge-${i}`}>
          {[-1, 1].map((s) => (
            <group key={s} position={[runway.x + s * (runway.width / 2 + 1), 0, runway.z0 + 14 + i * 26]}>
              <mesh material={m.steelDark} position={[0, 0.34, 0]}>
                <cylinderGeometry args={[0.09, 0.11, 0.3, 8]} />
              </mesh>
              <mesh position={[0, 0.53, 0]} material={i % 4 === 0 ? m.emergencyLamp : i > lights - 4 ? m.emergencyLamp : m.lamp}>
                <sphereGeometry args={[0.1, 8, 6]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {/* drainage gratings on the shoulder */}
      {Array.from({ length: Math.floor(length / 44) }, (_, i) => (
        <mesh key={`drain-${i}`} position={[runway.x + runway.width / 2 + 1.3, 0.12, runway.z0 + 20 + i * 44]} material={m.steelDark}>
          <boxGeometry args={[0.9, 0.05, 1.6]} />
        </mesh>
      ))}
      {/* ploughed snow banks beyond the shoulders */}
      {[-1, 1].map((s) => (
        <mesh key={`bank-${s}`} position={[runway.x + s * (runway.width / 2 + 12), 0.32, cz]} material={m.snow} receiveShadow>
          <boxGeometry args={[5, 0.6, length - 20]} />
        </mesh>
      ))}
    </group>
  );
}

function Airfield({ materials: m }: { materials: KamenMaterials }) {
  const aprons = (
    <>
      {/* main apron / taxiway spine in front of the portals */}
      <mesh position={[0, 0.06, -3]} material={m.runwayConcrete} receiveShadow>
        <boxGeometry args={[560, 0.16, 66]} />
      </mesh>
      <mesh position={[0, 0.19, 40]} material={m.markingYellow}>
        <boxGeometry args={[TAXIWAY.maxX - TAXIWAY.minX, 0.012, 0.34]} />
      </mesh>
      {/* connectors from apron to each runway threshold */}
      {RUNWAYS.map((r) => (
        <group key={`conn-${r.id}`}>
          <mesh position={[r.x, 0.08, 82]} material={m.runwayConcrete} receiveShadow>
            <boxGeometry args={[34, 0.18, 46]} />
          </mesh>
          <mesh position={[r.x, 0.185, 82]} material={m.markingYellow}>
            <boxGeometry args={[0.3, 0.012, 38]} />
          </mesh>
        </group>
      ))}
      {/* link aprons under each portal */}
      {PORTALS.map((p) => (
        <mesh key={`apron-${p.id}`} position={[p.x, 0.11, -18]} material={m.asphalt} receiveShadow>
          <boxGeometry args={[p.width + 26, 0.2, 26]} />
        </mesh>
      ))}
      {/* fuel hardstand beside the eastern portal group */}
      <mesh position={[220, 0.1, -8]} material={m.runwayConcrete} receiveShadow>
        <boxGeometry args={[60, 0.18, 40]} />
      </mesh>
      <mesh position={[220, 0.2, -8]} material={m.markingYellow}>
        <boxGeometry args={[56, 0.012, 0.3]} />
      </mesh>
      {/* concrete bund and fuel point cabinets */}
      {[200, 240].map((x) => (
        <group key={x} position={[x, 0, 2]}>
          <mesh position={[0, 0.45, 0]} material={m.concreteWet} castShadow receiveShadow>
            <boxGeometry args={[5.2, 0.9, 2.4]} />
          </mesh>
          <mesh position={[0, 1.0, 0]} material={m.steelDark} castShadow>
            <boxGeometry args={[4.6, 0.2, 1.9]} />
          </mesh>
          <mesh position={[0, 1.25, 0.3]} material={m.rust}>
            <cylinderGeometry args={[0.12, 0.12, 0.9, 8]} />
          </mesh>
        </group>
      ))}
    </>
  );

  return (
    <group name="kamen-airfield">
      {/* snow ground beyond the pavement */}
      <mesh position={[0, -0.04, 150]} rotation={[-Math.PI / 2, 0, 0]} material={m.snow} receiveShadow>
        <planeGeometry args={[1500, 1500]} />
      </mesh>
      {aprons}
      {RUNWAYS.map((r) => (
        <Runway key={r.id} runway={r} materials={m} />
      ))}
      {/* taxilane edge lights across the apron */}
      {Array.from({ length: 14 }, (_, i) => (
        <group key={`ap-lamp-${i}`} position={[-240 + i * 36, 0, 12]}>
          <mesh position={[0, 0.4, 0]} material={m.steelDark}>
            <cylinderGeometry args={[0.07, 0.09, 0.34, 6]} />
          </mesh>
          <mesh position={[0, 0.58, 0]} material={m.lamp}>
            <sphereGeometry args={[0.09, 8, 6]} />
          </mesh>
        </group>
      ))}
      {/* service road from the airfield threshold to the portal aprons */}
      <mesh position={[0, 0.05, 170]} material={m.asphalt} receiveShadow>
        <boxGeometry args={[11, 0.1, 300]} />
      </mesh>
      {[-2.6, 2.6].map((x) => (
        <mesh key={`rut-${x}`} position={[x, 0.11, 170]} material={m.pitFloor} receiveShadow>
          <boxGeometry args={[0.7, 0.02, 296]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`roadbank-${s}`} position={[s * 7.4, 0.28, 170]} material={m.snow} receiveShadow>
          <boxGeometry args={[3.6, 0.5, 296]} />
        </mesh>
      ))}

      {/* perimeter road, graded and ploughed */}
      <mesh position={[0, 0.04, 340]} material={m.asphalt} receiveShadow>
        <boxGeometry args={[660, 0.1, 12]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 326, 0.04, 200]} material={m.asphalt} receiveShadow>
          <boxGeometry args={[12, 0.1, 280]} />
        </mesh>
      ))}
      {/* road west to the barracks compound */}
      <mesh position={[-260, 0.05, 165]} material={m.asphalt} receiveShadow>
        <boxGeometry args={[160, 0.1, 10]} />
      </mesh>
      {/* surface drainage culverts at the foot of the escarpment */}
      {[-300, -200, 0, 200, 300].map((x) => (
        <group key={`culvert-${x}`} position={[x, 0, CLIFF_Z + 8]}>
          <mesh material={m.concreteWet} castShadow receiveShadow>
            <boxGeometry args={[3.4, 1.4, 2.4]} />
          </mesh>
          <mesh position={[0, -0.2, 1.24]} material={m.steelDark}>
            <circleGeometry args={[0.7, 14]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Radar bench                                                         */
/* ------------------------------------------------------------------ */

function RadarBench({ materials: m }: { materials: KamenMaterials }) {
  const t = RADAR_TERRACE;
  const r = RADAR_STAIR;
  const rampLen = Math.hypot(r.z0 - r.z1, t.y);
  const slope = Math.atan2(t.y, r.z0 - r.z1);
  const cz = (r.z0 + r.z1) / 2;
  return (
    <group name="kamen-radar-bench">
      {/* rock-faced plinth supporting the terrace */}
      <mesh position={[t.x, t.y / 2 - 0.4, t.z]} material={m.limestone} castShadow receiveShadow>
        <boxGeometry args={[t.width, t.y, t.depth]} />
      </mesh>
      <mesh position={[t.x, t.y - 0.05, t.z]} material={m.concrete} receiveShadow>
        <boxGeometry args={[t.width - 4, 0.3, t.depth - 4]} />
      </mesh>
      {/* parapet */}
      {[
        { x: t.x, z: t.z - t.depth / 2 + 0.5, w: t.width, d: 1 },
        { x: t.x - t.width / 2 + 0.5, z: t.z, w: 1, d: t.depth },
        { x: t.x + t.width / 2 - 0.5, z: t.z, w: 1, d: t.depth },
      ].map((p, i) => (
        <group key={i}>
          <mesh position={[p.x, t.y + 0.65, p.z]} material={m.concreteWet} castShadow>
            <boxGeometry args={[p.w, 1.3, p.d]} />
          </mesh>
          <mesh position={[p.x, t.y + 1.38, p.z]} material={m.snow}>
            <boxGeometry args={[p.w + 0.05, 0.16, p.d + 0.05]} />
          </mesh>
        </group>
      ))}
      {/* graded ramp with kerbs and guard rail */}
      <group position={[r.x, 0, cz]} rotation={[slope, 0, 0]}>
        <mesh position={[0, t.y / 2, 0]} material={m.asphalt} receiveShadow>
          <boxGeometry args={[r.width, 0.3, rampLen]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (r.width / 2 + 0.4), t.y / 2 + 0.35, 0]} material={m.concreteWet} castShadow>
            <boxGeometry args={[0.7, 0.9, rampLen]} />
          </mesh>
        ))}
      </group>
      {/* guard posts along the ramp */}
      {Array.from({ length: 9 }, (_, i) => {
        const z = r.z1 + 3 + i * ((r.z0 - r.z1) / 9);
        const y = ((210 - z) / 64) * t.y;
        return (
          <group key={i}>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[r.x + s * (r.width / 2 + 1.0), y + 0.85, z]} material={m.steelDark}>
                <boxGeometry args={[0.14, 1.0, 0.14]} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* cable trench from the terrace edge down to the airfield */}
      <mesh position={[t.x + 24, 0.12, 170]} material={m.concreteWet} receiveShadow>
        <boxGeometry args={[1.6, 0.24, 70]} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Forest                                                              */
/* ------------------------------------------------------------------ */

function Forest({ materials: m }: { materials: KamenMaterials }) {
  const data = useMemo(() => {
    const out: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    let seed = 1337;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 520; i++) {
      const x = -430 + rnd() * 860;
      const z = -520 + rnd() * 400;
      const y = mountainHeight(x, z);
      if (y < 46 || y > 96) continue;
      if (z > CLIFF_Z - 24) continue;
      if (Math.abs(x - RADAR_TERRACE.x) < 50 && Math.abs(z - RADAR_TERRACE.z) < 60) continue;
      out.push({ x, y, z, s: 0.7 + rnd() * 1.5, rot: rnd() * Math.PI });
    }
    for (let i = 0; i < 90; i++) {
      const x = -420 + rnd() * 150;
      const z = 150 + rnd() * 190;
      out.push({ x, y: 0, z, s: 0.8 + rnd() * 1.2, rot: rnd() * Math.PI });
    }
    return out;
  }, []);

  return (
    <group name="kamen-forest">
      {data.map((t, i) => (
        <group key={i} position={[t.x, t.y, t.z]} rotation={[0, t.rot, 0]} scale={t.s}>
          <mesh position={[0, 1.2, 0]} material={m.timber} castShadow>
            <cylinderGeometry args={[0.12, 0.2, 2.4, 6]} />
          </mesh>
          <mesh position={[0, 4.0, 0]} material={m.forest} castShadow>
            <coneGeometry args={[1.5, 4.6, 7]} />
          </mesh>
          <mesh position={[0, 6.0, 0]} material={m.forest} castShadow>
            <coneGeometry args={[1.05, 3.6, 7]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export default function KamenSurface({ materials }: { materials: KamenMaterials }) {
  return (
    <group name="kamen-surface">
      <Mountain materials={materials} />
      <DistantRidges materials={materials} />
      <RockApron materials={materials} />
      <Escarpment materials={materials} />
      <Airfield materials={materials} />
      <RadarBench materials={materials} />
      <Forest materials={materials} />
    </group>
  );
}
