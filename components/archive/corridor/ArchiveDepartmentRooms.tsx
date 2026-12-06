"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import {
  ARCHIVE_DEPARTMENT_ROOMS,
  type ArchiveDepartmentRoom,
  type ArchiveDepartmentWing,
} from "@/lib/archive/archiveDepartmentLayout";
import {
  createPlasteredWallMaterial,
  getCorridorWainscotMaterial,
} from "./ArchiveCorridorMaterials";
import { batchStaticArchiveMeshes } from "../room/ArchiveMaterialBatch";
import { getCachedGltfBounds } from "../room/ArchiveRoomShared";
import { ArchiveDoubleHungWindow } from "../room/ArchiveWindowAssembly";
import { getSharedTexture } from "@/lib/sharedTextureCache";

interface PropSpec {
  path: string;
  position: [number, number, number];
  height: number;
  rotationY?: number;
}

function ArchiveModelProp({
  path,
  position,
  height,
  rotationY = 0,
}: PropSpec) {
  const { scene } = useGLTF(path);
  const model = useMemo(() => {
    const { sizeY, centerX, minY, centerZ } = getCachedGltfBounds(scene);
    const clone = scene.clone(true);
    const scale = height / Math.max(sizeY, 0.001);
    clone.scale.setScalar(scale);
    clone.position.set(-centerX * scale, -minY * scale, -centerZ * scale);
    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });
    return clone;
  }, [height, scene]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <primitive object={model} />
    </group>
  );
}

