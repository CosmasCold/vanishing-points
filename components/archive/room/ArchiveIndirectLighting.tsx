"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ARCHIVE_PENDANT_COLOR } from "./ArchivePendantResponse";

/** Static one-bounce indirect illumination.
 *
 * The Archive's practical fixtures are narrow spots aimed at their task
 * surfaces. Between those cones the only illumination used to be the uniform
 * ambient/hemisphere fill and a probe that deliberately mutes all positional
 * lights, so walls and furniture outside each cone collapsed into fog. This
 * rig adds a small, fixed set of shadowless warm emitters that stand in for
 * the first bounce of each practical off the plaster, ceiling and floor: they
 * are placed in open air near (not inside) the fixture, use physical
 * inverse-square falloff with a bounded range so rooms keep their own
 * character, and never write shadows or update per frame.
 *
 * Intensities are relative to a 2700 K filament. They are deliberately low:
 * enough to separate a shadowed panel from the black around it, never enough
 * to flatten the architecture into even illumination.
 */
export function ArchiveBounceLight({
  position,
  intensity,
  distance,
  color = ARCHIVE_PENDANT_COLOR,
  name,
  output = 1,
}: {
  position: [number, number, number];
  intensity: number;
  distance: number;
  color?: string;
  name: string;
  /** Optional live multiplier (e.g. a switched desk lamp) in [0, 1]. */
  output?: number;
}) {
  const light = useRef<THREE.PointLight>(null);
  const authored = useRef(intensity);
  authored.current = intensity;
  useFrame(() => {
    const point = light.current;
    if (!point) return;
    const target = authored.current * output;
    const diff = target - point.intensity;
    // Follow switched fixture response without a React render per frame.
    if (Math.abs(diff) > 0.001) {
      point.intensity += diff * 0.18;
    } else if (point.intensity !== target) {
      point.intensity = target;
    }
  });
  return (
    <pointLight
      ref={light}
      name={name}
      position={position}
      intensity={intensity * output}
      distance={distance}
      decay={2}
      color={color}
      castShadow={false}
    />
  );
}

/** Carrel 7-B: pendant, both sconces, the switched bankers lamp and the two
 * framed-picture wash lights. Coordinates are world space. */
export function CarrelIndirectLighting({ deskLampOn = false }: { deskLampOn?: boolean }) {
  const [lampOn, setLampOn] = useState(deskLampOn);
  useEffect(() => {
    setLampOn(deskLampOn);
    const toggle = (event: Event) => {
      const value = (event as CustomEvent<{ on?: boolean }>).detail?.on;
      setLampOn(typeof value === "boolean" ? value : (on) => !on);
    };
    window.addEventListener("archive:toggle-lamp", toggle);
    return () => window.removeEventListener("archive:toggle-lamp", toggle);
  }, [deskLampOn]);
  return (
    <group name="archive-indirect-carrel">
      {/* Ceiling pendant is off: keep ceiling/desk bounce disabled so no point
          light sits over the center of the desk. */}
      <ArchiveBounceLight name="bounce-carrel-ceiling" position={[0, 2.55, 0.65]} intensity={0} distance={8.2} />
      {/* Sconces: light that has already struck the plaster either side of the
          fixture. Placed 25-40 cm off the wall so the wall, wainscot paneling,
          and NW bookshelf front are gently grazed. */}
      <ArchiveBounceLight name="bounce-carrel-sconce-north" position={[2.15, 1.38, -0.98]} intensity={1.65} distance={4.8} />
      <ArchiveBounceLight name="bounce-carrel-sconce-west" position={[-2.42, 1.48, -0.35]} intensity={1.85} distance={4.8} />
      {/* Picture lamp and map lamp spill onto the plaster and lower paneling around their frames. */}
      <ArchiveBounceLight name="bounce-carrel-painting" position={[2.55, 1.45, 0.4]} intensity={1.15} distance={4.2} />
      <ArchiveBounceLight name="bounce-carrel-map" position={[-2.65, 1.45, 2.2]} intensity={1.25} distance={4.4} />
      {/* Bankers lamp: only when the fixture is switched on. */}
      <ArchiveBounceLight
        name="bounce-carrel-desk-lamp"
        position={[-1.0, 1.18, -0.4]}
        intensity={0.8}
        distance={2.4}
        output={lampOn ? 1 : 0}
      />
    </group>
  );
}

/** Repository: its pendant lights a very large volume, so the fill comes from
 * a low ceiling bounce plus two distant wall bounces rather than one hotspot. */
export function RepositoryIndirectLighting() {
  return (
    <group name="archive-indirect-repository">
      <ArchiveBounceLight name="bounce-repository-ceiling" position={[0, 2.4, 10.0]} intensity={3.6} distance={9.5} />
      <ArchiveBounceLight name="bounce-repository-east-wall" position={[2.8, 1.8, 9.4]} intensity={1.05} distance={6.0} />
      <ArchiveBounceLight name="bounce-repository-west-wall" position={[-2.8, 1.8, 9.4]} intensity={1.05} distance={6.0} />
      <ArchiveBounceLight name="bounce-repository-far-wall" position={[0, 1.9, 12.6]} intensity={0.88} distance={6.0} />
      {/* Examination lamp on the repository desk, switched on by default. */}
      <ArchiveBounceLight name="bounce-repository-desk-lamp" position={[-1.4, 1.5, 9.4]} intensity={0.72} distance={2.6} />
    </group>
  );
}
