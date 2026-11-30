"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { VoronMaterials } from "./voronMaterials";
import { VoronBoxes, VoronInstances, type B, type InstanceTransform } from "./VoronBatched";
import { VORON_ARRAYS, VORON_GALLERY, rectX0, rectX1, rectZ0, rectZ1 } from "./voronLayout";
import { buildArrayEngineering, validateArrayEngineering, type ArrayEngineering,
  type LinePart, type Point } from "./voronArrayEngineering";

const UP = new THREE.Vector3(0, 1, 0);
function oriented(a: Point, b: Point, width: number): InstanceTransform {
  const vector = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const rotation = new THREE.Quaternion().setFromUnitVectors(UP, vector.clone().normalize());
  return { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    q: [rotation.x, rotation.y, rotation.z, rotation.w],
    s: [width, vector.length(), width] };
}
const lines = (parts: readonly LinePart[]) => parts.map(p => oriented(p.a, p.b, p.radius * 2));
const boxes = (parts: readonly { p: Point; size: Point }[]): B[] =>
  parts.map(p => [p.p[0], p.p[1], p.p[2], p.size[0], p.size[1], p.size[2]]);

type RenderData = {
  primary: InstanceTransform[]; secondary: InstanceTransform[]; arms: InstanceTransform[];
  conductors: InstanceTransform[]; reflectors: InstanceTransform[];
  feeds: InstanceTransform[]; bolts: InstanceTransform[];
  foundations: B[]; plates: B[]; gussets: B[]; platforms: B[]; insulators: B[];
};
function renderData(model: ArrayEngineering): RenderData {
  const groups: RenderData = { primary: [], secondary: [], arms: [],
    conductors: lines(model.conductors), reflectors: lines(model.reflectors),
    feeds: lines(model.feeds), bolts: lines(model.bolts),
    foundations: boxes(model.foundations), plates: boxes(model.plates),
    gussets: boxes(model.gussets), platforms: boxes(model.platforms),
    insulators: boxes(model.insulators) };
  for (const member of model.members) {
    const a = model.nodes.get(member.a)!, b = model.nodes.get(member.b)!;
    const target = member.role === "leg" || member.role === "ring" ? groups.primary :
      member.role === "arm" || member.role === "mount" ? groups.arms : groups.secondary;
    target.push(oriented(a.p, b.p, member.width));
  }
  return groups;
}

