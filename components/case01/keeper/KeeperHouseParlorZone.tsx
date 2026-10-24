"use client";
import "@/lib/case01/assetUrlResolver";
import React, { useMemo } from "react";
import * as THREE from "three";
import { useGLTF, useFBX, RoundedBox } from "@react-three/drei";
import {
  PALETTE,
  useCappedTexture,
  PARLOR_SOFA_GLB_PATH,
  PARLOR_RUG_FBX_PATH,
  PARLOR_RUG_TEXTURE_PATH,
  PARLOR_TABLE_CHAIR_FBX_PATH,
  PARLOR_TABLE_CHAIR_TEXTURES,
  FOYER_SIDE_TABLE_FBX_PATH,
  FOYER_SIDE_TABLE_TEXTURES,
  FIREPLACE_ROCK_TEXTURES,
} from "./KeeperHouseShared";
import {
  applyFurnitureMoistureShader,
  applyRugWaterloggingShader,
  applyWallOrganicDecayShader,
  applyFloorWaterloggingShader,
  applyPacificMoisturePass,
} from "../KeeperWaterlogging";
import { ArchitecturalBox } from "./KeeperHouseArchitecture";

export function VictorianFireplaceSurround() {
  // Use the supplied brick maps directly instead of the GLTF's single UV set.
  // The chimney breast has very different face dimensions, so one 0-1 UV layout
  // stretches badly across the narrow side faces. Each box face gets its own
  // physically scaled material while using the exact supplied texture maps.
  const brickMaps = useCappedTexture({
    diffuse: "/objects/case01/keeper_house_appliances/chimney_brick/textures/brick_wall_001_diffuse_1k.jpg",
    normal: "/objects/case01/keeper_house_appliances/chimney_brick/textures/brick_wall_001_nor_gl_1k.jpg",
    roughness: "/objects/case01/keeper_house_appliances/chimney_brick/textures/brick_wall_001_rough_1k.jpg",
  });

  const chimneyBrickMaterials = useMemo(() => {
    const makeMap = (source: THREE.Texture, repeatX: number, repeatY: number, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(Math.max(repeatX, 0.001), Math.max(repeatY, 0.001));
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const width = 0.50;
    const height = 3.05;
    const depth = 1.80;
    const tileSize = 2.0;

    // BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z.
    const faces: Array<[number, number]> = [
      [depth / tileSize, height / tileSize],
      [depth / tileSize, height / tileSize],
      [width / tileSize, depth / tileSize],
      [width / tileSize, depth / tileSize],
      [width / tileSize, height / tileSize],
      [width / tileSize, height / tileSize],
    ];

    return faces.map(([repeatX, repeatY]) => {
      const mat = new THREE.MeshStandardMaterial({
        map: makeMap(brickMaps.diffuse, repeatX, repeatY, THREE.SRGBColorSpace),
        normalMap: makeMap(brickMaps.normal, repeatX, repeatY, THREE.NoColorSpace),
        roughnessMap: makeMap(brickMaps.roughness, repeatX, repeatY, THREE.NoColorSpace),
        color: 0xffffff,
        roughness: 0.9,
        metalness: 0,
        transparent: false,
        opacity: 1,
        depthWrite: true,
        side: THREE.FrontSide,
      });
      mat.userData.useKeeperPOM = true;
      applyWallOrganicDecayShader(mat, { floorElevation: 0.60, isStone: true });
      return mat;
    });
  }, [brickMaps]);

  const rockMaps = useCappedTexture(FIREPLACE_ROCK_TEXTURES);

  // Use the supplied rock material with face-by-face physical tiling so the
  // narrow mantel and hearth edges do not stretch the texture.
  const rockMaterial = useMemo(() => {
    // Keep the supplied rock texture, but repeat it consistently across every
    // mantel/hearth piece so the long faces do not stretch the texture.
    const configure = (source: THREE.Texture, colorSpace: THREE.ColorSpace) => {
      const map = source.clone();
      map.colorSpace = colorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(3.0, 3.0);
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    };

    const mat = new THREE.MeshStandardMaterial({
      map: configure(rockMaps.albedo, THREE.SRGBColorSpace),
      normalMap: configure(rockMaps.normal, THREE.NoColorSpace),
      roughnessMap: configure(rockMaps.roughness, THREE.NoColorSpace),
      // Darken the supplied rock without replacing its texture.
      color: new THREE.Color(0x686158),
      roughness: 0.92,
      metalness: 0,
      transparent: false,
      opacity: 1,
      depthWrite: true,
      side: THREE.FrontSide,
    });
    mat.userData.useKeeperPOM = true;
    applyFloorWaterloggingShader(mat, { floorElevation: 0.60, isConcrete: true });
    return mat;
  }, [rockMaps]);


  return (
    <group name="victorian-fireplace-surround">
      {/* Ground Floor Chimney Breast Projection into Parlor */}
      <ArchitecturalBox
        position={[-5.15, 2.125, -3.65]}
        size={[0.50, 3.05, 1.80]}
        color={PALETTE.brickChimney}
        roughness={0.9}
        material={chimneyBrickMaterials}
        isCollider={true}
      />

      {/* Rounded stone hearth: physically separate from the stove and chimney to avoid z-fighting. */}
      <RoundedBox
        name="keeper-house-kitchen-fireplace-hearth-rock"
        args={[0.74, 0.08, 1.64]}
        radius={0.035}
        smoothness={4}
        position={[-4.75, 0.64, -3.65]}
        castShadow
        receiveShadow
      >
        <primitive object={rockMaterial} attach="material" />
      </RoundedBox>

      {/* Second Floor Bedroom Fireplace */}
      <ArchitecturalBox
        position={[-5.15, 5.35, -3.65]}
        size={[0.50, 3.10, 1.80]}
        color={PALETTE.brickChimney}
        roughness={0.9}
        isCollider={true}
      />
      <ArchitecturalBox
        position={[-4.75, 3.815, -3.65]}
        size={[0.60, 0.03, 1.30]}
        color={PALETTE.slateHearth}
        roughness={0.4}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[-5.25, 4.30, -3.65]}
        size={[0.25, 0.85, 0.75]}
        color={PALETTE.brickFirebox}
        roughness={0.95}
        isCollider={false}
      />
      <ArchitecturalBox
        position={[-4.86, 4.88, -3.65]}
        size={[0.14, 0.05, 1.45]}
        color={PALETTE.woodTrimDark}
        roughness={0.55}
        isCollider={false}
      />
    </group>
  );
}

