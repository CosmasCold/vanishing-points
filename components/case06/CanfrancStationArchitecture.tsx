"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  CanfrancBatchedBoxes, CanfrancBatchedShapes,
  createCanfrancRoof, type CanfrancBox,
} from "./CanfrancBatchedGeometry";
import {
  createCanfrancWingRoofWithDormers, createCanfrancDormer,
  createCanfrancLunetteGlass, createCanfrancArchSpandrel,
} from "./canfrancStructuralGeometry";
import { applyCanfrancSurfaceWeathering, createCanfrancSurfaceAtlas } from "./canfrancSurfaceWeathering";
import { createCanfrancAshlarArchivolt } from "./canfrancRealismGeometry";

/**
 * Canfranc, pre-hotel adaptation. Architectural openings are true voids in
 * the masonry: the old implementation put glass on a continuous opaque wall.
 * The site-plan's 241 m Z axis and central hall passage remain unchanged.
 */
export function CanfrancStationArchitecture() {
  const asset = useMemo(() => {
    const materials = {
      stone: new THREE.MeshStandardMaterial({ color: "#a99f8e", roughness: .95 }),
      plinth: new THREE.MeshStandardMaterial({ color: "#867c6e", roughness: .97 }),
      trim: new THREE.MeshStandardMaterial({ color: "#c9bda7", roughness: .91 }),
      slate: new THREE.MeshStandardMaterial({ color: "#333d43", roughness: .91, metalness: .05 }),
      zinc: new THREE.MeshStandardMaterial({ color: "#4b605e", roughness: .77, metalness: .28 }),
      glazing: new THREE.MeshStandardMaterial({ color: "#34464b", roughness: .49, metalness: .08, transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide }),
      iron: new THREE.MeshStandardMaterial({ color: "#252e2e", roughness: .69, metalness: .53 }),
      void: new THREE.MeshStandardMaterial({ color: "#151a1b", roughness: .99 }),
      wood: new THREE.MeshStandardMaterial({ color: "#4d433a", roughness: .98, side: THREE.DoubleSide }),
      clock: new THREE.MeshStandardMaterial({ color: "#ddd3bd", roughness: .58 }),
    };
    // One deterministic, shared mineral atlas: detail is world-projected rather
    // than restarting on every instanced wall box or stretching over a roof.
    const surfaceAtlas = createCanfrancSurfaceAtlas();
    applyCanfrancSurfaceWeathering(materials.stone, surfaceAtlas, "masonry");
    applyCanfrancSurfaceWeathering(materials.plinth, surfaceAtlas, "foundation");
    applyCanfrancSurfaceWeathering(materials.trim, surfaceAtlas, "cutstone");
    applyCanfrancSurfaceWeathering(materials.slate, surfaceAtlas, "slate");
    applyCanfrancSurfaceWeathering(materials.zinc, surfaceAtlas, "zinc");

    const boxes: Record<string, CanfrancBox[]> = {
      stone: [], plinth: [], trim: [], zinc: [], glazing: [], iron: [], void: [], wood: [],
    };
    const put = (kind: string, ...values: CanfrancBox[]) => boxes[kind].push(...values);
    const face = (x: number, y: number, z: number, h: number, d: number, material = "stone") => {
      put(material, [x,y,z,.63,h,d]);
    };
    const archTransforms: CanfrancBox[] = [];
    const arch = createCanfrancAshlarArchivolt(.14, .32, 17);
    const lunetteArch = createCanfrancAshlarArchivolt(.11, .18, 19);
    const lunetteGlass = createCanfrancLunetteGlass();
    const upperWindowGlass = createCanfrancLunetteGlass(2.0);
    // The ground doors also need a semicircular head, otherwise rectangular
    // glazing pierces the very masonry that is supposed to frame the arch.
    const groundArchGlass = createCanfrancLunetteGlass(2.09);
    const groundGlassPanes: CanfrancBox[] = [];
    const groundBoardPanes: CanfrancBox[] = [];
    const downpipes: CanfrancBox[] = [];
    const roofGutters: CanfrancBox[] = [];
    const roofGutterGeometry = new THREE.CylinderGeometry(1,1,1,12);
    const downpipeGeometry = new THREE.CylinderGeometry(1, 1, 1, 10);
    const lunetteTrims: CanfrancBox[] = [];
    const lunettePanes: CanfrancBox[] = [];
    const upperArchPanes: CanfrancBox[] = [];
    const upperArchivolts: CanfrancBox[] = [];
    const groundSpandrels: CanfrancBox[] = [];
    const upperSpandrels: CanfrancBox[] = [];
    const centralPortalSpandrels: CanfrancBox[] = [];
    const centralLunetteSpandrels: CanfrancBox[] = [];
    const archFillGeometries = {
      ground: createCanfrancArchSpandrel(1.25, 1.25),
      upper: createCanfrancArchSpandrel(1.02, 1.04),
      central: createCanfrancArchSpandrel(1.65, 1.67),
      lunette: createCanfrancArchSpandrel(2.22, 11.825 - 9.34),
    };
    const dormerShells = {
      west: createCanfrancDormer(-1), east: createCanfrancDormer(1),
    };
    const dormers: Record<"west" | "east", CanfrancBox[]> = { west: [], east: [] };

    /** A masonry bay with actual air behind a ground arch and upper window. */
    function wingBay(x: number, z: number, bayWidth: number, side: number, n: number, hasDormer = true) {
      const wallX = x; const front = x + side * .34;
      const doorR = 1.25, spring = 3.42, crown = spring + doorR;
      const windowHalf = 1.02;
      const pierWidth = (bayWidth - 2 * doorR) * .5;
      const shortPierWidth = (bayWidth - 2 * windowHalf) * .5;
      // Upper and intermediate spandrels carry real wall loads between voids.
      face(wallX,.085,z,.17,bayWidth);
      face(wallX,5.74,z,2.14,bayWidth);
      face(wallX,10.78,z,1.94,bayWidth);
      for (const sign of [-1,1]) {
        face(wallX,2.36,z + sign*(doorR+pierWidth/2),4.62,pierWidth+.025);
        face(wallX,8.30,z + sign*(windowHalf+shortPierWidth/2),3.00,shortPierWidth+.025);
      }
      // Real continuous intrados and stone soffit, with no stair-stepped boxes.
      groundSpandrels.push([wallX, spring, z, 1, 1, 1]);
      archTransforms.push([front, spring, z,doorR,doorR,doorR]);
      put("trim", [front+side*.08,4.92,z,.28,.19,2.95],
        [front+side*.09,6.82,z,.24,.19,2.51],
        [front+side*.1,9.88,z,.24,.2,2.46],
        [front+side*.11,7.02,z-windowHalf,.22,3.0,.18],
        [front+side*.11,7.02,z+windowHalf,.22,3.0,.18]);
      // A cut-STONE arched upper window, not rectangular glass beneath a
      // decorative arch. The lintel masonry is filled around a circular head.
      const upperSpring = 8.77;
      const archRadius = 1.02;
      const archCrown = upperSpring + archRadius;
      upperSpandrels.push([x, upperSpring, z, 1, 1, 1]);
      upperArchivolts.push([front,upperSpring,z,1,archRadius,archRadius]);
      upperArchPanes.push([x+side*.16,upperSpring,z,1,archRadius,archRadius]);
      put("void",[x-side*.66,8.27,z,.07,2.84,1.95]);
      for (const dz of [-.64, 0, .64]) {
        const top = upperSpring + Math.sqrt(Math.max(0,archRadius*archRadius-dz*dz));
        const bottom = 6.85;
        put("iron",[front+side*.055,(top+bottom)/2,z+dz,.085,top-bottom,.065]);
      }
      put("iron",[front+side*.07,8.01,z,.075,.075,1.88]);
      // The majority of the historic ground arches contain recessed doors or glass,
      // while a few are empty/boarded. Nothing is pasted onto a solid wall.
      const enclosed = n % 7 !== 3;
      if(enclosed) {
        // The inset backing runs up to the arch crown. A square black box
        // ending a metre below the opening was visible through the head.
        // Set backing substantially behind the inset opening, not directly
        // against the glass like a black sticker on an opaque masonry box.
        put("void",[x-side*.67,2.72,z,.07,3.86,2.38]);
        const pane: CanfrancBox = [x+side*.09,spring,z,1,doorR,doorR];
        if(n%11===0) {
          groundBoardPanes.push(pane);
          // Timber battens follow the doorway rather than crossing masonry.
          for(const dz of [-.70,0,.70]) put("wood",[front+side*.12,2.05,z+dz,.085,2.52,.12]);
          put("wood",[front+side*.13,2.25,z,.10,.12,2.28]);
        } else {
          groundGlassPanes.push(pane);
          put("iron",[front+side*.075,2.06,z,.09,2.60,.07]);
          for (const dz of [-.76,.76]) {
            const archH=spring+Math.sqrt(Math.max(0,doorR*doorR-dz*dz));
            const bottom=.81;
            put("iron",[front+side*.09,(bottom+archH)*.5,z+dz,.07,archH-bottom,.065]);
          }
          put("iron",[front+side*.10,3.32,z,.075,.085,2.31]);
        }
      }
      // V7: the ring itself is built from individually jointed three-dimensional
      // stone voussoirs. Remove the former four floating rectangular "keystones".
      // The archivolt geometry and its masonry intrados now share the spring.
      // A clear load path: ashlar jambs, sill drip and short pilaster courses.
      // Detail is instanced rather than spawning separate meshes per stone.
      for (const flank of [-1, 1]) {
        const edgeZ = z + flank * (bayWidth / 2 - .16);
        for (let y = .43; y < 11.45; y += .76) {
          if (y > 4.70 && y < 5.7) continue;
          put("trim",[front+side*.055,y,edgeZ,.22,.24,.34]);
        }
      }
      // Real projecting sills shed rain clear of both the wall and the glazing.
      put("trim",[front+side*.15,6.79,z,.37,.135,2.35]);
      // Recessed masonry spandrels now carry a restrained window lintel.
      // Only selected closed bays are boarded, glazed or partially shuttered,
      // never a continuous uninterrupted identical glass pattern.
      if (enclosed && n % 17 === 6) {
        put("wood", [front+side*.20,2.45,z+.88,.055,2.8,.55,0,side*.15]);
        put("wood", [front+side*.21,2.45,z-.88,.055,2.8,.55,0,-side*.15]);
      }
      // A gutter and downpipe move roof runoff to the apron instead of
      // creating floating vertical decorations unrelated to the eaves.
      if (n % 4 === 0) {
        const drainZ = z + bayWidth / 2 - .29;
        // Circular cast-zinc fall pipes, seated shoes and upper swan necks;
        // vertical square wall bars read as fake pilasters at this scale.
        downpipes.push([front+side*.23,5.73,drainZ,.073,11.15,.073]);
        downpipes.push([front+side*.13,11.36,drainZ,.065,.52,.065,0,0,-side*.42]);
        put("zinc",[front+side*.26,.115,drainZ,.24,.23,.23]);
        put("zinc",[front+side*.28,.08,drainZ,.28,.08,.34]);
      }
      // Physically modelled gabled dormer: the main roof has a matching
      // aperture, and the roof/side cheeks are real faces rather than boxes
      // shoved through a continuous slate surface.
      if (hasDormer) {
        const name = side < 0 ? "west" : "east";
        dormers[name].push([0, 0, z, 1, 1, 1]);
        const forward = side * 6.064;
        put("void", [forward-side*.085,13.17,z,.09,1.42,1.22]);
        put("glazing", [forward,13.18,z,.055,1.40,1.22]);
        put("zinc", [forward+side*.035,12.42,z,.16,.16,1.48],
          [forward+side*.04,13.22,z-.69,.12,1.79,.13],
          [forward+side*.04,13.22,z+.69,.12,1.79,.13]);
        put("iron", [forward+side*.07,13.18,z,.065,1.34,.07]);
      }
    }

    // Seven historically composed masses: central pavilion, paired galleries,
    // paired INTERMEDIATE pavilions, terminal pavilions. The previous five-
    // body roof outline missed the intermediate pavilion silhouettes entirely.
    // Continuous foundation spans below both sections without moving the
    // 241-m ground plan or any investigation anchors.
    const galleryLength = 66;
    const galleryCount = 13;
    const pavilionLength = 13.5;
    // Foundation slabs are laid as rings around the two sunken stair wells.
    // Previously each was one continuous slab whose top sat at floor level,
    // so both flights rose into a stone soffit and the wells read as solid.
    // The compact east-side vestibule stair is the only opening in the hall
    // foundation. Keep this ring aligned with the plan so the slab cannot
    // reappear beneath the shortened flight.
    const HALL_STAIR_HOLE = { x0: 2.51, x1: 5.19, z0: -12.22, z1: -6.76 };
    const NORTH_STAIR_HOLE = { x0: 3.6, x1: 5.5, z0: -68.1, z1: -62.4 };
    const foundationRing = (
      x0: number, x1: number, z0: number, z1: number, y: number, h: number,
      hole?: { x0: number; x1: number; z0: number; z1: number },
    ) => {
      const hx0 = hole ? Math.max(x0, hole.x0) : x0;
      const hx1 = hole ? Math.min(x1, hole.x1) : x0;
      const hz0 = hole ? Math.max(z0, hole.z0) : z0;
      const hz1 = hole ? Math.min(z1, hole.z1) : z0;
      if (hx1 <= hx0 || hz1 <= hz0) {
        put("stone", [(x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, h, z1 - z0]);
        return;
      }
      if (hz0 > z0) put("stone", [(x0 + x1) / 2, y, (z0 + hz0) / 2, x1 - x0, h, hz0 - z0]);
      if (hz1 < z1) put("stone", [(x0 + x1) / 2, y, (hz1 + z1) / 2, x1 - x0, h, z1 - hz1]);
      if (hx0 > x0) put("stone", [(x0 + hx0) / 2, y, (hz0 + hz1) / 2, hx0 - x0, h, hz1 - hz0]);
      if (hx1 < x1) put("stone", [(hx1 + x1) / 2, y, (hz0 + hz1) / 2, x1 - hx1, h, hz1 - hz0]);
    };
    for (const direction of [-1, 1]) {
      const galleryStart = direction < 0 ? -82 : 16;
      const galleryCenter = direction * 49;
      const intermediateStart = direction < 0 ? -95.5 : 82;
      const intermediateCenter = direction * 88.75;
      foundationRing(
        -5.775, 5.775,
        direction * 55.75 - 39.75, direction * 55.75 + 39.75,
        -.09, .18,
        direction < 0 ? NORTH_STAIR_HOLE : undefined,
      );
      for (const side of [-1, 1]) {
        const x = side * 5.77;
        put("trim", [x, 11.67, galleryCenter, 1.04, .48, galleryLength],
          [x, 6.27, galleryCenter, .86, .21, galleryLength],
          [x, .13, galleryCenter, .89, .14, galleryLength]);
        put("plinth", [x, .10, galleryCenter, .90, .20, galleryLength]);
        const galleryW = galleryLength / galleryCount;
        for (let i = 0; i < galleryCount; i++) {
          wingBay(x, galleryStart + (i + .5) * galleryW, galleryW, side, i + (direction > 0 ? 40 : 0));
        }
        // Intermediate pavilion projects from the gallery elevation without
        // obscuring its doors. Its raised hipped roof is independent.
        const facade = side * 6.18;
        put("trim", [facade, 11.83, intermediateCenter, 1.05, .41, pavilionLength],
          [facade, 6.34, intermediateCenter, .99, .28, pavilionLength],
          [facade, .20, intermediateCenter, 1.02, .27, pavilionLength]);
        put("plinth", [facade, .23, intermediateCenter, .99, .46, pavilionLength]);
        for (let i = 0; i < 3; i++) {
          wingBay(facade, intermediateStart + (i + .5) * (pavilionLength / 3), pavilionLength / 3,
            side, 100 + i, false);
        }
        // Corner quoining and wing-to-pavilion construction seam, rather than
        // bare boxes meeting with a floating cornice.
        for (const z of [intermediateCenter - pavilionLength / 2 + .36, intermediateCenter + pavilionLength / 2 - .36]) {
          for (let y = .65; y < 11.25; y += .82) {
            put("trim", [facade + side * .37, y, z, .32, .38, .48]);
          }
        }
      }
      // Straight masonry returns at the gallery/pavilion offsets. Without
      // these the 0.4m projecting intermediate facade left two open slots
      // at every construction joint, visible from the passenger platform.
      for (const side of [-1,1]) {
        const joinZ = direction * 82;
        put("stone", [side*5.99,3.18,joinZ,.80,6.36,.43]);
        put("stone", [side*5.99,9.38,joinZ,.80,5.9,.43]);
        put("trim",[side*6.10,6.40,joinZ,.92,.27,.49]);
      }
    }
    // Central pavilion: one foundation ring, not the two coincident slabs V2
    // generated (which could cause depth fighting in the vestibule).
    foundationRing(-6, 6, -16, 16, -.08, .16, HALL_STAIR_HOLE);
    // Three punched portals on each façade; keep the central crossing open.
    for(const side of [-1,1]) {
      const x=side*6.25, front=x+side*.38;
      for(const z of [-12.825,-4,4,12.825]) {
        // Each pier terminates precisely at an arch spring, leaving an actual
        // 3.30m opening, not a rectangular gap interrupted by masonry.
        const width=Math.abs(z)>10 ? 6.35 : 4.70;
        face(x,2.68,z,5.36,width);
      }
      face(x,6.17,0,2.0,32);
      face(x,12.35,0,1.05,32);
      // Tall arched clerestory lunettes. The masonry follows the real curved
      // intrados above each pane instead of being a painted-on rectangle.
      for (const z of [-8, 0, 8]) {
        const radius = 2.22;
        const spring = 9.34;
        const ceiling = 11.825;
        const w = radius * 2;
        for (const sign of [-1, 1]) {
          face(x, 9.49, z + sign * (w/2 + .89), 4.69, 1.78);
        }
        centralLunetteSpandrels.push([x, spring, z, 1, 1, 1]);
        lunetteTrims.push([front, spring, z, 1, radius, radius]);
        lunettePanes.push([x + side * .22, spring, z, 1, radius, radius]);
        // Mullions remain within the pane, stopping at the spring line.
        for (const dz of [-1.05, 0, 1.05]) {
          const h = 1.94 + Math.sqrt(Math.max(0, radius*radius - dz*dz));
          put("iron", [front + side * .08, 7.40 + h/2, z + dz, .075, h, .065]);
        }
        put("trim", [front + side * .08, 7.39, z, .20, .16, 4.52]);
      }
      // Without these two load-bearing terminal piers, the V2 upper storey
      // had approximately 4-m-wide completely open slots at both ends.
      for (const z of [-14.04,14.04]) face(x,9.49,z,4.69,3.92);
      // Portal shoulders, genuine curved arch clearance below masonry.
      for(const z of [-8,0,8]) {
        const r=1.65, spring=3.5, cap=spring+r;
        archTransforms.push([front,spring,z,r,r,r]);
        centralPortalSpandrels.push([x, spring, z, 1, 1, 1]);
        for(const s of [-1,1]) put("trim",[front,1.78,z+s*1.76,.42,3.48,.32]);
        // Park the historic doors OPEN against their masonry jambs; the
        // arrival axis at Z=+8 and the central crossing at Z=0 must remain
        // genuinely traversable, not appear open while a solid leaf blocks it.
        if(z!==0) for(const flank of [-1,1]) {
          put("wood",[x-side*.22,1.61,z+flank*1.48,.13,3.18,.40,0,flank*.18]);
          put("iron",[x-side*.12,1.62,z+flank*1.72,.08,3.15,.10]);
        }
      }
      // Main façade's paired ashlar archivolts are carried by thick jambs.
      // The two centre portals stay clear at walking height.
      for (const portalZ of [-8,0,8]) {
        for (const flank of [-1,1]) {
          const jointZ = portalZ + flank * 1.83;
          for(let y=.38;y<3.42;y+=.53) {
            put("trim",[front+side*.14,y,jointZ,.30,.20,.38]);
          }
        }
      }
      put("trim",[front,12.70,0,.62,.40,32.25],
        [front,6.82,0,.47,.28,32.25]);
      for(let z=-15.2;z<=15.2;z+=.86) put("trim",[front,12.28,z,.32,.23,.35]);
    }

    // Thin worn entry threshold stones are flush with the canonical camera
    // floor: no invisible 30cm stair is created by the visual-only renovation.
    for(const z of [-8,0,8]){
      put("plinth",[-7.14,.008,z,1.95,.035,3.15]);
      put("plinth",[6.84,.26,z,1.12,.055,3.15]);
      for (const flank of [-1,1]){
        put("trim",[-6.93,.058,z+flank*1.63,1.05,.10,.13]);
      }
    }

    // Central pavilion end gable junctions. These butt into the wing masonry;
    // the middle 4.4m passage stays open to the records room and south wing.
    for (const z of [-15.91, 15.91]) {
      put("stone", [-4.31, 3.46, z, 3.98, 6.92, .39],
        [4.31, 3.46, z, 3.98, 6.92, .39],
        [0, 6.12, z, 4.7, 2.15, .39]);
      put("trim", [-2.31, 2.24, z + (z < 0 ? -.24 : .24), .25, 4.48, .27],
        [2.31, 2.24, z + (z < 0 ? -.24 : .24), .25, 4.48, .27]);
      // Upper masonry infill follows the end gable and hides the roof seam.
      put("stone", [0, 10.19, z, 12.15, 6.0, .37]);
    }

    // Terminal pavilions have masonry walls with real window penetrations.
    for(const zc of [-108,108]) {
      put("stone",[0,-.08,zc,12.75,.16,24.95]);
      put("stone",[0,7,zc+(zc<0?-12.26:12.26),12.75,13.7,.49]);
      for (const side of [-1,1]) {
        const x=side*6.53;
        put("plinth",[x,.31,zc,.93,.62,24.98]);
        put("trim",[x,13.91,zc,1.06,.43,25.15], [x,6.40,zc,.94,.26,25.06]);
        const n=4, bayWidth=24.95/n, start=zc-12.475;
        for(let i=0;i<n;i++) {
          const z=start+(i+.5)*bayWidth;
          // Larger ground-floor window and matching upper-floor opening.
          const gap=3.3, pier=(bayWidth-gap)/2;
          for(const sign of [-1,1]) {
            face(x,3.12,z+sign*(gap/2+pier/2),5.92,pier+.02);
            face(x,10.21,z+sign*(gap/2+pier/2),5.78,pier+.02);
          }
          face(x,.45,z,.9,bayWidth);
          face(x,6.56,z,.96,bayWidth);
          face(x,13.45,z,.98,bayWidth);
          put("void",[x-side*.69,3.15,z,.06,4.8,gap-.2],
            [x-side*.69,10.18,z,.06,4.6,gap-.2]);
          put("glazing",[x+side*.14,3.14,z,.06,4.65,gap-.3],
            [x+side*.14,10.16,z,.06,4.44,gap-.3]);
          for(const sy of [3.15,10.16]) {
            put("trim",[x+side*.27,sy-2.48,z,.24,.22,gap+.3],
              [x+side*.27,sy+2.47,z,.24,.21,gap+.3]);
            put("iron",[x+side*.23,sy,z,.075,4.64,.07],
              [x+side*.23,sy,z,.075,.075,gap-.17]);
          }
        }
      }
      // Architecturally seated chimney bases intersect the roof; no giant pillars
      // floating on its slope.
      for(const s of [-1,1]) {
        put("plinth",[s*3.30,17.2,zc+7.1,.97,2.9,1.12]);
        put("trim",[s*3.30,18.72,zc+7.1,1.19,.20,1.35]);
      }
    }

    // Finite, physically seated roof cresting and slender wrought-iron
    // finials: the monumental caps acquire an architectural skyline without
    // introducing a separate draw-call forest of individual mesh objects.
    for(const centre of [0,-108,108]){
      const ridge=centre===0?19.35:19.0;
      const half=centre===0?10.4:7.0;
      put("zinc",[0,ridge+.075,centre,.15,.14,half*2]);
      for(let z=centre-half;z<=centre+half+.01;z+=1.3){
        put("iron",[0,ridge+.29,z,.075,.40,.075]);
      }
      for(const z of [centre-half,centre+half]){
        put("iron",[0,ridge+.70,z,.14,1.15,.14]);
        put("zinc",[0,ridge+1.35,z,.25,.15,.25]);
      }
    }
    // Rounded zinc gutter channels follow seven individual roof masses. The
    // old long, square bars looked like floating framing and were not drains.
    for (const [zc,length,y] of [[-49,66,11.55],[49,66,11.55],[-88.75,13.5,11.94],[88.75,13.5,11.94],[-108,25,14.06],[108,25,14.06],[0,32,12.78]]) {
      const x = Math.abs(zc)===108?6.76:Math.abs(zc)===88.75?6.78:Math.abs(zc)===49?6.15:6.61;
      for (const s of [-1,1]) roofGutters.push([s*x,y,zc,.085,length,.085,Math.PI/2,0,0]);
    }
    const pedimentShape = new THREE.Shape();
    pedimentShape.moveTo(-6.55, 0);
    pedimentShape.lineTo(0, 1.52);
    pedimentShape.lineTo(6.55, 0);
    pedimentShape.closePath();
    // True projecting stone tympanum with thickness and returned, bevelled
    // edges. V3's unthickened ShapeGeometry looked like a cardboard triangle.
    const pediment = new THREE.ExtrudeGeometry(pedimentShape, {
      depth: .20, bevelEnabled: true, bevelThickness: .035,
      bevelSize: .035, bevelSegments: 2, curveSegments: 3,
    });
    for(const direction of [-1,1]) for(const side of [-1,1]){
      const z=direction*88.75;
      const x=side*7.04;
      const roofPitch=Math.atan2(1.52,6.55);
      put("trim",[x,12.77,z-3.275,.34,.19,6.73,-roofPitch]);
      put("trim",[x,12.77,z+3.275,.34,.19,6.73, roofPitch]);
      put("trim",[x,12.01,z,.40,.22,13.2]);
      // Keystone at the crest is seated in the pediment, not floating over it.
      put("trim",[x,13.53,z,.38,.31,.46]);
    }
    const roofs=[
      createCanfrancWingRoofWithDormers(-49, galleryLength, galleryCount),
      createCanfrancWingRoofWithDormers(49, galleryLength, galleryCount),
      createCanfrancRoof(13.4, pavilionLength, 11.90, 16.45, -88.75, true),
      createCanfrancRoof(13.4, pavilionLength, 11.90, 16.45, 88.75, true),
      createCanfrancRoof(13.4,32,12.75,19.35,0,true),
      createCanfrancRoof(13.6,25,14.0,19.0,-108,true),
      createCanfrancRoof(13.6,25,14.0,19.0,108,true),
    ];
    return { materials,surfaceAtlas,boxes,arch,archTransforms,roofGutters,roofGutterGeometry,groundArchGlass,groundGlassPanes,groundBoardPanes,downpipes,downpipeGeometry,roofs, dormerShells, dormers, lunetteArch, lunetteGlass, upperWindowGlass, upperArchPanes, upperArchivolts, lunetteTrims, lunettePanes, pediment, archFillGeometries, groundSpandrels, upperSpandrels, centralPortalSpandrels, centralLunetteSpandrels };
  },[]);
  useEffect(()=>()=>{
    Object.values(asset.materials).forEach(m=>m.dispose());
    asset.surfaceAtlas.dispose();
    asset.roofs.forEach(g=>g.dispose());asset.arch.dispose();
    Object.values(asset.archFillGeometries).forEach(g => g.dispose());
    asset.lunetteArch.dispose();asset.lunetteGlass.dispose();asset.upperWindowGlass.dispose();asset.groundArchGlass.dispose();asset.downpipeGeometry.dispose();asset.roofGutterGeometry.dispose();asset.pediment.dispose();
    for (const side of ["west", "east"] as const) {
      asset.dormerShells[side].stone.dispose();
      asset.dormerShells[side].cheeks.dispose();
      asset.dormerShells[side].roof.dispose();
    }
  },[asset]);
  return <group name="canfranc-seven-part-masonry-building">
    <CanfrancBatchedBoxes name="real-masonry-spandrels-and-piers" boxes={asset.boxes.stone} material={asset.materials.stone} castShadow />
    <CanfrancBatchedBoxes name="ground-ashlar-courses" boxes={asset.boxes.plinth} material={asset.materials.plinth} castShadow />
    <CanfrancBatchedBoxes name="cut-stone-cornice-architrave" boxes={asset.boxes.trim} material={asset.materials.trim} castShadow />
    <CanfrancBatchedBoxes name="openings-interior-shadow-backs" boxes={asset.boxes.void} material={asset.materials.void} />
    <CanfrancBatchedBoxes name="genuine-bay-windows" boxes={asset.boxes.glazing} material={asset.materials.glazing} />
    <CanfrancBatchedBoxes name="zinc-dormer-casings-and-drainage" boxes={asset.boxes.zinc} material={asset.materials.zinc} castShadow />
    <CanfrancBatchedBoxes name="window-mullions" boxes={asset.boxes.iron} material={asset.materials.iron} />
    <CanfrancBatchedBoxes name="selective-weathered-timber-doors" boxes={asset.boxes.wood} material={asset.materials.wood} />
    {/* Continuous solid ashlar above a curved void, with recessed curved soffits. */}
    <CanfrancBatchedShapes name="true-curved-ground-arch-masonry" geometry={asset.archFillGeometries.ground} transforms={asset.groundSpandrels} material={asset.materials.stone} castShadow />
    <CanfrancBatchedShapes name="true-curved-upper-window-masonry" geometry={asset.archFillGeometries.upper} transforms={asset.upperSpandrels} material={asset.materials.stone} castShadow />
    <CanfrancBatchedShapes name="true-curved-pavilion-portal-masonry" geometry={asset.archFillGeometries.central} transforms={asset.centralPortalSpandrels} material={asset.materials.stone} castShadow />
    <CanfrancBatchedShapes name="true-curved-pavilion-clerestory-masonry" geometry={asset.archFillGeometries.lunette} transforms={asset.centralLunetteSpandrels} material={asset.materials.stone} castShadow />
    <CanfrancBatchedShapes name="semicircular-arched-stone-reveals" geometry={asset.arch} transforms={asset.archTransforms} material={asset.materials.trim} castShadow />
    <CanfrancBatchedShapes name="arched-ground-door-glazing-with-real-heads" geometry={asset.groundArchGlass} transforms={asset.groundGlassPanes} material={asset.materials.glazing} />
    <CanfrancBatchedShapes name="historic-timber-boarded-arches" geometry={asset.groundArchGlass} transforms={asset.groundBoardPanes} material={asset.materials.wood} />
    <CanfrancBatchedShapes name="round-zinc-rainwater-downpipes" geometry={asset.downpipeGeometry} transforms={asset.downpipes} material={asset.materials.zinc} />
    <CanfrancBatchedShapes name="profiled-zinc-eaves-gutter-channels" geometry={asset.roofGutterGeometry} transforms={asset.roofGutters} material={asset.materials.zinc} />
    <CanfrancBatchedShapes name="curved-upper-gallery-window-panes" geometry={asset.upperWindowGlass} transforms={asset.upperArchPanes} material={asset.materials.glazing} />
    <CanfrancBatchedShapes name="cut-stone-upper-gallery-archivolts" geometry={asset.lunetteArch} transforms={asset.upperArchivolts} material={asset.materials.trim} castShadow />
    <CanfrancBatchedShapes name="curved-real-lunette-window-panes" geometry={asset.lunetteGlass} transforms={asset.lunettePanes} material={asset.materials.glazing} />
    <CanfrancBatchedShapes name="carved-lunette-window-archivolts" geometry={asset.lunetteArch} transforms={asset.lunetteTrims} material={asset.materials.trim} castShadow />
    {(["west", "east"] as const).map((side) => (
      <group key={side} name={`${side}-true-roof-dormers`}>
        <CanfrancBatchedShapes name="dormer-cut-stone-fronts" geometry={asset.dormerShells[side].stone} transforms={asset.dormers[side]} material={asset.materials.trim} castShadow />
        <CanfrancBatchedShapes name="dormer-weathered-zinc-side-cheeks" geometry={asset.dormerShells[side].cheeks} transforms={asset.dormers[side]} material={asset.materials.slate} castShadow />
        <CanfrancBatchedShapes name="dormer-folded-zinc-roof" geometry={asset.dormerShells[side].roof} transforms={asset.dormers[side]} material={asset.materials.zinc} castShadow />
      </group>
    ))}
    {[-88.75, 88.75].flatMap((z) => ([-1, 1] as const).map((side) => (
      <mesh key={`${z}:${side}`} name="intermediate-pavilion-stone-pediment"
        position={[side * 6.94, 12.03, z]} rotation={[0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
        geometry={asset.pediment} material={asset.materials.trim} castShadow />
    )))}
    {asset.roofs.map((g,i)=><mesh key={i} name={`sectional-mansard-roof-${i}`} geometry={g} material={asset.materials.slate} castShadow receiveShadow />)}
    {[-1,1].map(side=><group key={side} name={side<0?"west-facing-station-clock":"platform-facing-station-clock"}>
      <mesh position={[side*6.90,15.25,0]} rotation={[0,0,Math.PI/2]} material={asset.materials.trim} castShadow>
        <cylinderGeometry args={[1.30,1.30,.42,48]} />
      </mesh>
      <mesh position={[side*7.18,15.25,0]} rotation={[0,0,Math.PI/2]} material={asset.materials.clock}><cylinderGeometry args={[1.09,1.09,.10,48]}/></mesh>
      <mesh position={[side*7.26,15.25,0]} rotation={[0,Math.PI/2,0]} material={asset.materials.iron}><torusGeometry args={[1.13,.085,8,48]}/></mesh>
      <mesh position={[side*7.31,15.40,0]} material={asset.materials.iron}><boxGeometry args={[.07,.66,.07]}/></mesh>
      <mesh position={[side*7.32,15.25,.23]} material={asset.materials.iron}><boxGeometry args={[.07,.07,.48]}/></mesh>
      {Array.from({length:12},(_,i)=>{
        const a=i*Math.PI/6;
        return <mesh key={i} position={[side*7.30,15.25+.88*Math.cos(a),.88*Math.sin(a)]} material={asset.materials.iron}>
          <boxGeometry args={[.055,.09,.09]}/>
        </mesh>;
      })}
    </group>)}
  </group>;
}
