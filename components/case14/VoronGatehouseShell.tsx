"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { VoronMaterials } from "./voronMaterials";

const WIDTH = 12;
const DEPTH = 10;
const HEIGHT = 4.28;
const WALL = 0.42;
const X = 14;
const Z = 219;

type Opening = { center: number; width: number; bottom: number; top: number };

function facadeGeometry(span: number, height: number, depth: number, openings: Opening[]) {
  const shape = new THREE.Shape();
  shape.moveTo(-span / 2, 0);
  shape.lineTo(span / 2, 0);
  shape.lineTo(span / 2, height);
  shape.lineTo(-span / 2, height);
  shape.closePath();
  for (const opening of openings) {
    const hole = new THREE.Path();
    const left = opening.center - opening.width / 2;
    const right = opening.center + opening.width / 2;
    hole.moveTo(left, opening.bottom);
    hole.lineTo(right, opening.bottom);
    hole.lineTo(right, opening.top);
    hole.lineTo(left, opening.top);
    hole.closePath();
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1, steps: 1 });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function slabGeometry(width: number, depth: number, thickness: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -depth / 2);
  shape.lineTo(width / 2, -depth / 2);
  shape.lineTo(width / 2, depth / 2);
  shape.lineTo(-width / 2, depth / 2);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

function windowPane(width: number, height: number) {
  const geometry = new THREE.BufferGeometry();
  const hw = width / 2;
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
    -hw, 0, 0, hw, 0, 0, hw, height, 0,
    -hw, 0, 0, hw, height, 0, -hw, height, 0,
  ]), 3));
  geometry.computeVertexNormals();
  return geometry;
}

export default function VoronGatehouseShell({ materials: m }: { materials: VoronMaterials }) {
  const south = useMemo(() => facadeGeometry(WIDTH, HEIGHT, WALL, [
    { center: -0.4, width: 1.9, bottom: 0, top: 2.65 },
    { center: 3.25, width: 2.0, bottom: 1.15, top: 2.55 },
  ]), []);
  const north = useMemo(() => facadeGeometry(WIDTH, HEIGHT, WALL, []), []);
  const west = useMemo(() => facadeGeometry(DEPTH, HEIGHT, WALL, [
    { center: 0, width: 1.7, bottom: 0, top: 2.65 },
    { center: -2.7, width: 1.8, bottom: 1.15, top: 2.55 },
  ]), []);
  const east = useMemo(() => facadeGeometry(DEPTH, HEIGHT, WALL, []), []);
  const roof = useMemo(() => slabGeometry(WIDTH + 0.35, DEPTH + 0.35, 0.22), []);
  const floor = useMemo(() => slabGeometry(WIDTH - 0.8, DEPTH - 0.8, 0.16), []);
  const windowGeo = useMemo(() => windowPane(1.8, 1.4), []);

  useEffect(() => () => {
    south.dispose(); north.dispose(); west.dispose(); east.dispose();
    roof.dispose(); floor.dispose(); windowGeo.dispose();
  }, [south, north, west, east, roof, floor, windowGeo]);

  return (
    <group name="voron-gatehouse-refined-shell">
      <mesh geometry={south} position={[X, 0.15, Z + DEPTH / 2 - WALL / 2]} material={m.brick} castShadow receiveShadow />
      <mesh geometry={north} position={[X, 0.15, Z - DEPTH / 2 + WALL / 2]} rotation={[0, Math.PI, 0]} material={m.brick} castShadow receiveShadow />
      <mesh geometry={west} position={[X - WIDTH / 2 + WALL / 2, 0.15, Z]} rotation={[0, Math.PI / 2, 0]} material={m.brick} castShadow receiveShadow />
      <mesh geometry={east} position={[X + WIDTH / 2 - WALL / 2, 0.15, Z]} rotation={[0, -Math.PI / 2, 0]} material={m.brick} castShadow receiveShadow />
      <mesh geometry={floor} position={[X, 0.15, Z]} material={m.tile} receiveShadow />
      <mesh geometry={roof} position={[X, HEIGHT + 0.08, Z]} material={m.roof} castShadow receiveShadow />
      <mesh geometry={windowGeo} position={[17.25, 1.3, Z + DEPTH / 2 - WALL - 0.01]} material={m.glass} />
      <mesh geometry={windowGeo} position={[X - WIDTH / 2 - 0.01, 1.3, 216.3]} rotation={[0, Math.PI / 2, 0]} material={m.glass} />
    </group>
  );
}