// ========================================================
// 9. AUTHORITATIVE GRAND STAIRCASE (wooden_stairs_5_mb.glb)
// ========================================================

/**
 * Victorian residential wooden staircase loaded from wooden_stairs_5_mb.glb.
 * - Width: 1.40m (centered at X = 0.00, spans X in [-0.70, 0.70])
 * - Rise: Ground Floor (Y = 0.60m) to Second Floor (Y = 3.80m) = 3.20m
 * - Run: Z = 0.80m (bottom) to Z = -4.06m (top) = 4.86m
 *
 * Left wall clearance:
 *   Spine wall placed at X = -0.82m (face at X = -0.75m), leaving 5cm of clean
 *   clearance for the left stringer, balusters, and newel posts!
 *
 * Smooth walking collision:
 *   18 individual discrete step floor colliders + continuous inclined collision floor ramp.
 */
export function FoyerSideTable() {
  const fbx = useFBX(FOYER_SIDE_TABLE_FBX_PATH);
  const maps = useCappedTexture(FOYER_SIDE_TABLE_TEXTURES);

  const model = useMemo(() => {
    const clone = fbx.clone(true);

    // Clone hook-owned textures before changing their properties. React Hooks immutability
    // rules forbid mutating the objects returned directly by useTexture.
    const color1001 = maps.color1001.clone();
    const color1002 = maps.color1002.clone();
    const normal1001 = maps.normal1001.clone();
    const normal1002 = maps.normal1002.clone();
    const roughness1001 = maps.roughness1001.clone();
    const roughness1002 = maps.roughness1002.clone();

    color1001.colorSpace = THREE.SRGBColorSpace;
    color1002.colorSpace = THREE.SRGBColorSpace;
    normal1001.colorSpace = THREE.NoColorSpace;
    normal1002.colorSpace = THREE.NoColorSpace;
    roughness1001.colorSpace = THREE.NoColorSpace;
    roughness1002.colorSpace = THREE.NoColorSpace;

    for (const tex of [color1001, color1002, normal1001, normal1002, roughness1001, roughness1002]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
    }

    const mat1001 = new THREE.MeshStandardMaterial({
      map: color1001,
      normalMap: normal1001,
      normalScale: new THREE.Vector2(1, 1),
      roughnessMap: roughness1001,
      roughness: 0.9,
      metalness: 0.05,
      side: THREE.FrontSide,
    });
    applyPacificMoisturePass(mat1001, { absorption: 0.88, sheenRoughness: 0.60 });

    const mat1002 = new THREE.MeshStandardMaterial({
      map: color1002,
      normalMap: normal1002,
      normalScale: new THREE.Vector2(1, 1),
      roughnessMap: roughness1002,
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.FrontSide,
    });
    applyPacificMoisturePass(mat1002, { absorption: 0.88, sheenRoughness: 0.60 });

    const meshesToReplace: THREE.Mesh[] = [];
    clone.traverse((object: any) => {
      if (object instanceof THREE.Mesh) {
        meshesToReplace.push(object);
      }
    });

    for (const oldMesh of meshesToReplace) {
      const geom = oldMesh.geometry;
      const pos = geom.attributes.position;
      const norm = geom.attributes.normal;
      const uv = geom.attributes.uv;

      if (!uv || !pos) continue;

      const totalTris = pos.count / 3;

      const pos1001: number[] = [];
      const norm1001: number[] = [];
      const uv1001: number[] = [];

      const pos1002: number[] = [];
      const norm1002: number[] = [];
      const uv1002: number[] = [];

      for (let t = 0; t < totalTris; t++) {
        const i0 = t * 3;
        const u = uv.getX(i0);
        const targetPos = u < 1.0 ? pos1001 : pos1002;
        const targetNorm = u < 1.0 ? norm1001 : norm1002;
        const targetUv = u < 1.0 ? uv1001 : uv1002;
        const uOffset = u < 1.0 ? 0.0 : 1.0;

        for (let k = 0; k < 3; k++) {
          const idx = i0 + k;
          targetPos.push(pos.getX(idx), pos.getY(idx), pos.getZ(idx));
          if (norm) targetNorm.push(norm.getX(idx), norm.getY(idx), norm.getZ(idx));
          targetUv.push(uv.getX(idx) - uOffset, uv.getY(idx));
        }
      }

      const geom1001 = new THREE.BufferGeometry();
      geom1001.setAttribute("position", new THREE.Float32BufferAttribute(pos1001, 3));
      if (norm) geom1001.setAttribute("normal", new THREE.Float32BufferAttribute(norm1001, 3));
      geom1001.setAttribute("uv", new THREE.Float32BufferAttribute(uv1001, 2));

      const geom1002 = new THREE.BufferGeometry();
      geom1002.setAttribute("position", new THREE.Float32BufferAttribute(pos1002, 3));
      if (norm) geom1002.setAttribute("normal", new THREE.Float32BufferAttribute(norm1002, 3));
      geom1002.setAttribute("uv", new THREE.Float32BufferAttribute(uv1002, 2));

      const mesh1001 = new THREE.Mesh(geom1001, mat1001);
      const mesh1002 = new THREE.Mesh(geom1002, mat1002);

      mesh1001.castShadow = true;
      mesh1001.receiveShadow = true;
      mesh1002.castShadow = true;
      mesh1002.receiveShadow = true;

      const parent = oldMesh.parent;
      const splitGroup = new THREE.Group();
      splitGroup.name = `${oldMesh.name}-split-udim`;
      splitGroup.position.copy(oldMesh.position);
      splitGroup.rotation.copy(oldMesh.rotation);
      splitGroup.scale.copy(oldMesh.scale);
      splitGroup.add(mesh1001, mesh1002);

      if (parent) {
        parent.remove(oldMesh);
        parent.add(splitGroup);
      }
    }

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);
    return clone;
  }, [fbx, maps]);

  return (
    <group
      name="keeper-house-foyer-old-side-table"
      position={[2.70, 0.60, -0.31]}
      rotation={[0, -Math.PI / 2, 0]}
      scale={[0.03, 0.03, 0.03]}
    >
      <primitive object={model} />
    </group>
  );
}

