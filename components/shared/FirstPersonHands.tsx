import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

const HANDS_ASSET_PATH = "/models/fps_arms_rigged_para_cc0.glb";

export const FIRST_PERSON_HANDS_ENABLED = true;

const MOUNT_POSITION = new THREE.Vector3(0, -0.35, -0.2);
const MOUNT_ROTATION = new THREE.Euler(Math.PI / 2, Math.PI, 0);

const handsScratchRaycaster = new THREE.Raycaster();
const handsForwardDir = new THREE.Vector3();

interface FirstPersonHandsProps {
  enabled?: boolean;
  revealed?: boolean;
}

export default function FirstPersonHands({
  enabled = FIRST_PERSON_HANDS_ENABLED,
  revealed = false,
}: FirstPersonHandsProps) {
  if (!enabled) return null;

  return <EnabledFirstPersonHands revealed={revealed} />;
}

function EnabledFirstPersonHands({ revealed }: { revealed: boolean }) {
  const { camera } = useThree();
  const { scene } = useGLTF(HANDS_ASSET_PATH);
  const mount = useMemo(() => new THREE.Group(), []);
  const [eventRevealed, setEventRevealed] = useState(() => revealed);
  const initialBoneTransforms = useMemo(
    () => new Map<string, {
      position: THREE.Vector3;
      quaternion: THREE.Quaternion;
      scale: THREE.Vector3;
    }>(),
    [],
  );

  useEffect(() => {
    const handleVisibility = (event: Event) => {
      const detail = (event as CustomEvent<{ visible?: boolean }>).detail;
      if (typeof detail?.visible === "boolean") {
        setEventRevealed(detail.visible);
      }
    };

    window.addEventListener(
      "vp:first-person-hands:set-visible",
      handleVisibility,
    );

    const handleTestPose = (event: Event) => {
      const detail = (
        event as CustomEvent<{ active?: boolean }>
      ).detail;
      const active = detail?.active === true;

      scene.traverse((object) => {
        if (object instanceof THREE.Bone) {
          if (!initialBoneTransforms.has(object.name)) {
            initialBoneTransforms.set(object.name, {
              position: object.position.clone(),
              quaternion: object.quaternion.clone(),
              scale: object.scale.clone(),
            });
          }
          const initial = initialBoneTransforms.get(object.name);
          if (initial) {
            object.position.copy(initial.position);
            object.quaternion.copy(initial.quaternion);
            object.scale.copy(initial.scale);
          }
        }
      });

      if (!active) {
        mount.position.copy(MOUNT_POSITION);
        mount.rotation.copy(MOUNT_ROTATION);
        setEventRevealed(false);
        return;
      }

      const findBone = (names: string[]) =>
        names
          .map((name) => scene.getObjectByName(name))
          .find((object): object is THREE.Bone => object instanceof THREE.Bone);
      const upperArm = findBone(["upper_armR", "upper_arm.R", "upper_armR_03"]);
      const forearm = findBone(["forearmR", "forearm.R", "forearmR_04"]);
      const hand = findBone(["handR", "hand.R", "handR_010"]);
      const handControl = findBone(["handRcontrol", "hand.R.control"]);

      if (upperArm && forearm && hand) {
        upperArm.rotateZ(-0.2);
        forearm.rotateZ(-0.3);
        hand.rotateY(0.2);
      }
      if (handControl instanceof THREE.Bone) {
        handControl.position.y += 0.5;
        handControl.rotateY(0.2);
      }

      mount.position.copy(MOUNT_POSITION);
      mount.rotation.copy(MOUNT_ROTATION);
      setEventRevealed(true);
    };

    window.addEventListener("vp:first-person-hands:test-pose", handleTestPose);

    return () => {
      window.removeEventListener(
        "vp:first-person-hands:set-visible",
        handleVisibility,
      );
      window.removeEventListener(
        "vp:first-person-hands:test-pose",
        handleTestPose,
      );
    };
  }, [initialBoneTransforms, mount, scene]);

  useEffect(() => {
    mount.position.copy(MOUNT_POSITION);
    mount.rotation.copy(MOUNT_ROTATION);
    mount.scale.setScalar(0.1);
    mount.add(scene);
    camera.add(mount);

    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = false;
        object.receiveShadow = false;
        const mats = Array.isArray(object.material)
          ? object.material
          : [object.material];
        mats.forEach((mat) => {
          if (
            mat instanceof THREE.MeshStandardMaterial &&
            !mat.userData.__sssFringeCompiled
          ) {
            mat.userData.__sssFringeCompiled = true;
            mat.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <dithering_fragment>",
                `
                // Warm subsurface scattering silhouette fringe (#8a2214, weight 0.2) on grazing angles
                vec3 sssEyeDir = normalize(-vViewPosition);
                float sssRim = pow(1.0 - clamp(dot(normalize(vNormal), sssEyeDir), 0.0, 1.0), 2.8) * 0.20;
                gl_FragColor.rgb += vec3(0.541, 0.133, 0.078) * sssRim;
                #include <dithering_fragment>
                `,
              );
            };
            mat.needsUpdate = true;
          }
        });
      }
    });

    return () => {
      camera.remove(mount);
      mount.remove(scene);
    };
  }, [camera, mount, scene]);

  const pullbackRef = useRef(0);
  const targetPullbackRef = useRef(0);
  const obstacleClockRef = useRef(0);
  const wristLagYawRef = useRef(0);
  const wristLagPitchRef = useRef(0);

  useFrame((state, delta) => {
    if (!eventRevealed) return;
    const frameDelta = Math.min(delta, 0.05);

    obstacleClockRef.current += delta;
    if (obstacleClockRef.current >= 0.08) {
      obstacleClockRef.current = 0;
      state.camera.getWorldDirection(handsForwardDir);
      handsScratchRaycaster.set(state.camera.position, handsForwardDir);
      handsScratchRaycaster.far = 0.85;

      // Check forward obstacle distance against scene meshes
      const hits = handsScratchRaycaster.intersectObjects(state.scene.children, true);
      let forwardDist = 999.0;
      for (let i = 0; i < hits.length; i++) {
        const obj = hits[i].object;
        if (
          obj instanceof THREE.Mesh &&
          obj.visible &&
          !obj.name.includes("beam") &&
          !obj.name.includes("Droplet") &&
          !obj.name.includes("mist")
        ) {
          forwardDist = hits[i].distance;
          break;
        }
      }
      targetPullbackRef.current = forwardDist < 0.65 ? THREE.MathUtils.clamp((0.65 - forwardDist) / 0.65, 0.0, 1.0) : 0.0;
    }

    pullbackRef.current = THREE.MathUtils.damp(pullbackRef.current, targetPullbackRef.current, 14.0, frameDelta);

    const pullZ = -0.12 * pullbackRef.current;
    const pullPitch = THREE.MathUtils.degToRad(8) * pullbackRef.current;

    mount.position.set(
      MOUNT_POSITION.x,
      MOUNT_POSITION.y,
      MOUNT_POSITION.z + pullZ,
    );
    mount.rotation.set(
      MOUNT_ROTATION.x + pullPitch,
      MOUNT_ROTATION.y,
      MOUNT_ROTATION.z,
    );
  });

  return null;
}

useGLTF.preload(HANDS_ASSET_PATH);
