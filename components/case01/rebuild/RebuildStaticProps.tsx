"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { useGLTF, useTexture } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { stElmoTerrainHeight } from "../StElmoTerrainMath";
import StElmoCoastalBoulderJetty from "../StElmoCoastalBoulderJetty";
import StElmoRecurringVictorianLamp from "../StElmoRecurringVictorianLamp";

const CART_PATH = "/objects/case01/maintenance_cart/wooden_cart_01.glb";
const LITTLE_POST_PATH = "/objects/case01/trail/little_post_fbx.glb";
const HEADSTONE_FBX_PATH = "/objects/case01/headstone/Headstone.fbx";

useGLTF.preload(CART_PATH);
useGLTF.preload(LITTLE_POST_PATH);

function LittlePost() {
  const { scene } = useGLTF(LITTLE_POST_PATH);

  const post = useMemo(() => {
    const root = scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 1.6;
    const scale = size.y > 0 ? targetHeight / size.y : 1;
    root.scale.setScalar(scale);

    const scaledBounds = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    scaledBounds.getCenter(center);
    root.position.x -= center.x;
    root.position.z -= center.z;
    root.position.y -= scaledBounds.min.y;

    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.userData.stElmoAssetKind = "trail_signpost";
      }
    });

    return root;
  }, [scene]);

  return <primitive object={post} />;
}

function MaintenanceCart() {
  const { scene } = useGLTF(CART_PATH);

  const cart = useMemo(() => {
    const root = scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    bounds.getSize(size);

    const targetHeight = 1.6;
    const scale = size.y > 0 ? targetHeight / size.y : 1;
    root.scale.setScalar(scale);

    const scaledBounds = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    scaledBounds.getCenter(center);
    root.position.x -= center.x;
    root.position.z -= center.z;
    root.position.y -= scaledBounds.min.y;

    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.userData.stElmoAssetKind = "maintenance_cart";
      }
    });

    return root;
  }, [scene]);

  return <primitive object={cart} />;
}

function Headstone({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  const source = useLoader(FBXLoader, HEADSTONE_FBX_PATH);
  const textures = useTexture({
    map: "/objects/case01/headstone/textures/headstone_diff.png",
    normalMap: "/objects/case01/headstone/textures/headstone_norm.jpg",
  });

  const model = useMemo(() => {
    const root = source.clone(true);

    root.traverse((object: THREE.Object3D) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;

      mesh.castShadow = false;
      mesh.receiveShadow = true;

      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x5a554b),
        map: textures.map,
        normalMap: textures.normalMap,
        roughness: 0.92,
        metalness: 0.05,
      });

      mesh.material = material;
    });

    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());

    if (size.y > 0.0001) {
      const scale = 1.65 / size.y;
      root.scale.setScalar(scale);
    }

    const scaledBounds = new THREE.Box3().setFromObject(root);
    const scaledCenter = scaledBounds.getCenter(new THREE.Vector3());

    root.position.set(-scaledCenter.x, -scaledBounds.min.y, -scaledCenter.z);

    return root;
  }, [source, textures.map, textures.normalMap]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={model} />
    </group>
  );
}

export default function RebuildStaticProps() {
  const cartPos: [number, number, number] = useMemo(
    () => [-3.4, stElmoTerrainHeight(-3.4, -105), -105],
    [],
  );
  const postPos: [number, number, number] = useMemo(
    () => [-2.8, stElmoTerrainHeight(-2.8, -48), -48],
    [],
  );

  return (
    <group name="st-elmo-rebuild-static-props">
      {/* 1. Canonical Victorian Street Lamp (Trailhead Return landmark) */}
      <StElmoRecurringVictorianLamp position={[0, 0, -21]} rotationY={0} />

      {/* 2. Trail Signpost */}
      <group
        name="st-elmo-trail-signpost"
        position={postPos}
        rotation={[0.035, 0.08, -0.07]}
      >
        <LittlePost />
      </group>

      {/* 3. Maintenance Cart */}
      <group
        name="st-elmo-maintenance-cart"
        position={cartPos}
        rotation={[0, 0.22, 0]}
      >
        <MaintenanceCart />
      </group>

      {/* 4. Headstones near House */}
      <group name="st-elmo-headstones" position={[22, stElmoTerrainHeight(22, -12), -12]}>
        <Headstone position={[-1.25, 0, 0]} rotation={[0, 0.06, -0.03]} />
        <Headstone position={[1.25, 0, 0.3]} rotation={[0, -0.1, 0.04]} />
      </group>

      {/* 5. Shoreline Boulder Jetty (Optional / stage evaluation) */}
      {/* <StElmoCoastalBoulderJetty /> */}
    </group>
  );
}