export function ParlorTableAndChair() {
  const fbx = useFBX(PARLOR_TABLE_CHAIR_FBX_PATH);
  const [tableColor, tableNormal, tableRoughness, tableAO, chairColor, chairNormal, chairRoughness, chairAO] = useCappedTexture(
    Object.values(PARLOR_TABLE_CHAIR_TEXTURES) as string[],
  );

  const maps = useMemo(() => {
    const next = {
      tableColor: tableColor.clone(),
      tableNormal: tableNormal.clone(),
      tableRoughness: tableRoughness.clone(),
      tableAO: tableAO.clone(),
      chairColor: chairColor.clone(),
      chairNormal: chairNormal.clone(),
      chairRoughness: chairRoughness.clone(),
      chairAO: chairAO.clone(),
    };
    next.tableColor.colorSpace = THREE.SRGBColorSpace;
    next.chairColor.colorSpace = THREE.SRGBColorSpace;
    next.tableNormal.colorSpace = THREE.NoColorSpace;
    next.tableRoughness.colorSpace = THREE.NoColorSpace;
    next.tableAO.colorSpace = THREE.NoColorSpace;
    next.chairNormal.colorSpace = THREE.NoColorSpace;
    next.chairRoughness.colorSpace = THREE.NoColorSpace;
    next.chairAO.colorSpace = THREE.NoColorSpace;
    return next;
  }, [tableColor, tableNormal, tableRoughness, tableAO, chairColor, chairNormal, chairRoughness, chairAO]);

  const model = useMemo(() => {
    const clone = fbx.clone(true);
    clone.updateMatrixWorld(true);
    clone.scale.setScalar(0.01);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);
    clone.updateMatrixWorld(true);

    clone.traverse((object: any) => {
      if (!(object instanceof THREE.Mesh)) return;

      const isChair = /chair/i.test(`${object.name} ${object.material?.name ?? ""}`);
      const colorMap = isChair ? maps.chairColor : maps.tableColor;
      const normalMap = isChair ? maps.chairNormal : maps.tableNormal;
      const roughnessMap = isChair ? maps.chairRoughness : maps.tableRoughness;
      const aoMap = isChair ? maps.chairAO : maps.tableAO;

      // The supplied FBX comes in with Blender/FBX materials that do not
      // reliably expose the PBR slots through Three's FBXLoader. Replace
      // those materials with Standard materials and bind the supplied maps
      // explicitly. No geometry or authored textures are substituted.
      const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
      const nextMaterials = sourceMaterials.map((source) => {
        const m = new THREE.MeshStandardMaterial({
          color: source.color ? source.color.clone().multiplyScalar(0.62) : new THREE.Color(0x6f675a),
          map: colorMap,
          normalMap,
          roughnessMap,
          aoMap,
          roughness: 0.97,
          metalness: 0,
          side: source.side,
          transparent: source.transparent,
          opacity: source.opacity,
          alphaTest: source.alphaTest,
          depthWrite: source.depthWrite,
        });
        if (object.geometry.getAttribute("uv") && !object.geometry.getAttribute("uv2")) {
          object.geometry.setAttribute("uv2", object.geometry.getAttribute("uv"));
        }
        applyPacificMoisturePass(m, { absorption: 0.88, sheenRoughness: 0.58 });
        applyFurnitureMoistureShader(m, { floorElevation: 0.60 });
        return m;
      });

      object.material = Array.isArray(object.material) ? nextMaterials : nextMaterials[0];
      object.castShadow = true;
      object.receiveShadow = true;
    });

    return clone;
  }, [fbx, maps]);

  return (
    <group
      name="keeper-house-parlor-table-and-chair"
      position={[-4.00, 0.60, -0.49]}
      rotation={[0, Math.PI / 2, 0]}
      scale={[1.45, 1.15, 1.45]}
    >
      <primitive object={model} />
    </group>
  );
}

