// Module augmentation to add runtime ownership flags to Three.js BufferGeometry
// These flags are used at runtime to track component ownership for proper disposal
import type * as THREE from 'three';

declare module 'three' {
  interface BufferGeometry {
    stElmoOwnedByVegetationManager?: boolean;
    stElmoOwnedByDeadwood?: boolean;
    stElmoOwnedByBoulderJetty?: boolean;
    stElmoOwnedByRockyShoreline?: boolean;
  }
}