function createCityTexture(): THREE.Texture {
  if (typeof document === "undefined") return new THREE.Texture();
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the Archive department window backdrop.");

  const sky = context.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, "#111b29");
  sky.addColorStop(0.55, "#243343");
  sky.addColorStop(1, "#101820");
  context.fillStyle = sky;
  context.fillRect(0, 0, 768, 512);
  context.fillStyle = "#131a22";
  context.beginPath();
  context.moveTo(0, 345);
  context.lineTo(72, 315);
  context.lineTo(168, 331);
  context.lineTo(215, 280);
  context.lineTo(279, 322);
  context.lineTo(354, 302);
  context.lineTo(420, 337);
  context.lineTo(505, 292);
  context.lineTo(596, 318);
  context.lineTo(679, 274);
  context.lineTo(768, 322);
  context.lineTo(768, 512);
  context.lineTo(0, 512);
  context.closePath();
  context.fill();

  let seed = 81421;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let i = 0; i < 54; i += 1) {
    const x = Math.floor(random() * 760);
    const y = 344 + Math.floor(random() * 146);
    context.fillStyle = i % 4 === 0 ? "rgba(151,190,214,0.42)" : "rgba(223,174,103,0.42)";
    context.fillRect(x, y, 2 + random() * 2, 3 + random() * 4);
  }
  context.strokeStyle = "rgba(190,214,226,0.13)";
  context.lineWidth = 2;
  for (let x = 14; x < 768; x += 38) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x - 28, 330);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function createComputerScreens(): THREE.Texture[] {
  if (typeof document === "undefined") return [];
  const titles = ["COLLECTIONS INDEX", "RESEARCH SERVICES", "NETWORK STATUS"];
  return titles.map((title, page) => {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 432;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to create the secure facility display.");

    context.fillStyle = "#07131c";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#102833";
    context.fillRect(0, 0, canvas.width, 48);
    context.fillStyle = "#a9d8d1";
    context.font = "600 16px Arial, sans-serif";
    context.fillText("ARCHIVE / INFORMATION SYSTEM", 28, 30);
    context.fillStyle = "#d7e8e7";
    context.font = "600 24px Arial, sans-serif";
    context.fillText(title, 30, 94);
    context.fillStyle = "#6e9596";
    context.font = "13px Arial, sans-serif";
    context.fillText(page === 2 ? "SERVICE CHANNELS · CURRENT" : "INTERNAL CATALOGUE · CURRENT", 30, 120);

    context.strokeStyle = "rgba(126,185,183,0.22)";
    context.lineWidth = 1;
    for (let row = 0; row < 5; row += 1) {
      const y = 157 + row * 42;
      context.beginPath();
      context.moveTo(30, y + 13);
      context.lineTo(738, y + 13);
      context.stroke();
      context.fillStyle = row === 0 ? "#91c9c4" : "#b8c8c8";
      context.font = "14px Arial, sans-serif";
      context.fillText(
        page === 2
          ? ["Index service", "Imaging node", "Local cache", "Directory mirror", "Archive link"][row]
          : ["Accession register", "Survey plates", "Reference index", "Conservation log", "Reading room file"][row],
        34,
        y,
      );
      context.fillStyle = row < 4 ? "#8bd4b2" : "#d8b872";
      context.fillRect(660, y - 9, 8, 8);
      context.fillStyle = "#719291";
      context.fillText(row < 4 ? "ONLINE" : "STANDBY", 680, y);
    }

    const graphX = 36;
    const graphY = 390;
    context.strokeStyle = "#6cbdba";
    context.lineWidth = 2;
    context.beginPath();
    for (let i = 0; i < 42; i += 1) {
      const x = graphX + i * 7.3;
      const y = graphY - (18 + Math.sin(i * 0.52 + page) * 9 + Math.cos(i * 0.18) * 5);
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
    context.fillStyle = "#6d9698";
    context.font = "11px Arial, sans-serif";
    context.fillText("ACTIVITY / LAST 60 MIN", 34, 418);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return texture;
  });
}

function createCartographyTexture(): THREE.Texture {
  if (typeof document === "undefined") return new THREE.Texture();
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the cartography department wall map.");

  context.fillStyle = "#d9c99f";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "rgba(91,72,48,0.22)";
  context.lineWidth = 1;
  for (let x = 28; x < canvas.width; x += 42) {
    context.beginPath();
    context.moveTo(x, 24);
    context.lineTo(x, canvas.height - 24);
    context.stroke();
  }
  for (let y = 26; y < canvas.height; y += 42) {
    context.beginPath();
    context.moveTo(24, y);
    context.lineTo(canvas.width - 24, y);
    context.stroke();
  }
  for (let contour = 0; contour < 8; contour += 1) {
    context.beginPath();
    for (let step = 0; step <= 36; step += 1) {
      const x = 60 + step * 18;
      const y = 66 + contour * 47 + Math.sin(step * 0.32 + contour) * 18 + Math.cos(step * 0.12) * 9;
      if (step === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.strokeStyle = contour % 3 === 0 ? "rgba(101,121,99,0.62)" : "rgba(119,96,63,0.45)";
    context.lineWidth = contour % 3 === 0 ? 2 : 1;
    context.stroke();
  }
  context.strokeStyle = "rgba(71,106,119,0.76)";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(92, 394);
  context.bezierCurveTo(194, 350, 236, 428, 334, 356);
  context.bezierCurveTo(438, 281, 501, 365, 670, 262);
  context.stroke();
  context.fillStyle = "#493c2b";
  context.font = "600 19px Georgia, serif";
  context.fillText("FIELD SURVEY · NORTH QUADRANT", 38, 42);
  context.font = "13px Georgia, serif";
  context.fillText("PLATE 08-B   /   REV. 1912", 40, 482);
  context.beginPath();
  context.arc(690, 86, 33, 0, Math.PI * 2);
  context.strokeStyle = "#6d5639";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = "#55432d";
  context.font = "bold 18px Georgia, serif";
  context.fillText("N", 684, 56);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

interface DepartmentSharedAssets {
  wall: THREE.Material;
  wood: THREE.Material;
  floor: THREE.Material;
  floorTexture: THREE.Texture;
  ceiling: THREE.Material;
  glass: THREE.Material;
  brass: THREE.Material;
  fixture: THREE.Material;
  cityTexture: THREE.Texture;
  cartographyTexture: THREE.Texture;
  screenTextures: THREE.Texture[];
  windowBackdrop: THREE.Material;
  wallMap: THREE.Material;
  monitorBezel: THREE.Material;
  monitorStem: THREE.Material;
  monitorBase: THREE.Material;
  monitorLed: THREE.Material;
  monitorScreens: THREE.Material[];
  rackShell: THREE.Material;
  rackFace: THREE.Material;
  rackLed: THREE.Material;
  chairSeat: THREE.Material;
  chairBack: THREE.Material;
  chairPost: THREE.Material;
  chairBase: THREE.Material;
  chairArm: THREE.Material;
  enclosureFrame: THREE.Material;
  enclosureGlass: THREE.Material;
  enclosureDoorTrim: THREE.Material;
  enclosureHandle: THREE.Material;
  enclosureReaderBody: THREE.Material;
  enclosureReaderScreen: THREE.Material;
  enclosureDeskTop: THREE.Material;
  enclosureDeskLeg: THREE.Material;
  enclosureKeyboard: THREE.Material;
  enclosureKeycaps: THREE.Material;
  enclosureMouse: THREE.Material;
  enclosureTower: THREE.Material;
  enclosureLight: THREE.Material;
  ownedMaterials: THREE.Material[];
  ownedTextures: THREE.Texture[];
}

let sharedDepartmentAssets: DepartmentSharedAssets | null = null;
let sharedDepartmentRefCount = 0;

function getOrCreateDepartmentAssets(): DepartmentSharedAssets {
  if (sharedDepartmentAssets) return sharedDepartmentAssets;

  const plaster = createPlasteredWallMaterial({
    name: "archive-floor-3-department-plaster",
    targetHex: "#b1a58d",
    keySuffix: "floor-3-department",
    tileSize: 1.6,
    roughness: 0.9,
    normalScale: 0.38,
  });
  const floorTexture = getSharedTexture("/textures/archive/floor/old_wooden_floor_02_diff_1k.jpg", {
    colorSpace: THREE.SRGBColorSpace,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
  }).clone();
  floorTexture.repeat.set(3.5, 4.5);
  floorTexture.needsUpdate = true;
  const floor = new THREE.MeshStandardMaterial({
    name: "archive-floor-3-department-flooring",
    map: floorTexture,
    color: "#a18a70",
    roughness: 0.82,
    metalness: 0,
  });
  const ceiling = new THREE.MeshStandardMaterial({ color: "#484138", roughness: 0.96, metalness: 0 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#91a5a4",
    roughness: 0.16,
    metalness: 0.06,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const brass = new THREE.MeshStandardMaterial({ color: "#8f7547", roughness: 0.38, metalness: 0.72 });
  const fixture = new THREE.MeshBasicMaterial({ color: "#edc98e", toneMapped: false });

  const cityTexture = createCityTexture();
  const cartographyTexture = createCartographyTexture();
  const screenTextures = createComputerScreens();

  const windowBackdrop = new THREE.MeshBasicMaterial({ map: cityTexture, side: THREE.DoubleSide, toneMapped: false });
  const wallMap = new THREE.MeshBasicMaterial({ map: cartographyTexture, toneMapped: false });
  const monitorBezel = new THREE.MeshStandardMaterial({ color: "#202b30", roughness: 0.38, metalness: 0.52 });
  const monitorStem = new THREE.MeshStandardMaterial({ color: "#37434a", roughness: 0.42, metalness: 0.58 });
  const monitorBase = new THREE.MeshStandardMaterial({ color: "#3a454b", roughness: 0.48, metalness: 0.52 });
  const monitorLed = new THREE.MeshBasicMaterial({ color: "#82e6d5", toneMapped: false });
  const monitorScreens = screenTextures.map(
    (tex) => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  const rackShell = new THREE.MeshStandardMaterial({ color: "#222a2e", roughness: 0.42, metalness: 0.64 });
  const rackFace = new THREE.MeshStandardMaterial({ color: "#12191d", roughness: 0.58, metalness: 0.48 });
  const rackLed = new THREE.MeshBasicMaterial({ color: "#7bd8ba", toneMapped: false });
  const chairSeat = new THREE.MeshStandardMaterial({ color: "#252e32", roughness: 0.72 });
  const chairBack = new THREE.MeshStandardMaterial({ color: "#303a3e", roughness: 0.68 });
  const chairPost = new THREE.MeshStandardMaterial({ color: "#505b60", roughness: 0.4, metalness: 0.72 });
  const chairBase = new THREE.MeshStandardMaterial({ color: "#414b50", roughness: 0.38, metalness: 0.72 });
  const chairArm = new THREE.MeshStandardMaterial({ color: "#313b40", roughness: 0.48, metalness: 0.55 });
  const enclosureFrame = new THREE.MeshStandardMaterial({ color: "#27353b", roughness: 0.32, metalness: 0.72 });
  const enclosureGlass = new THREE.MeshPhysicalMaterial({
    color: "#c5e0dc",
    roughness: 0.13,
    metalness: 0.12,
    clearcoat: 0.8,
    clearcoatRoughness: 0.11,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const enclosureDoorTrim = new THREE.MeshStandardMaterial({ color: "#78878a", roughness: 0.27, metalness: 0.78 });
  const enclosureHandle = new THREE.MeshStandardMaterial({ color: "#8c9a9c", roughness: 0.26, metalness: 0.82 });
  const enclosureReaderBody = new THREE.MeshStandardMaterial({ color: "#27353b", roughness: 0.36, metalness: 0.72 });
  const enclosureReaderScreen = new THREE.MeshBasicMaterial({ color: "#8ce2d2", toneMapped: false });
  const enclosureDeskTop = new THREE.MeshStandardMaterial({ color: "#3c4447", roughness: 0.44, metalness: 0.42 });
  const enclosureDeskLeg = new THREE.MeshStandardMaterial({ color: "#303a3e", roughness: 0.43, metalness: 0.55 });
  const enclosureKeyboard = new THREE.MeshStandardMaterial({ color: "#202b30", roughness: 0.54, metalness: 0.38 });
  const enclosureKeycaps = new THREE.MeshStandardMaterial({ color: "#b4c6c1", roughness: 0.38, metalness: 0.12 });
  const enclosureMouse = new THREE.MeshStandardMaterial({ color: "#303a3e", roughness: 0.48, metalness: 0.3 });
  const enclosureTower = new THREE.MeshStandardMaterial({ color: "#262f33", roughness: 0.5, metalness: 0.42 });
  const enclosureLight = new THREE.MeshBasicMaterial({ color: "#9ad7cf", toneMapped: false });

  const ownedMaterials: THREE.Material[] = [
    plaster,
    floor,
    ceiling,
    glass,
    brass,
    fixture,
    windowBackdrop,
    wallMap,
    monitorBezel,
    monitorStem,
    monitorBase,
    monitorLed,
    ...monitorScreens,
    rackShell,
    rackFace,
    rackLed,
    chairSeat,
    chairBack,
    chairPost,
    chairBase,
    chairArm,
    enclosureFrame,
    enclosureGlass,
    enclosureDoorTrim,
    enclosureHandle,
    enclosureReaderBody,
    enclosureReaderScreen,
    enclosureDeskTop,
    enclosureDeskLeg,
    enclosureKeyboard,
    enclosureKeycaps,
    enclosureMouse,
    enclosureTower,
    enclosureLight,
  ];
  const ownedTextures: THREE.Texture[] = [floorTexture, cityTexture, cartographyTexture, ...screenTextures];

  sharedDepartmentAssets = {
    wall: plaster,
    wood: getCorridorWainscotMaterial(),
    floor,
    floorTexture,
    ceiling,
    glass,
    brass,
    fixture,
    cityTexture,
    cartographyTexture,
    screenTextures,
    windowBackdrop,
    wallMap,
    monitorBezel,
    monitorStem,
    monitorBase,
    monitorLed,
    monitorScreens,
    rackShell,
    rackFace,
    rackLed,
    chairSeat,
    chairBack,
    chairPost,
    chairBase,
    chairArm,
    enclosureFrame,
    enclosureGlass,
    enclosureDoorTrim,
    enclosureHandle,
    enclosureReaderBody,
    enclosureReaderScreen,
    enclosureDeskTop,
    enclosureDeskLeg,
    enclosureKeyboard,
    enclosureKeycaps,
    enclosureMouse,
    enclosureTower,
    enclosureLight,
    ownedMaterials,
    ownedTextures,
  };
  return sharedDepartmentAssets;
}

function retainDepartmentAssets(): () => void {
  sharedDepartmentRefCount += 1;
  return () => {
    sharedDepartmentRefCount = Math.max(0, sharedDepartmentRefCount - 1);
    if (sharedDepartmentRefCount === 0 && sharedDepartmentAssets) {
      sharedDepartmentAssets.ownedMaterials.forEach((m) => m.dispose());
      sharedDepartmentAssets.ownedTextures.forEach((t) => t.dispose());
      sharedDepartmentAssets = null;
    }
  };
}

function ArchiveWallMap({
  position,
  rotationY,
  mapMaterial,
  frameMaterial,
}: {
  position: [number, number, number];
  rotationY: number;
  mapMaterial: THREE.Material;
  frameMaterial: THREE.Material;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh castShadow receiveShadow material={frameMaterial}>
        <boxGeometry args={[1.65, 1.2, 0.085]} />
      </mesh>
      <mesh position={[0, 0, 0.047]} material={mapMaterial}>
        <planeGeometry args={[1.48, 1.03]} />
      </mesh>
      <mesh position={[0, -0.55, 0.055]} material={frameMaterial}>
        <boxGeometry args={[1.65, 0.1, 0.1]} />
      </mesh>
    </group>
  );
}

function departmentProps(room: ArchiveDepartmentRoom): PropSpec[] {
  const middleZ = (room.minZ + room.maxZ) / 2;
  const direction = room.side === "north" ? 1 : -1;
  const at = (x: number, depth: number, y = 0): [number, number, number] => [
    room.centerX + x,
    y,
    middleZ + depth * direction,
  ];
  const shelf = (x: number, depth = 1.8): PropSpec => ({
    path: "/objects/archive/victorian_bookshelf.glb",
    position: at(x, depth),
    height: 2.45,
    rotationY: room.side === "north" ? 0 : Math.PI,
  });
  const desk = (x = 0, depth = 0.45): PropSpec => ({
    path: "/objects/archive/victorian_style_tabledesk.glb",
    position: at(x, depth),
    height: 1.18,
  });
  const chair = (x = 0, depth = -0.55): PropSpec => ({
    path: "/objects/archive/victorian_chair.glb",
    position: at(x, depth),
    height: 1.12,
    rotationY: room.side === "north" ? Math.PI : 0,
  });

  switch (room.kind) {
    case "carrels":
      return [
        shelf(-1.92),
        desk(-0.88, 0.25), desk(0.88, 0.25),
        chair(-0.88, -0.7), chair(0.88, -0.7),
      ];
    case "cartography":
      return [
        shelf(-2.0),
        { path: "/objects/repository/antique_wooden_table.glb", position: at(0.15, 0.35), height: 0.95 },
        { path: "/objects/archive/old_map_3d_model.glb", position: at(0.15, 0.35, 0.98), height: 0.26 },
        chair(-0.25, -0.75),
      ];
    case "conservation":
      return [
        shelf(-1.98),
        desk(0.18, 0.15),
        { path: "/objects/repository/game_ready_pbr_microscope.glb", position: at(-0.58, 0.28, 1.18), height: 0.52 },
        { path: "/objects/repository/electronic_scale.glb", position: at(0.7, 0.35, 1.18), height: 0.32 },
        { path: "/objects/repository/camera.glb", position: at(0.65, 1.45, 0.82), height: 0.36 },
        chair(0.1, -0.75),
      ];
    case "reading":
      return [
        shelf(-2.02),
        { path: "/objects/repository/library_table.glb", position: at(-0.85, -0.1), height: 0.92 },
        { path: "/objects/repository/library_table.glb", position: at(0.95, 1.7), height: 0.92 },
        chair(-1.15, -1.0), chair(0.25, -1.0), chair(1.2, 1.0),
      ];
    case "office":
      return [
        shelf(-1.98, 1.5),
        desk(-0.15, 1.0),
        chair(-0.15, 0.05),
        { path: "/objects/archive/antique_mantel_clock.glb", position: at(1.75, 2.15, 1.65), height: 0.55 },
      ];
    case "secure-computing":
      return [];
    case "photographic":
      return [
        shelf(-1.95),
        desk(0.2, 0.55),
        { path: "/objects/repository/camera.glb", position: at(0.25, 0.62, 1.18), height: 0.52 },
        { path: "/objects/archive/victorian_cabinet.glb", position: at(1.82, 1.7), height: 2.15 },
      ];
    case "communications":
      return [
        shelf(-1.95, 1.8),
        desk(-0.05, 0.6),
        { path: "/objects/repository/vintage_radio.glb", position: at(-0.18, 0.7, 1.2), height: 0.42 },
        { path: "/objects/repository/reel-to-reel_tape_recorder.glb", position: at(0.8, 0.72, 1.18), height: 0.42 },
        chair(-0.05, -0.35),
      ];
    case "staff-common":
      return [
        shelf(-1.95, 1.6),
        { path: "/objects/repository/antique_wooden_table.glb", position: at(0.15, 0.3), height: 0.9 },
        chair(-1.1, -0.6), chair(1.2, 1.1),
        { path: "/objects/repository/vintage_radio.glb", position: at(1.82, 1.7, 0.95), height: 0.38 },
      ];
    case "reference":
      return [
        shelf(-1.9, 1.3), shelf(1.9, 1.3),
        { path: "/objects/repository/library_table.glb", position: at(0, 0.15), height: 0.92 },
        chair(0, -0.9),
      ];
    case "equipment":
      return [
        shelf(-1.95, 1.7),
        { path: "/objects/repository/wooden_box.glb", position: at(0.85, 1.75), height: 0.78 },
        { path: "/objects/repository/wooden_box.glb", position: at(0.95, 2.55), height: 0.65 },
        { path: "/objects/repository/camera.glb", position: at(-0.2, 0.45, 0.92), height: 0.4 },
      ];
  }
}

function RoomWindow({
  room,
  backdropMaterial,
}: {
  room: ArchiveDepartmentRoom;
  backdropMaterial: THREE.Material;
}) {
  const width = Math.min(3.0, room.maxX - room.minX - 1.1);
  const height = 2.01;
  const bottom = 0.64;
  const centerX = room.centerX;
  const backZ = room.side === "north" ? room.maxZ : room.minZ;
  const outside = room.side === "north" ? 1 : -1;
  return (
    <group>
      <mesh
        position={[centerX, bottom + height / 2, backZ + outside * 0.18]}
        rotation={[0, room.side === "north" ? Math.PI : 0, 0]}
        material={backdropMaterial}
      >
        <planeGeometry args={[width - 0.18, height - 0.14]} />
      </mesh>
      <ArchiveDoubleHungWindow
        position={[centerX, bottom, backZ - outside * 0.08]}
        rotationY={room.side === "north" ? 0 : Math.PI}
        width={width}
        height={height}
      />
    </group>
  );
}

function ModernMonitor({
  position,
  screenMaterial,
  assets,
}: {
  position: [number, number, number];
  screenMaterial?: THREE.Material;
  assets: DepartmentSharedAssets;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 1.38, 0]} material={assets.monitorBezel} castShadow receiveShadow>
        <boxGeometry args={[0.79, 0.52, 0.055]} />
      </mesh>
      {screenMaterial && (
        <mesh position={[0, 1.38, 0.031]} material={screenMaterial}>
          <planeGeometry args={[0.72, 0.43]} />
        </mesh>
      )}
      <mesh position={[0, 1.08, -0.005]} material={assets.monitorStem}>
        <boxGeometry args={[0.08, 0.21, 0.075]} />
      </mesh>
      <mesh position={[0, 0.965, -0.005]} material={assets.monitorBase}>
        <boxGeometry args={[0.35, 0.028, 0.22]} />
      </mesh>
      <mesh position={[0, 1.05, 0.03]} material={assets.monitorLed}>
        <boxGeometry args={[0.025, 0.025, 0.012]} />
      </mesh>
    </group>
  );
}

function ServerRack({
  position,
  assets,
}: {
  position: [number, number, number];
  assets: DepartmentSharedAssets;
}) {
  const { rackShell: shell, rackFace: face, rackLed: led } = assets;
  return (
    <group position={position}>
      <mesh position={[0, 1.08, 0]} castShadow receiveShadow material={shell}>
        <boxGeometry args={[0.74, 2.16, 0.78]} />
      </mesh>
      <mesh position={[0, 1.08, 0.402]} material={face}>
        <boxGeometry args={[0.64, 2.02, 0.025]} />
      </mesh>
      {Array.from({ length: 7 }, (_, index) => {
        const y = 0.28 + index * 0.25;
        return (
          <group key={index}>
            <mesh position={[0, y, 0.42]} material={shell}>
              <boxGeometry args={[0.57, 0.16, 0.025]} />
            </mesh>
            <mesh position={[-0.22, y, 0.44]} material={led}>
              <boxGeometry args={[0.025, 0.025, 0.01]} />
            </mesh>
            <mesh position={[-0.15, y, 0.44]} material={led}>
              <boxGeometry args={[0.025, 0.025, 0.01]} />
            </mesh>
            <mesh position={[0.02, y, 0.44]} material={face}>
              <boxGeometry args={[0.18, 0.08, 0.012]} />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.17, 0.42]} material={shell}>
        <boxGeometry args={[0.64, 0.035, 0.035]} />
      </mesh>
    </group>
  );
}

function WorkstationChair({
  position,
  assets,
}: {
  position: [number, number, number];
  assets: DepartmentSharedAssets;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.54, 0]} material={assets.chairSeat} castShadow>
        <boxGeometry args={[0.48, 0.09, 0.46]} />
      </mesh>
      <mesh position={[0, 0.87, -0.19]} material={assets.chairBack} castShadow>
        <boxGeometry args={[0.46, 0.58, 0.09]} />
      </mesh>
      <mesh position={[0, 0.28, 0]} material={assets.chairPost}>
        <cylinderGeometry args={[0.035, 0.045, 0.42, 8]} />
      </mesh>
      <mesh position={[0, 0.08, 0]} material={assets.chairBase}>
        <cylinderGeometry args={[0.25, 0.25, 0.035, 12]} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.18, 0.37, 0.11]} material={assets.chairArm} castShadow>
          <boxGeometry args={[0.045, 0.26, 0.055]} />
        </mesh>
      ))}
    </group>
  );
}

function SecureComputingEnclosure({
  room,
  assets,
}: {
  room: ArchiveDepartmentRoom;
  assets: DepartmentSharedAssets;
}) {
  const { enclosureFrame: frame, enclosureGlass: glass } = assets;
  const centerX = room.centerX;
  const frontZ = -3.05;
  const backZ = -7.62;
  const halfWidth = 1.25;

  return (
    <group name="archive-secure-computer-facility">
      {[-halfWidth, halfWidth].map((offset) => (
        <mesh key={offset} position={[centerX + offset, 1.42, (frontZ + backZ) / 2]} material={glass}>
          <boxGeometry args={[0.025, 2.84, backZ - frontZ]} />
        </mesh>
      ))}
      {[-halfWidth + 0.055, halfWidth - 0.055].map((offset) => (
        <mesh key={`laminate-side-${offset}`} position={[centerX + offset, 1.42, (frontZ + backZ) / 2]} material={glass}>
          <boxGeometry args={[0.018, 2.84, backZ - frontZ]} />
        </mesh>
      ))}
      <mesh position={[centerX, 1.42, backZ]} material={glass}>
        <boxGeometry args={[halfWidth * 2, 2.84, 0.025]} />
      </mesh>
      <mesh position={[centerX, 1.42, frontZ]} material={glass}>
        <boxGeometry args={[halfWidth * 2, 2.84, 0.025]} />
      </mesh>
      {[-0.055, 0.055].map((offset) => (
        <mesh key={`laminate-end-${offset}`} position={[centerX, 1.42, offset < 0 ? backZ + offset : frontZ + offset]} material={glass}>
          <boxGeometry args={[halfWidth * 2, 2.84, 0.018]} />
        </mesh>
      ))}
      {[-halfWidth, halfWidth].map((offset) => (
        <group key={`frame-${offset}`}>
          <mesh position={[centerX + offset, 1.42, frontZ]} material={frame} castShadow>
            <boxGeometry args={[0.08, 2.96, 0.09]} />
          </mesh>
          <mesh position={[centerX + offset, 1.42, backZ]} material={frame} castShadow>
            <boxGeometry args={[0.08, 2.96, 0.09]} />
          </mesh>
        </group>
      ))}
      {[frontZ, backZ].map((z) => (
        <group key={`frame-rails-${z}`}>
          {[0.08, 2.78].map((y) => (
            <mesh key={y} position={[centerX, y, z]} material={frame} castShadow>
              <boxGeometry args={[halfWidth * 2 + 0.12, 0.075, 0.11]} />
            </mesh>
          ))}
        </group>
      ))}
      {[-halfWidth, halfWidth].map((x) => (
        <group key={`side-rails-${x}`}>
          {[0.08, 2.78].map((y) => (
            <mesh key={y} position={[centerX + x, y, (frontZ + backZ) / 2]} material={frame} castShadow>
              <boxGeometry args={[0.11, 0.075, backZ - frontZ]} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[centerX, 1.42, frontZ + 0.012]} rotation={[0, 0, 0]} material={assets.enclosureDoorTrim}>
        <boxGeometry args={[0.045, 2.55, 0.035]} />
      </mesh>
      <mesh position={[centerX + 0.13, 1.28, frontZ + 0.055]} material={assets.enclosureHandle}>
        <boxGeometry args={[0.035, 0.34, 0.045]} />
      </mesh>
      <group
        name="archive-computer-security-reader"
        userData={{
          interactable: "archive-computer-access",
          onInteract: () => window.dispatchEvent(new CustomEvent("archive:computer-access-denied")),
        }}
      >
        <mesh position={[centerX + 1.02, 1.32, frontZ + 0.12]} material={assets.enclosureReaderBody} castShadow>
          <boxGeometry args={[0.16, 0.26, 0.08]} />
        </mesh>
        <mesh position={[centerX + 1.02, 1.32, frontZ + 0.166]} material={assets.enclosureReaderScreen}>
          <boxGeometry args={[0.085, 0.08, 0.012]} />
        </mesh>
      </group>
      <mesh position={[centerX, 0.78, -5.35]} material={assets.enclosureDeskTop} castShadow receiveShadow>
        <boxGeometry args={[2.75, 0.08, 1.15]} />
      </mesh>
      <mesh position={[centerX, 0.38, -5.35]} material={assets.enclosureDeskLeg} castShadow receiveShadow>
        <boxGeometry args={[0.09, 0.72, 0.12]} />
      </mesh>
      {[-0.86, 0, 0.86].map((offset, index) => (
        <ModernMonitor
          key={offset}
          position={[centerX + offset, 0, -5.35]}
          screenMaterial={assets.monitorScreens[index]}
          assets={assets}
        />
      ))}
      {[-0.86, 0, 0.86].map((offset) => (
        <group key={`input-${offset}`}>
          <mesh position={[centerX + offset, 0.88, -4.82]} material={assets.enclosureKeyboard}>
            <boxGeometry args={[0.43, 0.025, 0.15]} />
          </mesh>
          <mesh position={[centerX + offset, 0.895, -4.82]} material={assets.enclosureKeycaps}>
            <boxGeometry args={[0.37, 0.009, 0.11]} />
          </mesh>
          <mesh position={[centerX + offset + 0.28, 0.905, -4.78]} rotation={[0, 0, -0.08]} material={assets.enclosureMouse}>
            <boxGeometry args={[0.12, 0.04, 0.18]} />
          </mesh>
          <mesh position={[centerX + offset - 0.34, 0.39, -5.62]} material={assets.enclosureTower} castShadow>
            <boxGeometry args={[0.18, 0.42, 0.36]} />
          </mesh>
          <mesh position={[centerX + offset - 0.34, 0.47, -5.432]} material={assets.rackLed}>
            <boxGeometry args={[0.08, 0.035, 0.012]} />
          </mesh>
          <WorkstationChair position={[centerX + offset, 0, -4.18]} assets={assets} />
        </group>
      ))}
      <ServerRack position={[centerX - 0.86, 0, -6.72]} assets={assets} />
      <ServerRack position={[centerX + 0.86, 0, -6.72]} assets={assets} />
      <mesh position={[centerX, 2.75, -5.15]} material={assets.enclosureLight}>
        <boxGeometry args={[1.0, 0.045, 0.12]} />
      </mesh>
      <pointLight position={[centerX, 2.55, -5.4]} color="#90c8c4" intensity={0.48} distance={5.5} decay={2} castShadow={false} />
    </group>
  );
}

function DepartmentRoom({
  room,
  wing,
  hasSharedLeftWall,
  materials,
}: {
  room: ArchiveDepartmentRoom;
  wing: ArchiveDepartmentWing;
  hasSharedLeftWall: boolean;
  materials: DepartmentSharedAssets;
}) {
  const roomRef = useRef<THREE.Group>(null);
  const centerX = (room.minX + room.maxX) / 2;
  const width = room.maxX - room.minX;
  const depth = room.maxZ - room.minZ;
  const centerZ = (room.minZ + room.maxZ) / 2;
  const farZ = room.side === "north" ? room.maxZ : room.minZ;
  const props = departmentProps(room);

  useLayoutEffect(() => {
    if (!roomRef.current) return;
    batchStaticArchiveMeshes(roomRef.current, `dept-room-batch-${wing}-${room.id}`);
  }, [room.id, wing]);

  return (
    <group
      ref={roomRef}
      name={`archive-department-room-${room.id}`}
      userData={{ archiveDepartmentRoom: room.id, wing, archiveZoneIndependent: true }}
    >
      <mesh position={[centerX, -0.065, centerZ]} receiveShadow>
        <boxGeometry args={[width - 0.14, 0.13, depth - 0.16]} />
        <primitive object={materials.floor} attach="material" />
      </mesh>
      <mesh position={[centerX, 3.64, centerZ]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.14, depth]} />
        <primitive object={materials.ceiling} attach="material" />
      </mesh>
      {([room.minX, room.maxX] as const).map((x, index) => (
        index === 0 && hasSharedLeftWall ? null :
        <group key={`partition-${index}`}>
          <mesh position={[x, 1.8, centerZ]} castShadow receiveShadow>
            <boxGeometry args={[0.14, 3.6, depth]} />
            <primitive object={materials.wall} attach="material" />
          </mesh>
          <mesh position={[x + (index === 0 ? 0.075 : -0.075), 0.58, centerZ]} receiveShadow>
            <boxGeometry args={[0.035, 1.16, depth - 0.12]} />
            <primitive object={materials.wood} attach="material" />
          </mesh>
          <mesh position={[x + (index === 0 ? 0.085 : -0.085), 1.2, centerZ]} castShadow>
            <boxGeometry args={[0.055, 0.07, depth - 0.08]} />
            <primitive object={materials.brass} attach="material" />
          </mesh>
        </group>
      ))}
      <mesh position={[room.minX + (width - Math.min(3.0, width - 1.1)) / 4, 1.8, farZ]} castShadow receiveShadow>
        <boxGeometry args={[(width - Math.min(3.0, width - 1.1)) / 2, 3.6, 0.16]} />
        <primitive object={materials.wall} attach="material" />
      </mesh>
      <mesh position={[room.maxX - (width - Math.min(3.0, width - 1.1)) / 4, 1.8, farZ]} castShadow receiveShadow>
        <boxGeometry args={[(width - Math.min(3.0, width - 1.1)) / 2, 3.6, 0.16]} />
        <primitive object={materials.wall} attach="material" />
      </mesh>
      {[
        { y: 0.32, height: 0.64, z: farZ },
        { y: 3.125, height: 0.95, z: farZ },
      ].map(({ y, height, z }) => (
        <mesh key={`window-wall-${y}`} position={[centerX, y, z]} castShadow receiveShadow>
          <boxGeometry args={[Math.min(3.0, width - 1.1), height, 0.16]} />
          <primitive object={materials.wall} attach="material" />
        </mesh>
      ))}
      {[-0.58, 0.58].map((offset) => (
        <mesh key={`ceiling-fixture-${offset}`} position={[centerX + offset, 3.35, centerZ]}>
          <boxGeometry args={[0.72, 0.045, Math.min(1.45, depth * 0.32)]} />
          <primitive object={materials.fixture} attach="material" />
        </mesh>
      ))}
      <pointLight
        position={[centerX, 3.18, centerZ]}
        color={room.kind === "secure-computing" ? "#b9d9d4" : "#edd5ae"}
        intensity={0.72}
        distance={8}
        decay={2}
        castShadow={false}
      />
      <RoomWindow
        room={room}
        backdropMaterial={materials.windowBackdrop}
      />
      {room.kind === "cartography" && (
        <ArchiveWallMap
          position={[room.maxX - 0.08, 1.85, centerZ + 0.75]}
          rotationY={-Math.PI / 2}
          mapMaterial={materials.wallMap}
          frameMaterial={materials.wood}
        />
      )}
      {props.map((prop, index) => <ArchiveModelProp key={`${prop.path}:${index}`} {...prop} />)}
      {room.kind === "secure-computing" && wing === "east" && (
        <SecureComputingEnclosure room={room} assets={materials} />
      )}
    </group>
  );
}

export default function ArchiveDepartmentRooms({ wing, prepareIncrementally = false }: { wing: ArchiveDepartmentWing; prepareIncrementally?: boolean }) {
  const materials = useMemo(() => getOrCreateDepartmentAssets(), []);
  useEffect(() => retainDepartmentAssets(), []);
  const [mountedRooms, setMountedRooms] = useState(() => prepareIncrementally ? 0 : ARCHIVE_DEPARTMENT_ROOMS[wing].length);
  useEffect(() => {
    if (!prepareIncrementally || mountedRooms >= ARCHIVE_DEPARTMENT_ROOMS[wing].length) return;
    // Cached assets remove Suspense's natural yields on return. Spread actual
    // owner construction across commits instead of rebuilding six rooms in one.
    // The region cannot become Ready until every required room has mounted.
    const frame = requestAnimationFrame(() => setMountedRooms(count => count + 1));
    return () => cancelAnimationFrame(frame);
  }, [wing, mountedRooms, prepareIncrementally]);

  return (
    <group name={`archive-floor-3-departments-${wing}`}>
      {ARCHIVE_DEPARTMENT_ROOMS[wing].slice(0, mountedRooms).map((room) => (
        <DepartmentRoom
          key={room.id}
          room={room}
          wing={wing}
          hasSharedLeftWall={ARCHIVE_DEPARTMENT_ROOMS[wing].some(
            (previous) => previous.side === room.side && previous.maxX === room.minX,
          )}
          materials={materials}
        />
      ))}
    </group>
  );
}
