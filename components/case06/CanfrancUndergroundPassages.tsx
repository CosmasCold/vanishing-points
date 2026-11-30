"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CanfrancBatchedBoxes, CanfrancBatchedShapes, type CanfrancBox } from "./CanfrancBatchedGeometry";
import { applyCanfrancSurfaceWeathering, createCanfrancSurfaceAtlas } from "./canfrancSurfaceWeathering";
import { createCanfrancStoneBaluster } from "./canfrancRealismGeometry";
import {
  MAIN_UNDERPASS,
  NORTH_UNDERPASS,
  VESTIBULE_STAIR,
} from "./canfrancSpatialPlan";

/**
 * Canfranc underpasses and subterranean engineering (1928-1970).
 *
 * Documented pedestrian works reconstructed here:
 *  - The monumental vestibule stair, now descending through the east side of
 *    the hall directly into the main pedestrian underpass.
 *  - The main cross-underpass linking the vestibule, the western "Antigua
 *    Puerta" stair head and the eastern platform stair.
 *  - The northern service underpass connecting the French baggage hall to the
 *    freight apron.
 *  - Ramírez de Dampierre's stone drainage culverts, presented as engineering
 *    conduits with inspection grates, never as passenger routes.
 *
 * Every stair is generated from canfrancSpatialPlan, so its treads match the
 * walkable ramp used by the camera solver exactly.
 */
