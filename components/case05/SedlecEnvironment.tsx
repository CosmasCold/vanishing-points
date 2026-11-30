"use client";
import SedlecRebuiltArchitecture from "./SedlecRebuiltArchitecture";
import SedlecBonework from "./SedlecBonework";
import SedlecSite from './SedlecSite';
import SedlecCemetery from './SedlecCemetery';
import SedlecGrounds from './SedlecGrounds';
import SedlecVegetation from './SedlecVegetation';
import SedlecChapelFurnishings from './SedlecChapelFurnishings';
import { SedlecLighting } from "./SedlecLighting";
import { SEDLEC_COLLIDERS } from "./sedlecLayout";
export function SedlecEnvironment() {
  return (
    <>
      <SedlecLighting />
      <group name="sedlec-reconstructed-environment">
        <SedlecSite/>
        <SedlecGrounds/>
        <SedlecVegetation/>
        <SedlecCemetery/>
        <SedlecRebuiltArchitecture />
        <SedlecChapelFurnishings />
        <SedlecBonework />
        <group name="sedlec-flashlight-colliders" visible={false}>
          {SEDLEC_COLLIDERS.map((c, i) => (
            <mesh
              key={i}
              userData={{ stElmoCollider: true }}
              position={[
                (c.minX + c.maxX) / 2,
                ((c.minY ?? 0) + (c.maxY ?? 5)) / 2,
                (c.minZ + c.maxZ) / 2,
              ]}
            >
              <boxGeometry
                args={[
                  c.maxX - c.minX,
                  (c.maxY ?? 5) - (c.minY ?? 0),
                  c.maxZ - c.minZ,
                ]}
              />
              <meshBasicMaterial />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
}