export function ParlorRug() {
  const fbx = useFBX(PARLOR_RUG_FBX_PATH);
  const rugTexture = useCappedTexture(PARLOR_RUG_TEXTURE_PATH);

  const model = useMemo(() => {
    const clone = fbx.clone(true);
    clone.updateMatrixWorld(true);

    // Normalize only the supplied rug model. Its authored geometry is retained.
    clone.scale.setScalar(0.01);
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);
    clone.updateMatrixWorld(true);

    // The FBX's material type is not reliable in the loader, so replace the
    // imported material with a real PBR material and bind a private clone of
    // the supplied rug map. This avoids mutating the object returned by useTexture.
    const rugMap = rugTexture.clone();
    rugMap.colorSpace = THREE.SRGBColorSpace;
    rugMap.wrapS = THREE.ClampToEdgeWrapping;
    rugMap.wrapT = THREE.ClampToEdgeWrapping;
    rugMap.needsUpdate = true;

    clone.traverse((object: any) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;

      const oldMaterials = Array.isArray(object.material) ? object.material : [object.material];
      const nextMaterials = oldMaterials.map((oldMaterial) => {
        const material = new THREE.MeshStandardMaterial({
          map: rugMap,
          color: 0xffffff,
          roughness: 0.92,
          metalness: 0,
          side: oldMaterial.side,
        });
        material.name = `ParlorRug_${oldMaterial.name || "Material"}`;
        applyRugWaterloggingShader(material, { floorElevation: 0.60 });
        return material;
      });

      object.material = Array.isArray(object.material) ? nextMaterials : nextMaterials[0];
    });

    return clone;
  }, [fbx, rugTexture]);

  return (
    <group
      name="keeper-house-parlor-rug"
      position={[-3.10, 0.605, 3.00]}
      rotation={[0, Math.PI / 2, 0]}
    >
      <primitive object={model} />
    </group>
  );
}