export function CanfrancUndergroundPassages() {
  const scene = useMemo(() => {
    const materials = {
      tile: new THREE.MeshStandardMaterial({ color: "#e8ede6", roughness: 0.42, name: "canfranc-subway-metro-glazed-tile" }),
      darkTile: new THREE.MeshStandardMaterial({ color: "#283430", roughness: 0.55, name: "canfranc-subway-plinth-dark-tile" }),
      stone: new THREE.MeshStandardMaterial({ color: "#7a7469", roughness: 0.94, name: "canfranc-underground-granite-pavement" }),
      balustrade: new THREE.MeshStandardMaterial({ color: "#cfc4b0", roughness: 0.92, name: "canfranc-vestibule-marble-balustrade" }),
      brick: new THREE.MeshStandardMaterial({ color: "#7e523f", roughness: 0.95, name: "canfranc-vault-engineering-brick" }),
      iron: new THREE.MeshStandardMaterial({ color: "#222a28", roughness: 0.72, metalness: 0.65, name: "canfranc-subway-forged-iron-grates" }),
      brass: new THREE.MeshStandardMaterial({ color: "#a48b52", roughness: 0.58, metalness: 0.45, name: "canfranc-underpass-brass-nosings" }),
      wood: new THREE.MeshStandardMaterial({ color: "#463628", roughness: 0.88, name: "canfranc-tunnel-shoring-timber" }),
      water: new THREE.MeshStandardMaterial({ color: "#1c2c28", roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.82, name: "canfranc-drainage-standing-water" }),
      lamp: new THREE.MeshStandardMaterial({ color: "#fffae8", emissive: "#ffde9e", emissiveIntensity: 0.85, roughness: 0.3, name: "canfranc-subway-bulkhead-luminaire" }),
    };
    const surfaceAtlas = createCanfrancSurfaceAtlas();
    applyCanfrancSurfaceWeathering(materials.stone, surfaceAtlas, "foundation");
    applyCanfrancSurfaceWeathering(materials.brick, surfaceAtlas, "cutstone");
    applyCanfrancSurfaceWeathering(materials.balustrade, surfaceAtlas, "cutstone");

    const boxes: Record<string, CanfrancBox[]> = {
      tile: [], darkTile: [], stone: [], balustrade: [], brick: [], iron: [], brass: [], wood: [], water: [], lamp: [],
    };
    const add = (k: string, b: CanfrancBox) => boxes[k].push(b);
    const balusterGeo = createCanfrancStoneBaluster();
    const balusters: CanfrancBox[] = [];

    // -----------------------------------------------------------------------
    // 1. Monumental vestibule stair (hall floor -> main underpass)
    //
    // The stair itself, its marble balustrade and its tiled well are built in
    // CanfrancVestibuleStair from VESTIBULE_STAIR, so the treads, the walkable
    // ramp and the collision edges stay locked to one another. Only the tunnel
    // mouth under the landing belongs to this component.
    // -----------------------------------------------------------------------
    const vs = VESTIBULE_STAIR;
    // Marble threshold where the flight leaves the well into the passage.
    add("stone", [(vs.x0 + vs.x1) / 2, vs.yBottom - 0.09, (vs.landing.z0 + vs.landing.z1) / 2, vs.x1 - vs.x0, 0.18, vs.landing.z1 - vs.landing.z0]);
    add("brass", [(vs.x0 + vs.x1) / 2, vs.yBottom + 0.006, (vs.landing.z0 + vs.landing.z1) / 2, vs.x1 - vs.x0 - 0.1, 0.012, 0.06]);
    // A restrained ashlar portal makes the landing read as a deliberate
    // connection between the hall stair and the cross-underpass. Its jambs
    // sit outside the clear 2.8 m opening and its lintel meets the tunnel
    // soffit, avoiding the former floating-box appearance.
    const landingPortalZ = MAIN_UNDERPASS.zSouth;
    add("stone", [vs.x0 - 0.16, -2.45, landingPortalZ, 0.32, 3.25, 0.34]);
    add("stone", [vs.x1 + 0.16, -2.45, landingPortalZ, 0.32, 3.25, 0.34]);
    add("stone", [(vs.x0 + vs.x1) / 2, -1.0, landingPortalZ, vs.x1 - vs.x0 + 0.64, 0.32, 0.38]);

    // -----------------------------------------------------------------------
    // 2. Main pedestrian underpass, directly beneath the vestibule stair well
    // -----------------------------------------------------------------------
    const mu = MAIN_UNDERPASS;
    const muLen = mu.xMax - mu.xMin;
    const muMidX = (mu.xMin + mu.xMax) / 2;
    const zN = mu.zNorth;
    const zS = mu.zSouth;
    const zc = (zN + zS) / 2;
    const es = mu.eastStair;

    // Floor with a central drainage channel.
    add("stone", [muMidX, mu.floor - 0.1, zc, muLen, 0.2, 3.8]);
    add("iron", [muMidX, mu.floor - 0.03, zc, muLen, 0.06, 0.34]);
    for (let x = mu.xMin + 3; x <= mu.xMax - 3; x += 4.5) {
      add("iron", [x, mu.floor + 0.008, zc, 0.46, 0.026, 0.38]);
    }
    for (let x = mu.xMin + 5; x <= mu.xMax - 5; x += 7.2) {
      add("water", [x, mu.floor + 0.006, zc, 2.4, 0.012, 0.3]);
    }

    // Tiled side walls. The north wall is continuous; the south wall is
    // articulated around the compact vestibule landing and the eastern
    // platform stair, so the tunnel reads as one connected passage.
    add("tile", [muMidX, -2.55, zN, muLen, 2.9, 0.32]);
    add("darkTile", [muMidX, -3.8, zN, muLen, 0.8, 0.34]);
    const stairGap0 = vs.x0 - 0.48;
    const stairGap1 = vs.x1 + 0.48;
    add("tile", [(mu.xMin + stairGap0) / 2, -2.55, zS, stairGap0 - mu.xMin, 2.9, 0.32]);
    add("darkTile", [(mu.xMin + stairGap0) / 2, -3.8, zS, stairGap0 - mu.xMin, 0.8, 0.34]);
    add("tile", [(stairGap1 + es.x0) / 2, -2.55, zS, es.x0 - stairGap1, 2.9, 0.32]);
    add("darkTile", [(stairGap1 + es.x0) / 2, -3.8, zS, es.x0 - stairGap1, 0.8, 0.34]);
    add("tile", [(es.x1 + mu.xMax) / 2, -2.55, zS, mu.xMax - es.x1, 2.9, 0.32]);
    add("darkTile", [(mu.xMin + es.x0) / 2, -3.8, zS, es.x0 - mu.xMin, 0.8, 0.34]);
    add("darkTile", [(es.x1 + mu.xMax) / 2, -3.8, zS, mu.xMax - es.x1, 0.8, 0.34]);

    // Brick ceiling, open over the vestibule stair well and both surface
    // stair heads so the flights have real headroom.
    const ceilingSegments: [number, number][] = [
      [mu.xMin, vs.x0 - 0.2],
      [vs.x1 + 0.2, mu.xMax],
    ];
    for (const [x0, x1] of ceilingSegments) {
      if (x1 - x0 < 0.2) continue;
      add("brick", [(x0 + x1) / 2, -1.16, zc, x1 - x0, 0.34, 3.72]);
      for (let x = x0 + 1.5; x < x1 - 1; x += 3.2) {
        add("brick", [x, -1.32, zc, 0.3, 0.34, 3.84]);
      }
    }

    // Conduits, junction boxes, bulkhead lamps and enamelled direction signs.
    for (let x = mu.xMin + 2; x <= mu.xMax - 2; x += 5.5) {
      add("iron", [x, -1.34, zc, 0.18, 0.14, 0.24]);
      add("lamp", [x, -1.43, zc, 0.12, 0.08, 0.16]);
      add("iron", [x, -2.35, zN + 0.19, 0.16, 0.22, 0.08]);
    }
    add("iron", [muMidX, -2.3, zN + 0.2, muLen, 0.035, 0.035]);
    for (const x of [-8.5, -16.5, 6.5]) {
      add("darkTile", [x, -2.4, zS - 0.17, 1.6, 0.36, 0.04]);
      add("tile", [x, -2.4, zS - 0.19, 1.52, 0.28, 0.02]);
    }

    // -----------------------------------------------------------------------
    // 3. Western "Antigua Puerta" stair and portal
    // -----------------------------------------------------------------------
    const ws = mu.westStair;
    const wsRun = (ws.xBottom - ws.xTop) / 18;
    const wsRise = (ws.yTop - ws.yBottom) / 18;
    for (let i = 0; i < 18; i++) {
      const x = ws.xTop + wsRun * (i + 0.5);
      const y = ws.yBottom + wsRise * (i + 0.5);
      add("stone", [x, y - wsRise / 2, zc, wsRun + 0.01, wsRise, ws.width]);
      add("brass", [x, y + 0.004, zc, 0.035, 0.012, ws.width - 0.06]);
    }
    for (const z of [zc - ws.width / 2, zc + ws.width / 2]) {
      add("tile", [-25.0, -1.9, z, 5.4, 3.6, 0.28]);
      add("brass", [-25.0, -0.55, z, 5.2, 0.05, 0.05]);
    }
    const portalX = -27.8;
    for (const dz of [-1.9, 1.9]) {
      add("balustrade", [portalX, 1.7, zc + dz, 0.65, 3.4, 0.65]);
      add("balustrade", [portalX, 3.55, zc + dz, 0.78, 0.32, 0.78]);
    }
    add("balustrade", [portalX, 3.5, zc, 0.58, 0.55, 3.8]);
    add("stone", [portalX + 0.6, 3.2, zc, 1.2, 0.42, 3.0]);
    add("stone", [portalX - 0.8, 0.6, zc - 3.2, 1.8, 1.2, 0.45]);
    add("stone", [portalX - 0.8, 0.6, zc + 3.2, 1.8, 1.2, 0.45]);

    // -----------------------------------------------------------------------
    // 4. Eastern platform stair
    // -----------------------------------------------------------------------
    const esRun = (es.zTop - es.zBottom) / 18;
    const esRise = (es.yTop - es.yBottom) / 18;
    for (let i = 0; i < 18; i++) {
      const z = es.zBottom + esRun * (i + 0.5);
      const y = es.yBottom + esRise * (i + 0.5);
      add("stone", [(es.x0 + es.x1) / 2, y - esRise / 2, z, es.x1 - es.x0, esRise, esRun + 0.01]);
      add("brass", [(es.x0 + es.x1) / 2, y + 0.004, z - esRun / 2, es.x1 - es.x0 - 0.06, 0.012, 0.035]);
    }
    for (const x of [es.x0, es.x1]) {
      add("tile", [x, -1.9, (es.zBottom + es.zTop) / 2, 0.26, 3.5, es.zTop - es.zBottom]);
      add("brass", [x, -0.5, (es.zBottom + es.zTop) / 2, 0.05, 0.05, es.zTop - es.zBottom - 0.1]);
    }
    // Platform-level enclosure around the stair head (open to the platform at
    // its south end, sealed on the other three sides).
    add("balustrade", [(es.x0 + es.x1) / 2, 0.88, es.zBottom, es.x1 - es.x0, 1.15, 0.18]);
    add("balustrade", [es.x0, 0.88, (es.zBottom + es.zTop) / 2, 0.18, 1.15, es.zTop - es.zBottom]);
    add("balustrade", [es.x1, 0.88, (es.zBottom + es.zTop) / 2, 0.18, 1.15, es.zTop - es.zBottom]);

    // -----------------------------------------------------------------------
    // 5. Northern service underpass (baggage hall -> freight apron)
    // -----------------------------------------------------------------------
    const nu = NORTH_UNDERPASS;
    const nuMidZ = (nu.z0 + nu.z1) / 2;
    // Tunnel floor/walls/ceiling, opened over the east stair.
    add("stone", [(nu.xMin + 21.0) / 2, nu.floor - 0.1, nuMidZ, 21.0 - nu.xMin, 0.2, nu.z1 - nu.z0]);
    add("iron", [(nu.xMin + 21.0) / 2, nu.floor - 0.03, nuMidZ, 21.0 - nu.xMin, 0.06, 0.3]);
    for (const z of [nu.z0, nu.z1]) {
      add("tile", [(nu.xMin + 26.5) / 2, -2.55, z, 26.5 - nu.xMin, 2.9, 0.3]);
      add("darkTile", [(nu.xMin + 26.5) / 2, -3.8, z, 26.5 - nu.xMin, 0.8, 0.32]);
    }
    add("brick", [(nu.xMin + 21.0) / 2, -1.16, nuMidZ, 21.0 - nu.xMin, 0.34, nu.z1 - nu.z0]);
    for (let x = nu.xMin + 1.6; x < 20.6; x += 3.1) {
      add("brick", [x, -1.32, nuMidZ, 0.3, 0.34, nu.z1 - nu.z0 + 0.12]);
    }
    for (let x = nu.xMin + 2.2; x < 20.4; x += 5.2) {
      add("lamp", [x, -1.43, nuMidZ, 0.14, 0.1, 0.18]);
      add("iron", [x, -1.35, nuMidZ, 0.2, 0.12, 0.24]);
    }

    // West stair descending from the baggage hall.
    const nws = nu.westStair;
    const nwsRun = (nws.zTop - nws.zBottom) / 18;
    const nwsRise = (nws.yTop - nws.yBottom) / 18;
    for (let i = 0; i < 18; i++) {
      const z = nws.zTop - nwsRun * (i + 0.5);
      const y = nws.yTop - nwsRise * (i + 0.5);
      add("stone", [(nws.x0 + nws.x1) / 2, y - nwsRise / 2, z, nws.x1 - nws.x0, nwsRise, nwsRun + 0.01]);
      add("brass", [(nws.x0 + nws.x1) / 2, y + 0.004, z - nwsRun / 2, nws.x1 - nws.x0 - 0.06, 0.012, 0.035]);
    }
    add("stone", [(nws.x0 + nws.x1) / 2, nu.floor - 0.09, (nu.westLanding.z0 + nu.westLanding.z1) / 2, nws.x1 - nws.x0, 0.18, nu.westLanding.z1 - nu.westLanding.z0]);
    // Stairwell cheek and void rail.
    add("tile", [nws.x0, -2.1, (nws.zTop + nws.zBottom) / 2, 0.22, 4.2, nws.zTop - nws.zBottom]);
    add("balustrade", [nws.x0, 1.05, (nws.zTop + nws.zBottom) / 2, 0.2, 0.1, Math.abs(nws.zTop - nws.zBottom)]);
    for (let z = nws.zBottom + 0.2; z <= nws.zTop - 0.2; z += 0.34) {
      balusters.push([nws.x0, 0.13, z, 1, 1, 1]);
    }

    // East stair rising to the freight apron headhouse.
    const nes = nu.eastStair;
    const nesRun = (nes.xTop - nes.xBottom) / 18;
    const nesRise = (nes.yTop - nes.yBottom) / 18;
    for (let i = 0; i < 18; i++) {
      const x = nes.xBottom + nesRun * (i + 0.5);
      const y = nes.yBottom + nesRise * (i + 0.5);
      add("stone", [x, y - nesRise / 2, nuMidZ, nesRun + 0.01, nesRise, nu.z1 - nu.z0]);
      add("brass", [x, y + 0.004, nuMidZ, 0.035, 0.012, nu.z1 - nu.z0 - 0.06]);
    }
    for (const z of [nu.z0, nu.z1]) {
      add("tile", [(nes.xBottom + nes.xTop) / 2, -2.0, z, nes.xTop - nes.xBottom, 4.0, 0.28]);
    }
    // Headhouse at the apron.
    add("stone", [nes.xTop + 0.35, 1.15, nuMidZ, 0.7, 0.3, 4.4]);
    for (const z of [nu.z0 - 0.2, nu.z1 + 0.2]) {
      add("balustrade", [nes.xTop + 0.2, 0.6, z, 0.5, 1.2, 0.4]);
    }
    add("iron", [nes.xTop, 1.1, nuMidZ, 0.2, 0.1, nu.z1 - nu.z0]);

    // -----------------------------------------------------------------------
    // 6. Stone drainage culverts (engineering conduits, not passenger routes)
    // -----------------------------------------------------------------------
    for (const culvertZ of [-85, 0, 85]) {
      add("brick", [0, -6.55, culvertZ, 52, 2.0, 2.4]);
      add("stone", [0, -7.45, culvertZ, 52, 0.35, 2.2]);
      add("water", [0, -7.2, culvertZ, 52, 0.14, 1.6]);
    }
    // A fourth culvert passes beneath the main underpass; its inspection
    // chamber and grate are the only place a passenger route crosses it.
    // The fourth culvert crosses beneath the main underpass on its V10 centre
    // line; only the inspection chamber and grate break the passage floor.
    add("brick", [0, -5.5, zc, 54, 1.2, 2.0]);
    add("stone", [0, -6.05, zc, 54, 0.25, 1.8]);
    add("water", [0, -5.98, zc, 54, 0.1, 1.3]);
    add("stone", [-10, -4.86, zc, 1.3, 0.72, 1.1]);
    add("iron", [-10, -4.19, zc, 1.2, 0.04, 1.0]);

    return { materials, surfaceAtlas, boxes, balusterGeo, balusters };
  }, []);

  useEffect(() => () => {
    Object.values(scene.materials).forEach((m) => m.dispose());
    scene.surfaceAtlas.dispose();
    scene.balusterGeo.dispose();
  }, [scene]);

  const m = scene.materials;
  const b = scene.boxes;

  return (
    <group name="canfranc-underground-passages-aaa">
      <CanfrancBatchedBoxes name="underpass-metro-glazed-tiles" boxes={b.tile} material={m.tile} receiveShadow />
      <CanfrancBatchedBoxes name="underpass-dark-plinth-tiles" boxes={b.darkTile} material={m.darkTile} receiveShadow />
      <CanfrancBatchedBoxes name="underpass-granite-steps-pavement" boxes={b.stone} material={m.stone} receiveShadow />
      <CanfrancBatchedBoxes name="vestibule-marble-balustrades" boxes={b.balustrade} material={m.balustrade} castShadow receiveShadow />
      <CanfrancBatchedBoxes name="underpass-brick-vault-ribs" boxes={b.brick} material={m.brick} receiveShadow />
      <CanfrancBatchedBoxes name="underpass-iron-grates-conduits" boxes={b.iron} material={m.iron} castShadow receiveShadow />
      <CanfrancBatchedBoxes name="underpass-brass-nosings" boxes={b.brass} material={m.brass} />
      <CanfrancBatchedBoxes name="underpass-timber-packers" boxes={b.wood} material={m.wood} receiveShadow />
      <CanfrancBatchedBoxes name="underpass-standing-water-puddles" boxes={b.water} material={m.water} />
      <CanfrancBatchedBoxes name="underpass-bulkhead-luminaires" boxes={b.lamp} material={m.lamp} />
      <CanfrancBatchedShapes
        name="vestibule-stair-stone-balusters"
        geometry={scene.balusterGeo}
        transforms={scene.balusters}
        material={m.balustrade}
        castShadow
        receiveShadow
      />
    </group>
  );
}