function galleryGeometry(): { steel: InstanceTransform[]; deck: B[]; rails: B[] } {
  const rect = VORON_GALLERY.rect, x0 = rectX0(rect), x1 = rectX1(rect);
  const z0 = rectZ0(rect), z1 = rectZ1(rect), y = VORON_GALLERY.y;
  const steel: InstanceTransform[] = [], deck: B[] = [], rails: B[] = [];
  deck.push([(x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, .26, z1 - z0]);
  for (let x = x0 + 1; x < x1; x += .7)
    deck.push([x, y + .15, (z0 + z1) / 2, .075, .04, z1 - z0 - .22]);
  for (let x = x0; x <= x1 + .01; x += 7.5) {
    const px = Math.min(x, x1);
    for (const z of [z0 + .35, z1 - .35]) {
      deck.push([px, y / 2, z, .34, y, .34]);
      deck.push([px, .35, z, 1.35, .7, 1.35]);
      if (px + 7.5 <= x1) steel.push(oriented([px, 2.3, z], [px + 7.5, y - .45, z], .14));
    }
    steel.push(oriented([px, y - .8, z0 + .35], [px, y - .8, z1 - .35], .17));
  }
  // Two end bays tie the gallery to the low-band towers rather than ending in air.
  for (const x of [x0, x1]) {
    steel.push(oriented([x, y, -164.3], [x, y, z0], .27));
    steel.push(oriented([x, y - 2.1, -164.4], [x, y, z0], .18));
  }
  for (const z of [z0 + .12, z1 - .12]) {
    rails.push([(x0 + x1) / 2, y + 1.14, z, x1 - x0, .065, .065]);
    rails.push([(x0 + x1) / 2, y + .6, z, x1 - x0, .052, .052]);
    for (let x = x0; x <= x1; x += 2.3)
      rails.push([x, y + .6, z, .065, 1.2, .065]);
  }
  // Existing 20 m stair: continuous stringers, solid treads, and handrails.
  const steps = 40, stairZ = (z0 + z1) / 2 + .6;
  for (let i = 0; i < steps; i++) {
    const x = -131 - i * .5, h = (i + 1) * y / steps;
    deck.push([x, h, stairZ, .56, .12, 4.4]);
    if (i % 4 === 0) deck.push([x, h / 2, stairZ - 1.8, .12, h, .12]);
  }
  for (const dz of [-1.7, 2.7]) {
    steel.push(oriented([-131, .1, stairZ + dz], [-151, y, stairZ + dz], .2));
    steel.push(oriented([-131, 1.1, stairZ + dz], [-151, y + 1.1, stairZ + dz], .065));
    for (let i = 0; i <= steps; i += 4)
      rails.push([-131 - i * .5, i * y / steps + .6, stairZ + dz, .065, 1.1, .065]);
  }
  return { steel, deck, rails };
}

export default function VoronEngineeredArray({ materials: m }: { materials: VoronMaterials }) {
  const models = useMemo(() => VORON_ARRAYS.map(buildArrayEngineering), []);
  const built = useMemo(() => models.map(renderData), [models]);
  const gallery = useMemo(galleryGeometry, []);
  const geometry = useMemo(() => ({ box: new THREE.BoxGeometry(1, 1, 1),
    rod: new THREE.CylinderGeometry(1, 1, 1, 6, 1) }), []);
  useEffect(() => () => Object.values(geometry).forEach(g => g.dispose()), [geometry]);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    for (const model of models) {
      const issues = validateArrayEngineering(model);
      if (issues.length) console.warn(`Voron-2 ${model.specId} engineering checks:`, issues);
    }
  }, [models]);

  return <group name="voron-engineered-receiving-arrays">
    {VORON_ARRAYS.map((spec, i) => {
      const b = built[i];
      return <group key={spec.id} name={`voron-${spec.id}`}>
        <VoronBoxes name={`${spec.id}-individual-footings`} boxes={b.foundations} material={m.concrete} receiveShadow />
        <VoronBoxes name={`${spec.id}-anchor-plates`} boxes={b.plates} material={m.metalPlate} receiveShadow />
        {/* Fabricated lattice sections: pressed plate reads as rolled/plated box
            steel under the floodlights. */}
        <VoronInstances name={`${spec.id}-primary-legs-and-rings`} geometry={geometry.box}
          transforms={b.primary} material={m.metalPlate} castShadow receiveShadow />
        {/* Welded trusses, braces and arms weather first: oxidised metal. */}
        <VoronInstances name={`${spec.id}-triangulated-trusses-and-braces`} geometry={geometry.box}
          transforms={b.secondary} material={m.rustyMetal} receiveShadow />
        <VoronInstances name={`${spec.id}-engineered-antenna-arms`} geometry={geometry.rod}
          transforms={b.arms} material={m.rustyMetal} receiveShadow />
        <VoronBoxes name={`${spec.id}-gusset-plates`} boxes={b.gussets} material={m.rustyMetal} />
        <VoronBoxes name={`${spec.id}-porcelain-isolators`} boxes={b.insulators} material={m.paintWhite} />
        <VoronInstances name={`${spec.id}-cage-dipole-rings-and-conductors`} geometry={geometry.rod}
          transforms={b.conductors} material={m.galvanized} />
        <VoronInstances name={`${spec.id}-independent-reflector-wire-plane`} geometry={geometry.rod}
          transforms={b.reflectors} material={m.galvanized} />
        <VoronInstances name={`${spec.id}-center-feeds-and-cable-runs`} geometry={geometry.rod}
          transforms={b.feeds} material={m.copper} />
        <VoronInstances name={`${spec.id}-anchors-bolts-and-ladders`} geometry={geometry.rod}
          transforms={b.bolts} material={m.steelDark} />
        <VoronBoxes name={`${spec.id}-supported-platforms-and-feed-trough`} boxes={b.platforms}
          material={m.metalPlate} receiveShadow />
      </group>;
    })}
    <VoronInstances name="voron-west-inspection-gallery-supports" geometry={geometry.box}
      transforms={gallery.steel} material={m.rustyMetal} />
    <VoronBoxes name="voron-west-inspection-gallery-deck" boxes={gallery.deck}
      material={m.metalPlate} receiveShadow />
    <VoronBoxes name="voron-west-inspection-gallery-rails" boxes={gallery.rails}
      material={m.steelDark} />
    {/* Inspection covers mark the buried high-band feeder route. */}
    <VoronBoxes name="high-band-buried-feeder-access-covers"
      boxes={[25, 48, 72, 96, 116].map(x => [x, 0.055, -129, 0.82, 0.11, 0.82] as B)}
      material={m.rustyMetal} receiveShadow />
  </group>;
}