export function ParlorSofa() {
  const { scene } = useGLTF(PARLOR_SOFA_GLB_PATH);

  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);

    // Preserve the supplied GLB hierarchy, embedded PBR materials, and authored
    // transforms. Only normalize its placement around the visible geometry.
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x, -box.min.y, -center.z);
    clone.updateMatrixWorld(true);

    clone.traverse((object: any) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((mat) => {
        if (mat) {
          applyPacificMoisturePass(mat, { absorption: 0.85, sheenRoughness: 0.65 });
        }
      });
    });

    return clone;
  }, [scene]);

  return (
    <group
      name="keeper-house-parlor-sofa"
      position={[-3.54, 0.60, 4.40]}
      rotation={[0, Math.PI + THREE.MathUtils.degToRad(10), 0]}
      scale={[1.125, 1.125, 1.125]}
    >
      <primitive object={model} />
    </group>
  );
}


// ========================================================
// COASTAL MOISTURE + WATER DETAIL
// Shared ownership bridge for the global Keeper-house shader passes.
// The first pass that touches a material creates one owned clone; subsequent
// passes borrow that same clone and register themselves as owners. Cleanup only
// restores/disposes the clone after the last pass releases it.

export default function KeeperHouseParlorZone() {
  return (
    <group name="keeper-house-parlor-zone">
      <ParlorRug />
      <ParlorSofa />
      <ParlorTableAndChair />
      <FoyerSideTable />
      <VictorianFireplaceSurround />

      {/* Living Room: 1 warm practical lamp with castShadow={true} */}
      <group position={[-4.00, 1.48, -0.49]}>
        <pointLight
          color="#ffaa44"
          intensity={2.8}
          distance={8.5}
          decay={2}
          castShadow={true}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0001}
        />
        {/* Vintage brass kerosene table lamp body */}
        <mesh position={[0, -0.15, 0]} castShadow={false} receiveShadow>
          <cylinderGeometry args={[0.07, 0.09, 0.18, 12]} />
          <meshStandardMaterial color="#8a6c38" roughness={0.35} metalness={0.75} />
        </mesh>
        {/* Frosted lamp glass chimney */}
        <mesh position={[0, 0.02, 0]} castShadow={false} receiveShadow>
          <cylinderGeometry args={[0.04, 0.06, 0.22, 12]} />
          <meshPhysicalMaterial color="#fffae8" roughness={0.2} transmission={0.85} transparent opacity={0.7} />
        </mesh>
      </group>
    </group>
  );
}
