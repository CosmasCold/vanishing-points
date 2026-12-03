"use client";

import { withdrawExpedition } from "@/lib/expedition/manager";
import StElmoRecurringVictorianLamp from "../case01/StElmoRecurringVictorianLamp";

export default function BorovskoVictorianLamp({ position }: { position: [number, number, number] }) {

  return (
    <group 
      position={position} 
      onClick={(e) => {
        e.stopPropagation();
        withdrawExpedition();
      }}
      userData={{ interactable: "borovsko-exit" }}
    >
      <StElmoRecurringVictorianLamp />
      
      {/* Interaction Hitbox */}
      <mesh position={[0, 1.5, 0]} visible={false}>
        <boxGeometry args={[2.0, 3.5, 2.0]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}
