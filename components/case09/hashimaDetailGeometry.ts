import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LIGHTHOUSE_BASE } from "./hashimaLighthousePlan";

function hashV(x: number, y: number, z: number, seed: number = 0): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.3 + seed * 97.1) * 43758.5453;
  return s - Math.floor(s);
}

function revolve(profile: ([number, number] | number[])[], segments: number = 16): THREE.BufferGeometry {
  const points = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const geometry = new THREE.LatheGeometry(points, segments);
  return geometry;
}

function parts(...geos: THREE.BufferGeometry[]) {
    return mergeGeometries(geos.filter(Boolean), false) as THREE.BufferGeometry;
}

function boxAt(w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return g;
}

function rodAt(radius: number, len: number, x: number, y: number, z: number, axis: "x" | "y" | "z") {
    const g = new THREE.CylinderGeometry(radius, radius, len, 8);
    if (axis === "x") g.rotateZ(Math.PI / 2);
    if (axis === "z") g.rotateX(Math.PI / 2);
    g.translate(x, y, z);
    return g;
}

/**
 * Hizen Hashima Lighthouse, 1998 FRP replacement (white cylinder, small
 * navigation lantern, 3.5 m maintenance gallery, seaward climbing ladder and
 * attached equipment shelter). Local y = 0 is the top of the masonry plinth.
 * Dimensions are shared with collision and tests via hashimaLighthousePlan.
 */
export function createLighthouseGeometries() {
    const white: THREE.BufferGeometry[] = [];
    const dark: THREE.BufferGeometry[] = [];
    const glass: THREE.BufferGeometry[] = [];
    const panels: THREE.BufferGeometry[] = [];
    const steel: THREE.BufferGeometry[] = [];
    const optic: THREE.BufferGeometry[] = [];

    // --- Shaft: near-cylindrical FRP barrel, 2.36 m at the plinth, 2.10 m under
    // the gallery. Moulded joint bands are slightly proud of the barrel.
    const shaftProfile: [number, number][] = [
        [1.2, 0.0],
        [1.19, 0.1],
        [1.15, 0.45],
        [1.13, 1.4],
        [1.11, 4.0],
        [1.1, 7.0],
        [1.08, 9.2],
        [1.06, 9.55],
        [1.05, 9.66],
    ];
    white.push(revolve(shaftProfile, 40));
    for (const seamY of [2.55, 5.15, 7.55]) {
        const band = new THREE.CylinderGeometry(1.118, 1.118, 0.045, 40, 1, true);
        band.translate(0, seamY, 0);
        white.push(band);
    }
    // Cast base fillet where the barrel meets the plinth.
    white.push(revolve([[1.3, 0.0], [1.24, 0.07], [1.2, 0.18], [1.18, 0.3]], 40));

    // --- Gallery: corbelled underside, 3.52 m deck ring with a drip lip.
    white.push(revolve([
        [1.06, 9.2],
        [1.2, 9.3],
        [1.5, 9.42],
        [1.72, 9.54],
        [1.78, 9.62],
        [1.78, 9.75],
        [1.74, 9.79],
    ], 40));
    const deckTop = new THREE.RingGeometry(0.7, 1.76, 40);
    deckTop.rotateX(-Math.PI / 2);
    deckTop.translate(0, 9.79, 0);
    white.push(deckTop);
    const deckUnder = new THREE.RingGeometry(0.7, 1.76, 40);
    deckUnder.rotateX(Math.PI / 2);
    deckUnder.translate(0, 9.63, 0);
    white.push(deckUnder);
    const deckRim = new THREE.CylinderGeometry(1.76, 1.76, 0.16, 40, 1, true);
    deckRim.translate(0, 9.71, 0);
    white.push(deckRim);

    // 20 cast corbels under the deck edge.
    for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        white.push(boxAt(0.13, 0.26, 0.09, Math.cos(a) * 1.52, 9.48, Math.sin(a) * 1.52, -a));
    }

    // --- Guard rail: top and mid tube, kick plate and posts, broken at the
    // ladder on the seaward face. 1.72 m radius, 1.05 m above the deck.
    const gap = 0.42 / 1.72; // half-angle of the ladder opening
    const railStart = -Math.PI / 2 + gap;
    for (const [y, radius, tube] of [[10.82, 1.72, 0.03], [10.36, 1.72, 0.02], [9.93, 1.7, 0.016]] as const) {
        const rail = new THREE.TorusGeometry(radius, tube, 6, 56, Math.PI * 2 - gap * 2);
        rail.rotateX(Math.PI / 2);
        rail.rotateY(Math.PI / 2 - gap);
        rail.translate(0, y, 0);
        dark.push(rail);
    }
    for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        // Leave the ladder bay open (opening centred on -z).
        const off = Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2));
        if (Math.abs(off) < gap + 0.05) continue;
        const x = Math.cos(a) * 1.72;
        const z = Math.sin(a) * 1.72;
        dark.push(rodAt(0.028, 1.02, x, 10.32, z, "y"));
        dark.push(boxAt(0.14, 0.035, 0.14, x, 9.83, z, -a));
    }
    // Rail gate: two short posts and a hinged bar at the ladder opening.
    dark.push(rodAt(0.026, 1.0, -0.42, 10.32, -1.7, "y"));
    dark.push(rodAt(0.026, 1.0, 0.42, 10.32, -1.7, "y"));

    // --- Upper drum carrying the lantern above the gallery.
    white.push(revolve([
        [0.7, 9.79],
        [0.68, 9.87],
        [0.58, 9.98],
        [0.56, 10.9],
        [0.57, 11.2],
        [0.6, 11.25],
    ], 32));

    // --- Lantern: cast base ring, white-framed glazing drum, shallow white roof.
    dark.push(revolve([[0.6, 11.25], [0.76, 11.28], [0.78, 11.38], [0.72, 11.43], [0.6, 11.43]], 32));
    const glaze = new THREE.CylinderGeometry(0.578, 0.578, 0.75, 24, 1, true);
    glaze.translate(0, 11.805, 0);
    glass.push(glaze);
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        dark.push(boxAt(0.05, 0.75, 0.05, Math.cos(a) * 0.578, 11.805, Math.sin(a) * 0.578, -a));
    }
    const lanternSill = new THREE.RingGeometry(0.5, 0.585, 24);
    lanternSill.rotateX(-Math.PI / 2);
    lanternSill.translate(0, 11.44, 0);
    dark.push(lanternSill);
    dark.push(revolve([[0.6, 12.18], [0.68, 12.21], [0.7, 12.29], [0.64, 12.33], [0.56, 12.33]], 32));
    // White roof shell with a shallow shoulder and a heavy cast rim.
    white.push(revolve([
        [0.66, 12.3],
        [0.64, 12.5],
        [0.58, 12.68],
        [0.44, 12.83],
        [0.24, 12.92],
        [0.12, 12.95],
    ], 32));
    dark.push(revolve([[0.66, 12.28], [0.68, 12.32], [0.655, 12.4], [0.63, 12.4]], 32));
    // Vent ball and lightning rod.
    const vent = new THREE.SphereGeometry(0.105, 10, 7);
    vent.translate(0, 13.0, 0);
    dark.push(vent);
    dark.push(rodAt(0.022, 0.72, 0, 13.36, 0, "y"));
    dark.push(rodAt(0.014, 0.3, 0, 13.78, 0, "y"));

    // --- Optic: small sealed-beam/flasher unit on a cast pedestal (not a
    // Fresnel room). Visible through the glazing from the gallery.
    optic.push(rodAt(0.3, 0.16, 0, 11.5, 0, "y"));
    optic.push(rodAt(0.27, 0.5, 0, 11.8, 0, "y"));
    optic.push(rodAt(0.31, 0.05, 0, 12.06, 0, "y"));
    const lens = new THREE.SphereGeometry(0.105, 12, 8);
    lens.translate(0, 11.86, 0.18);
    optic.push(lens);

    // --- Equipment shelter: white FRP cabin on its own pad against the +x face,
    // with a recessed door, vent grille and conduit into the tower.
    const shelter = (() => {
        const out: THREE.BufferGeometry[] = [];
        const cx = 2.1;
        const cz = 0;
        const y0 = -0.92;
        out.push(boxAt(2.62, 0.34, 2.42, cx, y0 + 0.17, cz));
        out.push(boxAt(2.4, 2.1, 2.2, cx, y0 + 1.37, cz));
        // Chamfered top and drip slab.
        out.push(boxAt(2.28, 0.16, 2.08, cx, y0 + 2.5, cz));
        out.push(boxAt(2.52, 0.1, 2.32, cx, y0 + 2.62, cz));
        // Corner pilasters.
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            out.push(boxAt(0.1, 2.3, 0.1, cx + sx * 1.16, y0 + 1.24, cz + sz * 1.06));
        }
        return out;
    })();
    white.push(...shelter);
    // Shelter door: 0.92 x 2.0 on the +x face, recessed with a frame.
    const doorX = LIGHTHOUSE_BASE.x + 3.3;
    const doorCx = doorX - LIGHTHOUSE_BASE.x;
    dark.push(boxAt(0.06, 2.12, 1.06, doorCx - 0.03, -0.92 + 1.06, 0));
    white.push(boxAt(0.05, 1.98, 0.92, doorCx + 0.01, -0.92 + 1.02, 0));
    // Vent grille above the shelter door.
    for (let i = 0; i < 5; i++) {
        dark.push(boxAt(0.04, 0.03, 0.62, doorCx + 0.03, -0.92 + 2.24 + i * 0.055, 0));
    }
    // Conduit from shelter to tower, cable tray and meter box.
    dark.push(rodAt(0.04, 1.15, 1.62, 1.55, 1.12, "x"));
    dark.push(boxAt(0.26, 0.4, 0.14, 1.16, 1.6, 1.12));
    // Tower service door on the +x face, opening into the shelter.
    white.push(boxAt(0.05, 2.0, 0.92, 1.17, 1.3, 0));
    dark.push(boxAt(0.07, 2.1, 1.06, 1.16, 1.32, 0));
    dark.push(boxAt(0.1, 0.07, 0.1, 1.21, 1.18, 0.42));
    dark.push(rodAt(0.03, 0.22, 1.22, 1.24, 0.3, "x"));
    dark.push(boxAt(0.14, 0.06, 0.8, 1.17, 0.3, 0));
    // Grounding strap at the base.
    dark.push(boxAt(0.03, 1.5, 0.08, 1.12, 0.75, 0.92));

    // --- Seaward ladder: 0.48 m between rails, 0.30 m rungs, 0.24 m standoff
    // brackets, open safety bows, and grab rails above the deck.
    const ladderZ = -1.38;
    for (const sx of [-1, 1]) {
        steel.push(boxAt(0.055, 9.62, 0.05, sx * 0.24, 4.84, ladderZ));
        // Grab handles rising through the rail opening.
        steel.push(rodAt(0.026, 0.95, sx * 0.24, 10.15, ladderZ, "y"));
        steel.push(rodAt(0.024, 0.22, sx * 0.24, 10.6, ladderZ + 0.1, "z"));
    }
    const rungCount = Math.floor((9.45 - 0.15) / 0.3) + 1;
    for (let i = 0; i < rungCount; i++) {
        steel.push(rodAt(0.024, 0.52, 0, 0.15 + i * 0.3, ladderZ, "x"));
    }
    for (const by of [1.1, 2.6, 4.1, 5.6, 7.1, 8.6]) {
        for (const sx of [-1, 1]) {
            steel.push(boxAt(0.07, 0.07, 0.32, sx * 0.24, by, ladderZ + 0.16));
        }
    }
    // Open safety bows every 1.8 m, wrapping behind the climber.
    for (const by of [2.7, 4.5, 6.3, 8.1]) {
        const bow = new THREE.TorusGeometry(0.42, 0.022, 5, 14, Math.PI);
        bow.rotateX(Math.PI / 2);
        bow.rotateY(Math.PI);
        bow.translate(0, by, ladderZ);
        steel.push(bow);
        steel.push(rodAt(0.018, 0.62, 0, by, ladderZ + 0.06, "x"));
    }

    // --- Solar array on the gallery deck (2009 fit): two framed panels on a
    // low tilt frame, facing south.
    const panelFrame: THREE.BufferGeometry[] = [];
    for (const px of [-0.42, 0.42]) {
        const panel = boxAt(0.74, 0.03, 1.02, px, 9.98, 0.72, 0, 0.5);
        panels.push(panel);
        panelFrame.push(boxAt(0.8, 0.04, 0.06, px, 9.94, 1.22));
        panelFrame.push(boxAt(0.8, 0.04, 0.06, px, 9.86, 0.24));
    }
    panelFrame.push(boxAt(1.7, 0.05, 0.07, 0, 9.88, 0.24));
    panelFrame.push(boxAt(1.7, 0.05, 0.07, 0, 9.96, 1.22));
    steel.push(...panelFrame);
    // Battery locker beside the array.
    dark.push(boxAt(0.5, 0.45, 0.4, -0.55, 9.99, -0.5));

    return {
        white: parts(...white),
        dark: parts(...dark),
        glass: parts(...glass),
        panels: parts(...panels),
        steel: parts(...steel),
        optic: parts(...optic),
    };
}

export function createSiloGeometries() {
    // Duplicated heights give the string courses a hard cast edge instead of a
    // soft wrinkle under smooth normals.
    const body = revolve([
        [
            1.97,
            0.0
        ],
        [
            1.93,
            0.12
        ],
        [
            1.86,
            0.36
        ],
        [
            1.84,
            1.42
        ],
        [
            1.93,
            1.42
        ],
        [
            1.93,
            1.5
        ],
        [
            1.84,
            1.5
        ],
        [
            1.82,
            2.82
        ],
        [
            1.9,
            2.82
        ],
        [
            1.9,
            2.9
        ],
        [
            1.82,
            2.9
        ],
        [
            1.8,
            3.42
        ],
        [
            1.88,
            3.42
        ],
        [
            1.88,
            3.5
        ],
        [
            1.8,
            3.5
        ],
        [
            1.78,
            4.4
        ],
        [
            1.86,
            4.4
        ],
        [
            1.86,
            4.48
        ],
        [
            1.78,
            4.56
        ]
    ], 28);
    // Closed underside: an open lathe cap shows sky through the coping.
    const cap = revolve([
        [
            0.0,
            0.0
        ],
        [
            1.78,
            0.0
        ],
        [
            1.97,
            0.08
        ],
        [
            1.95,
            0.2
        ],
        [
            1.72,
            0.28
        ]
    ], 28);
    const inspectionHatch = new THREE.CylinderGeometry(0.3, 0.3, 0.18, 14);
    const dischargeChute = new THREE.CylinderGeometry(0.24, 0.28, 0.9, 12);
    return {
        body,
        cap,
        inspectionHatch,
        dischargeChute
    };
}

export function createPressureVesselGeometry() {
    const barrel = 5.9;
    // Shallow torispherical head: deep domes read as balloons at close range.
    const head = 0.34;
    const radius = 1.36;
    const profile = [
        [
            0,
            0
        ]
    ];
    const steps = 7;
    for(let i = 1; i <= steps; i++){
        const a = i / steps * (Math.PI / 2);
        profile.push([
            radius * Math.sin(a),
            head * (1 - Math.cos(a))
        ]);
    }
    profile.push([
        radius,
        head + barrel
    ]);
    for(let i = steps; i >= 1; i--){
        const a = i / steps * (Math.PI / 2);
        profile.push([
            radius * Math.sin(a),
            head + barrel + head * (1 - Math.cos(a))
        ]);
    }
    profile.push([
        0,
        barrel + head * 2
    ]);
    const geometry = revolve(profile, 24);
    geometry.translate(0, -(barrel + head * 2) / 2, 0);
    geometry.rotateZ(Math.PI / 2);
    geometry.computeVertexNormals();
    const manway = new THREE.CylinderGeometry(0.36, 0.36, 0.2, 16);
    const manwayRing = new THREE.TorusGeometry(0.4, 0.05, 5, 20);
    manwayRing.rotateX(Math.PI / 2);
    const nozzle = new THREE.CylinderGeometry(0.13, 0.15, 0.34, 10);
    const nozzleFlange = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10);
    const saddleBand = new THREE.TorusGeometry(1.4, 0.055, 4, 28, Math.PI);
    saddleBand.rotateY(Math.PI / 2);
    // Circumferential stiffener hoops and a bolted shell cover on the dished end.
    const hoop = new THREE.TorusGeometry(1.375, 0.045, 5, 28);
    hoop.rotateY(Math.PI / 2);
    const shellCover = new THREE.CylinderGeometry(0.42, 0.42, 0.07, 18);
    shellCover.rotateZ(Math.PI / 2);
    const shellCoverRing = new THREE.TorusGeometry(0.45, 0.045, 5, 20);
    shellCoverRing.rotateY(Math.PI / 2);
    return {
        geometry,
        manway,
        manwayRing,
        nozzle,
        nozzleFlange,
        saddleBand,
        hoop,
        shellCover,
        shellCoverRing
    };
}

export function createPipeGeometry() {
    const geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1, false);
    geometry.rotateZ(Math.PI / 2);
    geometry.computeVertexNormals();
    return geometry;
}

export function createFracturedRockGeometry(variant = 1, shear = 1, detail = 1) {
    // Lower shear values keep the mass rounder: cast breakwater blocks are
    // chunky rather than blade-like, while rubble spills stay sharply broken.
    const softening = (1 - shear) * 0.26;
    const base = new THREE.IcosahedronGeometry(1, detail);
    const attr = base.getAttribute("position");
    const unique = new Map();
    const keyOf = (i: number) =>`${Math.round(attr.getX(i) * 1000)}:${Math.round(attr.getY(i) * 1000)}:${Math.round(attr.getZ(i) * 1000)}`;
    const displaced = (i: number) =>{
        const key = keyOf(i);
        const cached = unique.get(key);
        if (cached) return cached;
        const x = attr.getX(i);
        const y = attr.getY(i);
        const z = attr.getZ(i);
        const radial = 0.74 + hashV(x, y, z, variant) * 0.42 + hashV(x * 3.1, y * 2.7, z * 3.3, variant + 11) * 0.14;
        let px = x * radial;
        let py = y * radial * (0.68 + hashV(y, z, x, variant + 3) * 0.3);
        let pz = z * radial;
        // Three oblique fracture planes shear the blob into angular break faces.
        const cuts = [
            [
                0.72,
                0.38,
                0.18,
                0.76 + softening
            ],
            [
                -0.3,
                0.55,
                0.74,
                0.72 + softening
            ],
            [
                0.24,
                -0.62,
                0.5,
                0.74 + softening
            ]
        ];
        for (const [nx, ny, nz, d] of cuts){
            const len = Math.hypot(nx, ny, nz);
            const ux = nx / len;
            const uy = ny / len;
            const uz = nz / len;
            const dot = px * ux + py * uy + pz * uz;
            if (dot > d) {
                const excess = dot - d;
                px -= ux * excess;
                py -= uy * excess;
                pz -= uz * excess;
            }
        }
        const v = new THREE.Vector3(px, py, pz);
        unique.set(key, v);
        return v;
    };
    const positions = new Float32Array(attr.count * 3);
    for(let i = 0; i < attr.count; i++){
        const p = displaced(i);
        positions[i * 3] = p.x;
        positions[i * 3 + 1] = p.y;
        positions[i * 3 + 2] = p.z;
    }
    base.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return geometry;
}

export function createConveyorHeadPulleyGeometry() {
    const parts = [];
    // Crowned drum barrel (revolved barrel with slight crown taper)
    const drum = new THREE.CylinderGeometry(0.48, 0.48, 1.65, 24, 1, false);
    drum.rotateZ(Math.PI / 2);
    parts.push(drum);
    // Drum end flanges / retaining rings
    for (const x of [
        -0.82,
        0.82
    ]){
        const flange = new THREE.CylinderGeometry(0.51, 0.51, 0.045, 24, 1, false);
        flange.rotateZ(Math.PI / 2);
        flange.translate(x, 0, 0);
        parts.push(flange);
        // End hub reinforcement discs
        const hub = new THREE.CylinderGeometry(0.24, 0.24, 0.065, 18, 1, false);
        hub.rotateZ(Math.PI / 2);
        hub.translate(x + (x > 0 ? 0.05 : -0.05), 0, 0);
        parts.push(hub);
    }
    // Core forged driveshaft extending through both ends
    const shaft = new THREE.CylinderGeometry(0.065, 0.065, 2.5, 16, 1, false);
    shaft.rotateZ(Math.PI / 2);
    parts.push(shaft);
    // Shaft keyway boss on drive side
    const keyBoss = new THREE.BoxGeometry(0.22, 0.035, 0.04);
    keyBoss.translate(1.05, 0.065, 0);
    parts.push(keyBoss);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createTroughingIdlerSetGeometry() {
    const parts = [];
    // Base inverted channel cross-tie
    const base = new THREE.BoxGeometry(1.85, 0.08, 0.12);
    parts.push(base);
    // Center horizontal roller & drop-in stands
    const centerRoll = new THREE.CylinderGeometry(0.076, 0.076, 0.65, 16);
    centerRoll.rotateZ(Math.PI / 2);
    centerRoll.translate(0, 0.14, 0);
    parts.push(centerRoll);
    for (const x of [
        -0.31,
        0.31
    ]){
        const stand = new THREE.BoxGeometry(0.035, 0.18, 0.08);
        stand.translate(x, 0.09, 0);
        parts.push(stand);
    }
    // Left wing roller angled at +35 deg
    const leftRoll = new THREE.CylinderGeometry(0.076, 0.076, 0.58, 16);
    leftRoll.rotateZ(0.61); // ~35 degrees
    leftRoll.translate(-0.55, 0.28, 0);
    parts.push(leftRoll);
    const leftStand = new THREE.BoxGeometry(0.035, 0.28, 0.08);
    leftStand.rotateZ(0.61);
    leftStand.translate(-0.78, 0.22, 0);
    parts.push(leftStand);
    // Right wing roller angled at -35 deg
    const rightRoll = new THREE.CylinderGeometry(0.076, 0.076, 0.58, 16);
    rightRoll.rotateZ(-0.61);
    rightRoll.translate(0.55, 0.28, 0);
    parts.push(rightRoll);
    const rightStand = new THREE.BoxGeometry(0.035, 0.28, 0.08);
    rightStand.rotateZ(-0.61);
    rightStand.translate(0.78, 0.22, 0);
    parts.push(rightStand);
    // Lower return idler hanger brackets & return roller
    for (const x of [
        -0.72,
        0.72
    ]){
        const hanger = new THREE.BoxGeometry(0.035, 0.28, 0.08);
        hanger.translate(x, -0.16, 0);
        parts.push(hanger);
    }
    const returnRoll = new THREE.CylinderGeometry(0.065, 0.065, 1.45, 16);
    returnRoll.rotateZ(Math.PI / 2);
    returnRoll.translate(0, -0.26, 0);
    parts.push(returnRoll);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createPillowBlockBearingGeometry() {
    const parts = [];
    // Machined cast base with mounting bolt ears
    const base = new THREE.BoxGeometry(0.42, 0.12, 0.24);
    parts.push(base);
    // Hemispherical bearing cap
    const cap = new THREE.CylinderGeometry(0.14, 0.14, 0.2, 16, 1, false, 0, Math.PI);
    cap.rotateZ(Math.PI / 2);
    cap.translate(0, 0.06, 0);
    parts.push(cap);
    // Top grease zerk fitting
    const zerk = new THREE.CylinderGeometry(0.018, 0.018, 0.07, 8);
    zerk.translate(0, 0.23, 0);
    parts.push(zerk);
    // Hex hold-down bolt heads on base ears
    for (const z of [
        -0.08,
        0.08
    ]){
        for (const x of [
            -0.16,
            0.16
        ]){
            const bolt = new THREE.CylinderGeometry(0.022, 0.022, 0.04, 6);
            bolt.translate(x, 0.07, z);
            parts.push(bolt);
        }
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createIndustrialMotorGeometry() {
    const parts = [];
    // Stator barrel body
    const stator = new THREE.CylinderGeometry(0.32, 0.32, 0.85, 20);
    stator.rotateZ(Math.PI / 2);
    parts.push(stator);
    // 12 longitudinal axial cooling fins
    for(let i = 0; i < 12; i++){
        const ang = i / 12 * Math.PI * 2;
        const fin = new THREE.BoxGeometry(0.78, 0.048, 0.018);
        fin.translate(0, Math.cos(ang) * 0.33, Math.sin(ang) * 0.33);
        parts.push(fin);
    }
    // Cast front & rear end-bells
    for (const x of [
        -0.44,
        0.44
    ]){
        const bell = new THREE.CylinderGeometry(0.31, 0.26, 0.08, 18);
        bell.rotateZ(Math.PI / 2);
        bell.translate(x, 0, 0);
        parts.push(bell);
    }
    // Output driveshaft extension
    const shaft = new THREE.CylinderGeometry(0.055, 0.055, 0.3, 14);
    shaft.rotateZ(Math.PI / 2);
    shaft.translate(0.58, 0, 0);
    parts.push(shaft);
    // Terminal conduit junction box on side
    const tbox = new THREE.BoxGeometry(0.18, 0.18, 0.14);
    tbox.translate(0.12, 0.31, 0.16);
    parts.push(tbox);
    // Heavy welded steel mounting foot pads
    for (const z of [
        -0.22,
        0.22
    ]){
        const foot = new THREE.BoxGeometry(0.74, 0.05, 0.12);
        foot.translate(0, -0.32, z);
        parts.push(foot);
    }
    // Lifting eye-bolt on top
    const eye = new THREE.TorusGeometry(0.045, 0.014, 6, 12);
    eye.translate(0, 0.38, 0);
    parts.push(eye);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createSpeedReducerGearboxGeometry() {
    const parts = [];
    // Lower oil sump case
    const sump = new THREE.BoxGeometry(0.82, 0.48, 0.58);
    parts.push(sump);
    // Upper gear housing case
    const topCase = new THREE.BoxGeometry(0.72, 0.44, 0.5);
    topCase.translate(0, 0.44, 0);
    parts.push(topCase);
    // Horizontal split flange seam
    const flange = new THREE.BoxGeometry(0.88, 0.065, 0.64);
    flange.translate(0, 0.23, 0);
    parts.push(flange);
    // Bearing retainer hubs (input & output shaft bosses)
    const inHub = new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16);
    inHub.rotateZ(Math.PI / 2);
    inHub.translate(-0.43, 0.16, -0.12);
    parts.push(inHub);
    const outHub = new THREE.CylinderGeometry(0.18, 0.18, 0.06, 16);
    outHub.rotateZ(Math.PI / 2);
    outHub.translate(0.43, 0.32, 0.12);
    parts.push(outHub);
    // Top inspection cover plate with lifting lug
    const cover = new THREE.BoxGeometry(0.38, 0.045, 0.3);
    cover.translate(0, 0.67, 0);
    parts.push(cover);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createForgedTurnbuckleGeometry() {
    const parts = [];
    // Center hex sleeve body
    const body = new THREE.CylinderGeometry(0.055, 0.055, 0.38, 6);
    parts.push(body);
    // Dual threaded tension rods & forged eyelet ends
    for (const y of [
        -0.26,
        0.26
    ]){
        const stud = new THREE.CylinderGeometry(0.024, 0.024, 0.16, 8);
        stud.translate(0, y, 0);
        parts.push(stud);
        const eye = new THREE.TorusGeometry(0.048, 0.015, 6, 14);
        eye.translate(0, y + (y > 0 ? 0.09 : -0.09), 0);
        parts.push(eye);
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createLadderSafetyCageGeometry(height = 6.4, radius = 0.38) {
    const parts = [];
    // 3/4-circle safety hoops spaced every 0.9m
    const numHoops = Math.max(3, Math.floor(height / 0.9));
    for(let i = 0; i <= numHoops; i++){
        const hy = i * (height / numHoops);
        const hoop = new THREE.TorusGeometry(radius, 0.016, 6, 16, Math.PI * 1.5);
        hoop.rotateX(Math.PI / 2);
        hoop.translate(0, hy, 0);
        parts.push(hoop);
    }
    // 5 vertical flat-bar safety strips running the full cage height
    for(let s = 0; s < 5; s++){
        const ang = s / 4 * Math.PI * 1.5;
        const strip = new THREE.BoxGeometry(0.012, height, 0.038);
        strip.translate(Math.cos(ang) * radius, height / 2, Math.sin(ang) * radius);
        parts.push(strip);
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createThickenerStairFlightGeometry() {
    const parts = [];
    const runX = 2.2;
    const riseY = 2.27;
    const stairLen = Math.hypot(runX, riseY); // ~3.161m
    const stairAng = Math.atan2(riseY, runX); // ~45.9 deg
    const midX = runX / 2;
    const midY = riseY / 2;
    // 1. Dual heavy structural C-channel stringers (C250x90 profile)
    for (const z of [
        -0.6,
        0.6
    ]){
        // Channel web plate
        const web = new THREE.BoxGeometry(stairLen + 0.12, 0.22, 0.014);
        web.rotateZ(stairAng);
        web.translate(midX, midY, z);
        parts.push(web);
        // Channel top and bottom flanges
        for (const fy of [
            -0.1,
            0.1
        ]){
            const flange = new THREE.BoxGeometry(stairLen + 0.12, 0.016, 0.075);
            flange.rotateZ(stairAng);
            // Offset inward slightly so channel faces outward
            const sign = z > 0 ? -1 : 1;
            flange.translate(midX - Math.sin(stairAng) * fy, midY + Math.cos(stairAng) * fy, z + sign * 0.035);
            parts.push(flange);
        }
        // Heavy steel base bearing sole plate (280 x 200 x 24 mm)
        const solePlate = new THREE.BoxGeometry(0.28, 0.024, 0.2);
        solePlate.translate(0.04, 0.012, z);
        parts.push(solePlate);
        // 4 M20 hex anchor bolts with washers on each sole plate
        for (const bx of [
            -0.08,
            0.08
        ]){
            for (const bz of [
                -0.06,
                0.06
            ]){
                const washer = new THREE.CylinderGeometry(0.038, 0.038, 0.008, 10);
                washer.translate(0.04 + bx, 0.028, z + bz);
                parts.push(washer);
                const bolt = new THREE.CylinderGeometry(0.02, 0.02, 0.035, 6);
                bolt.translate(0.04 + bx, 0.045, z + bz);
                parts.push(bolt);
                const stud = new THREE.CylinderGeometry(0.012, 0.012, 0.025, 8);
                stud.translate(0.04 + bx, 0.065, z + bz);
                parts.push(stud);
            }
        }
        // Top rim connection angle bracket with shear anchor bolts
        const topClip = new THREE.BoxGeometry(0.18, 0.24, 0.12);
        topClip.translate(runX + 0.05, riseY - 0.04, z);
        parts.push(topClip);
        // Intermediate vertical support leg at mid-span
        const supLeg = new THREE.BoxGeometry(0.08, midY, 0.08);
        supLeg.translate(midX, midY / 2, z);
        parts.push(supLeg);
        const supFoot = new THREE.BoxGeometry(0.18, 0.02, 0.18);
        supFoot.translate(midX, 0.01, z);
        parts.push(supFoot);
        // Diagonal knee brace from leg up to stringer
        const braceLen = 0.65;
        const brace = new THREE.BoxGeometry(braceLen, 0.05, 0.05);
        brace.rotateZ(0.7);
        brace.translate(midX + 0.2, midY * 0.7, z);
        parts.push(brace);
    }
    // 2. 10 Serrated steel bar grating treads with safety nosing lip & perforated riser guards
    const numSteps = 10;
    for(let i = 0; i < numSteps; i++){
        const u = (i + 0.5) / numSteps;
        const sx = u * runX;
        const sy = u * riseY;
        // Tread plate (1.16m clear width, 0.26m depth, 45mm thick)
        const tread = new THREE.BoxGeometry(0.26, 0.045, 1.16);
        tread.translate(sx, sy, 0);
        parts.push(tread);
        // Rounded safety nosing lip along front edge
        const nosing = new THREE.CylinderGeometry(0.022, 0.022, 1.16, 12);
        nosing.rotateX(Math.PI / 2);
        nosing.translate(sx - 0.125, sy - 0.01, 0);
        parts.push(nosing);
        // Perforated anti-slip riser kickplate guard
        const riser = new THREE.BoxGeometry(0.014, 0.17, 1.16);
        riser.translate(sx - 0.125, sy - 0.09, 0);
        parts.push(riser);
        // Triangular tread carrier clip angles on inside of stringers
        for (const z of [
            -0.58,
            0.58
        ]){
            const clip = new THREE.BoxGeometry(0.22, 0.045, 0.045);
            clip.translate(sx, sy - 0.035, z);
            parts.push(clip);
        }
    }
    // 3. 4-Stanchion heavy industrial pipe handrail & guardrail system on each side
    for (const z of [
        -0.635,
        0.635
    ]){
        // 4 vertical stanchions spaced evenly along the incline
        for(let s = 0; s < 4; s++){
            const su = s / 3;
            const px = su * runX;
            const py = su * riseY;
            // Stanchion post (height 1.08m)
            const post = new THREE.BoxGeometry(0.045, 1.08, 0.045);
            post.translate(px, py + 0.54, z);
            parts.push(post);
            // Stanchion base mounting bracket with 2 hex bolts
            const pBase = new THREE.BoxGeometry(0.1, 0.018, 0.09);
            pBase.translate(px, py + 0.01, z);
            parts.push(pBase);
            for (const ox of [
                -0.032,
                0.032
            ]){
                const pBolt = new THREE.CylinderGeometry(0.012, 0.012, 0.02, 6);
                pBolt.translate(px + ox, py + 0.025, z);
                parts.push(pBolt);
            }
        }
        // Top continuous handrail (48mm OD pipe) at 1.05m above pitch line
        const railLen = stairLen + 0.18;
        const topRail = new THREE.CylinderGeometry(0.024, 0.024, railLen, 12);
        topRail.rotateZ(stairAng - Math.PI / 2);
        topRail.translate(midX, midY + 1.05, z);
        parts.push(topRail);
        // Rounded return elbows at top and bottom ends
        const btmElbow = new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10);
        btmElbow.translate(-0.06, 0.98, z);
        parts.push(btmElbow);
        const topElbow = new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10);
        topElbow.translate(runX + 0.06, riseY + 0.98, z);
        parts.push(topElbow);
        // Mid knee-rail (34mm OD pipe) at 0.55m above pitch line
        const midRail = new THREE.CylinderGeometry(0.017, 0.017, railLen - 0.1, 10);
        midRail.rotateZ(stairAng - Math.PI / 2);
        midRail.translate(midX, midY + 0.55, z);
        parts.push(midRail);
        // Continuous 100mm steel toe kickplate along stringer
        const kick = new THREE.BoxGeometry(railLen, 0.1, 0.008);
        kick.rotateZ(stairAng);
        kick.translate(midX, midY + 0.12, z);
        parts.push(kick);
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createThickenerStairFoundationGeometry() {
    const parts = [];
    // Lower foundation footing keyed into apron bedrock
    const baseFoot = new THREE.BoxGeometry(1.55, 0.22, 1.65);
    baseFoot.translate(0, 0.11, 0);
    parts.push(baseFoot);
    // Upper plinth pedestal with 30mm chamfered edges
    const plinth = new THREE.BoxGeometry(1.35, 0.18, 1.45);
    plinth.translate(0, 0.31, 0);
    parts.push(plinth);
    // Leveling grout pads under left & right stringer sole plates
    for (const z of [
        -0.6,
        0.6
    ]){
        const grout = new THREE.BoxGeometry(0.32, 0.035, 0.24);
        grout.translate(0.04, 0.415, z);
        parts.push(grout);
    }
    // Front drainage weep notch
    const drain = new THREE.BoxGeometry(0.18, 0.08, 0.14);
    drain.translate(-0.68, 0.04, 0);
    parts.push(drain);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createThickenerCounterfortButtressGeometry() {
    const parts = [];
    // Tapered counterfort vertical body (y = 0 to 2.35m relative to basin base)
    // Base depth: 0.68m, Top depth: 0.46m; Base width: 0.56m, Top width: 0.48m
    const body = new THREE.BoxGeometry(0.52, 2.35, 0.58);
    body.translate(0, 1.175, 0.29);
    parts.push(body);
    // Chamfered front corner vertical reveals
    for (const cx of [
        -0.25,
        0.25
    ]){
        const chamfer = new THREE.BoxGeometry(0.035, 2.35, 0.035);
        chamfer.rotateY(Math.PI / 4);
        chamfer.translate(cx, 1.175, 0.58);
        parts.push(chamfer);
    }
    // Horizontal formwork pour lift seam reveal grooves at y = 0.80m and y = 1.60m
    for (const ly of [
        0.8,
        1.6
    ]){
        const seam = new THREE.BoxGeometry(0.56, 0.025, 0.62);
        seam.translate(0, ly, 0.31);
        parts.push(seam);
    }
    // Spread foundation footing block at apron level (y = 0 to 0.44m)
    const spreadFoot = new THREE.BoxGeometry(0.85, 0.44, 0.8);
    spreadFoot.translate(0, 0.22, 0.4);
    parts.push(spreadFoot);
    // Beveled wash slope on top of spread footing
    const footWash = new THREE.BoxGeometry(0.8, 0.06, 0.76);
    footWash.translate(0, 0.45, 0.38);
    parts.push(footWash);
    // Coping cap stone at top (y = 2.30 to 2.46m) with drip groove
    const cap = new THREE.BoxGeometry(0.56, 0.16, 0.64);
    cap.translate(0, 2.38, 0.32);
    parts.push(cap);
    // 3 Cast steel embedment clamp plates with hex nuts for post-tensioning bands
    for (const by of [
        0.75,
        1.35,
        1.95
    ]){
        const plate = new THREE.BoxGeometry(0.58, 0.12, 0.04);
        plate.translate(0, by, 0.59);
        parts.push(plate);
        for (const hx of [
            -0.18,
            0.18
        ]){
            const nut = new THREE.CylinderGeometry(0.024, 0.024, 0.035, 6);
            nut.rotateX(Math.PI / 2);
            nut.translate(hx, by, 0.62);
            parts.push(nut);
        }
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createCatwalkBridgeRefinedGeometry() {
    const parts = [];
    const span = 10.4;
    const midSpan = span / 2;
    // 1. Longitudinal twin W300x35 wide-flange girders (z = -0.6m and +0.6m)
    for (const z of [
        -0.6,
        0.6
    ]){
        // Girder web plate (0.28m height, 12mm thickness)
        const web = new THREE.BoxGeometry(span + 0.4, 0.28, 0.012);
        web.translate(midSpan, -0.14, z);
        parts.push(web);
        // Girder top & bottom flanges (0.16m width, 16mm thickness)
        for (const fy of [
            -0.28,
            0.0
        ]){
            const flange = new THREE.BoxGeometry(span + 0.4, 0.016, 0.16);
            flange.translate(midSpan, fy, z);
            parts.push(flange);
        }
        // Bearing sole plates at west rim and central pier
        for (const bx of [
            0.1,
            span - 0.1
        ]){
            const sole = new THREE.BoxGeometry(0.32, 0.035, 0.22);
            sole.translate(bx, -0.3, z);
            parts.push(sole);
        }
    }
    // 2. 11 Transverse channel cross-members (C150x50) every 1.0m
    for(let i = 0; i <= 10; i++){
        const cx = i * (span / 10);
        const beam = new THREE.BoxGeometry(0.08, 0.15, 1.34);
        beam.translate(cx, -0.14, 0);
        parts.push(beam);
    }
    // 3. Under-deck diagonal angle X-bracing (L50x50) in each floor bay
    for(let i = 0; i < 10; i++){
        const x0 = i * (span / 10);
        const x1 = (i + 1) * (span / 10);
        const bayLen = x1 - x0;
        const diagLen = Math.hypot(bayLen, 1.2);
        const diagAng = Math.atan2(1.2, bayLen);
        const b1 = new THREE.BoxGeometry(diagLen, 0.025, 0.05);
        b1.rotateY(diagAng);
        b1.translate((x0 + x1) / 2, -0.24, 0);
        parts.push(b1);
        const b2 = new THREE.BoxGeometry(diagLen, 0.025, 0.05);
        b2.rotateY(-diagAng);
        b2.translate((x0 + x1) / 2, -0.24, 0);
        parts.push(b2);
    }
    // 4. 10 Modular serrated steel bar grating panels with perimeter banding
    for(let i = 0; i < 10; i++){
        const px = (i + 0.5) * (span / 10);
        const panel = new THREE.BoxGeometry(0.98, 0.045, 1.28);
        panel.translate(px, 0.022, 0);
        parts.push(panel);
        // Perimeter banding bar
        const band = new THREE.BoxGeometry(1.02, 0.05, 1.32);
        band.translate(px, 0.025, 0);
        parts.push(band);
    }
    // 5. West rim transition landing platform & safety swing gate
    // Flared checkered plate deck connecting stair arrival to catwalk bridge
    const rimPlat = new THREE.BoxGeometry(1.4, 0.055, 1.8);
    rimPlat.translate(0.3, 0.025, 0);
    parts.push(rimPlat);
    // Safety drop-bar swing gate at stair entry
    const gatePost = new THREE.BoxGeometry(0.05, 1.1, 0.05);
    gatePost.translate(-0.35, 0.55, 0.7);
    parts.push(gatePost);
    const gateBar = new THREE.CylinderGeometry(0.018, 0.018, 1.1, 10);
    gateBar.rotateX(Math.PI / 2);
    gateBar.translate(-0.35, 0.95, 0.15);
    parts.push(gateBar);
    // 6. Sub-deck diagonal compression support struts to central pier base
    for (const z of [
        -0.45,
        0.45
    ]){
        const strutLen = Math.hypot(4.8, 1.9); // ~5.16m
        const strutAng = Math.atan2(1.9, 4.8);
        const strut = new THREE.BoxGeometry(strutLen, 0.12, 0.12);
        strut.rotateZ(-strutAng);
        strut.translate(span - 2.4, -0.95, z);
        parts.push(strut);
    }
    // 7. Handrails & guardrails: stanchions every 1.2m with top rail, mid rail & kickplate
    for (const z of [
        -0.64,
        0.64
    ]){
        const numStanchions = 9;
        for(let s = 0; s <= numStanchions; s++){
            const sx = s * (span / numStanchions);
            const post = new THREE.BoxGeometry(0.045, 1.08, 0.045);
            post.translate(sx, 0.54, z);
            parts.push(post);
            const sBase = new THREE.BoxGeometry(0.1, 0.018, 0.09);
            sBase.translate(sx, 0.01, z);
            parts.push(sBase);
        }
        // Top handrail (48mm OD pipe) at 1.05m above deck
        const topRail = new THREE.CylinderGeometry(0.024, 0.024, span + 0.4, 12);
        topRail.rotateZ(Math.PI / 2);
        topRail.translate(midSpan, 1.05, z);
        parts.push(topRail);
        // Mid knee-rail (34mm OD pipe) at 0.55m above deck
        const midRail = new THREE.CylinderGeometry(0.017, 0.017, span + 0.4, 10);
        midRail.rotateZ(Math.PI / 2);
        midRail.translate(midSpan, 0.55, z);
        parts.push(midRail);
        // Continuous 125mm toe kickplate with drainage scallops
        const kick = new THREE.BoxGeometry(span + 0.4, 0.125, 0.008);
        kick.translate(midSpan, 0.062, z);
        parts.push(kick);
    }
    // 8. Central pier octagonal turnaround platform & electrical disconnect box
    const pierDeck = new THREE.CylinderGeometry(1.8, 1.8, 0.06, 8);
    pierDeck.translate(span, 0.03, 0);
    parts.push(pierDeck);
    // Electrical disconnect switch box (NEMA 4X / JIS cast-iron)
    const discBox = new THREE.BoxGeometry(0.24, 0.38, 0.18);
    discBox.translate(span - 0.6, 0.85, 0.65);
    parts.push(discBox);
    const discHandle = new THREE.BoxGeometry(0.04, 0.12, 0.06);
    discHandle.translate(span - 0.6, 0.85, 0.76);
    parts.push(discHandle);
    const conduit = new THREE.CylinderGeometry(0.016, 0.016, span, 8);
    conduit.rotateZ(Math.PI / 2);
    conduit.translate(midSpan, -0.22, 0.58);
    parts.push(conduit);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createSlurryFeedTrestleBentGeometry(bentHeight = 4.3) {
    const parts = [];
    const halfWidth = 0.7;
    // Concrete pedestal footings keyed into apron
    for (const x of [
        -halfWidth,
        halfWidth
    ]){
        const ped = new THREE.BoxGeometry(0.55, 0.6, 0.55);
        ped.translate(x, 0.3, 0);
        parts.push(ped);
        const basePlate = new THREE.BoxGeometry(0.26, 0.024, 0.26);
        basePlate.translate(x, 0.61, 0);
        parts.push(basePlate);
        for (const ox of [
            -0.08,
            0.08
        ]){
            for (const oz of [
                -0.08,
                0.08
            ]){
                const bolt = new THREE.CylinderGeometry(0.016, 0.016, 0.03, 6);
                bolt.translate(x + ox, 0.63, oz);
                parts.push(bolt);
            }
        }
    }
    // Double-angle battered column legs (L90x90x8)
    const legLen = Math.hypot(0.15, bentHeight - 0.6);
    const legAng = Math.atan2(0.15, bentHeight - 0.6);
    for (const sign of [
        -1,
        1
    ]){
        const leg = new THREE.BoxGeometry(0.14, legLen, 0.14);
        leg.rotateZ(-sign * legAng);
        leg.translate(sign * (halfWidth - 0.08), (bentHeight + 0.6) / 2, 0);
        parts.push(leg);
    }
    // Horizontal tie batten plates at 3 tiers
    for(let t = 0.3; t <= 0.85; t += 0.28){
        const ty = 0.6 + (bentHeight - 0.6) * t;
        const tw = (halfWidth - 0.08) * 2 * (1 - t * 0.15);
        const batten = new THREE.BoxGeometry(tw, 0.08, 0.02);
        batten.translate(0, ty, 0.07);
        parts.push(batten);
    }
    // Diagonal sway X-bracing between legs
    const braceSpan = (halfWidth - 0.08) * 2;
    const braceH = bentHeight * 0.45;
    const braceLen = Math.hypot(braceSpan, braceH);
    const braceAng = Math.atan2(braceH, braceSpan);
    const br1 = new THREE.BoxGeometry(braceLen, 0.05, 0.05);
    br1.rotateZ(braceAng);
    br1.translate(0, 0.6 + braceH / 2, 0);
    parts.push(br1);
    const br2 = new THREE.BoxGeometry(braceLen, 0.05, 0.05);
    br2.rotateZ(-braceAng);
    br2.translate(0, 0.6 + braceH / 2, 0);
    parts.push(br2);
    // Heavy structural channel cross-arm beam
    const crossBeam = new THREE.BoxGeometry(2.1, 0.18, 0.22);
    crossBeam.translate(0, bentHeight, 0);
    parts.push(crossBeam);
    // Diagonal knee-brace struts under cross-arm
    for (const sign of [
        -1,
        1
    ]){
        const kLen = Math.hypot(0.5, 0.5);
        const knee = new THREE.BoxGeometry(kLen, 0.06, 0.06);
        knee.rotateZ(sign * (Math.PI / 4));
        knee.translate(sign * 0.45, bentHeight - 0.25, 0);
        parts.push(knee);
    }
    // Curved pipe cradle saddle & U-bolt hold-down clamp
    const saddle = new THREE.BoxGeometry(0.44, 0.12, 0.28);
    saddle.translate(0, bentHeight + 0.12, 0);
    parts.push(saddle);
    const ubolt = new THREE.TorusGeometry(0.22, 0.016, 6, 14, Math.PI);
    ubolt.rotateX(Math.PI / 2);
    ubolt.translate(0, bentHeight + 0.22, 0);
    parts.push(ubolt);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createFlangedSlurryPipeSpoolGeometry(length = 5.5) {
    const parts = [];
    // Central cylindrical pipe body (38cm OD)
    const pipe = new THREE.CylinderGeometry(0.19, 0.19, length, 18);
    parts.push(pipe);
    // 8-Bolt raised-face flanges at both ends
    for (const y of [
        -length / 2,
        length / 2
    ]){
        // Flange rim collar (54cm OD, 50mm thick)
        const flange = new THREE.CylinderGeometry(0.27, 0.27, 0.05, 20);
        flange.translate(0, y + (y > 0 ? -0.025 : 0.025), 0);
        parts.push(flange);
        // Gasket compression seal line
        const gasket = new THREE.CylinderGeometry(0.21, 0.21, 0.008, 16);
        gasket.translate(0, y, 0);
        parts.push(gasket);
        // 8 Radial hex bolts with washers
        for(let b = 0; b < 8; b++){
            const ang = b / 8 * Math.PI * 2;
            const bx = Math.cos(ang) * 0.23;
            const bz = Math.sin(ang) * 0.23;
            const bolt = new THREE.CylinderGeometry(0.014, 0.014, 0.06, 6);
            bolt.translate(bx, y, bz);
            parts.push(bolt);
        }
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createCenterStillingFeedWellGeometry() {
    const parts = [];
    const radius = 0.95;
    const height = 1.35;
    // Main cylindrical plate-steel drum (1.9m diameter)
    const drum = new THREE.CylinderGeometry(radius, radius, height, 32, 1, true);
    parts.push(drum);
    // Top & bottom circumferential angle stiffener rings
    for (const y of [
        -height / 2,
        height / 2
    ]){
        const ring = new THREE.TorusGeometry(radius, 0.035, 6, 32);
        ring.rotateX(Math.PI / 2);
        ring.translate(0, y, 0);
        parts.push(ring);
    }
    // Internal horizontal energy-dissipating baffle shelf ring
    const baffle = new THREE.RingGeometry(0.55, radius - 0.02, 24);
    baffle.rotateX(-Math.PI / 2);
    baffle.translate(0, -0.2, 0);
    parts.push(baffle);
    // Tangential slurry inlet feed chute
    const chute = new THREE.BoxGeometry(0.42, 0.32, 0.75);
    chute.translate(radius - 0.1, 0.35, -0.45);
    parts.push(chute);
    // 4 Radial suspension hanger struts with clevis pin connections
    for(let i = 0; i < 4; i++){
        const ang = i / 4 * Math.PI * 2 + Math.PI / 4;
        const hx = Math.cos(ang) * radius;
        const hz = Math.sin(ang) * radius;
        const strut = new THREE.BoxGeometry(0.06, 0.85, 0.06);
        strut.translate(hx, height / 2 + 0.42, hz);
        parts.push(strut);
        const clevis = new THREE.CylinderGeometry(0.028, 0.028, 0.08, 10);
        clevis.rotateX(Math.PI / 2);
        clevis.translate(hx, height / 2 + 0.05, hz);
        parts.push(clevis);
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createPostTensioningBandClampGeometry() {
    const parts = [];
    // Two clamping plates sandwiching the tension band
    for (const z of [
        -0.025,
        0.025
    ]){
        const plate = new THREE.BoxGeometry(0.24, 0.14, 0.016);
        plate.translate(0, 0, z);
        parts.push(plate);
    }
    // 4 Heavy hex tensioning studs with nuts
    for (const x of [
        -0.08,
        0.08
    ]){
        for (const y of [
            -0.04,
            0.04
        ]){
            const stud = new THREE.CylinderGeometry(0.016, 0.016, 0.09, 6);
            stud.rotateX(Math.PI / 2);
            stud.translate(x, y, 0);
            parts.push(stud);
        }
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createOliverRotaryDrumFilterGeometry() {
    const parts = [];
    const drumR = 1.2;
    const drumL = 3.6;
    const halfL = drumL / 2;
    const drumShell = new THREE.CylinderGeometry(drumR, drumR, drumL, 32, 1, true);
    drumShell.rotateX(Math.PI / 2);
    parts.push(drumShell);
    for(let s = 0; s < 24; s++){
        const angle = s / 24 * Math.PI * 2;
        const rib = new THREE.BoxGeometry(0.024, 0.035, drumL);
        rib.rotateZ(angle);
        rib.translate(Math.cos(angle) * (drumR + 0.012), Math.sin(angle) * (drumR + 0.012), 0);
        parts.push(rib);
    }
    for(let i = -5; i <= 5; i++){
        const zPos = i / 5 * (halfL - 0.15);
        const band = new THREE.CylinderGeometry(drumR + 0.008, drumR + 0.008, 0.04, 32, 1, true);
        band.rotateX(Math.PI / 2);
        band.translate(0, 0, zPos);
        parts.push(band);
    }
    for (const endZ of [
        -halfL,
        halfL
    ]){
        const rim = new THREE.CylinderGeometry(drumR + 0.02, drumR + 0.02, 0.06, 32, 1, true);
        rim.rotateX(Math.PI / 2);
        rim.translate(0, 0, endZ);
        parts.push(rim);
        const hub = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 24);
        hub.rotateX(Math.PI / 2);
        hub.translate(0, 0, endZ);
        parts.push(hub);
        for(let r = 0; r < 8; r++){
            const angle = r / 8 * Math.PI * 2;
            const rib = new THREE.BoxGeometry(0.045, drumR - 0.32, 0.05);
            rib.rotateZ(angle);
            const midR = (drumR + 0.32) / 2;
            rib.translate(Math.cos(angle) * midR, Math.sin(angle) * midR, endZ);
            parts.push(rib);
        }
        for(let b = 0; b < 16; b++){
            const bAngle = b / 16 * Math.PI * 2;
            const bolt = new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6);
            bolt.rotateX(Math.PI / 2);
            bolt.translate(Math.cos(bAngle) * (drumR - 0.06), Math.sin(bAngle) * (drumR - 0.06), endZ + (endZ > 0 ? 0.035 : -0.035));
            parts.push(bolt);
        }
    }
    const shaft = new THREE.CylinderGeometry(0.18, 0.18, 5.2, 24);
    shaft.rotateX(Math.PI / 2);
    parts.push(shaft);
    for(let p = 0; p < 8; p++){
        const pAngle = p / 8 * Math.PI * 2;
        const pipeLen = 1.15;
        const pipe = new THREE.CylinderGeometry(0.028, 0.028, pipeLen, 10);
        pipe.rotateZ(pAngle + Math.PI / 2);
        pipe.translate(Math.cos(pAngle) * (pipeLen / 2 + 0.22), Math.sin(pAngle) * (pipeLen / 2 + 0.22), 1.2);
        parts.push(pipe);
    }
    const valveZ = halfL + 0.35;
    const valveChest = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 24);
    valveChest.rotateX(Math.PI / 2);
    valveChest.translate(0, 0, valveZ);
    parts.push(valveChest);
    const valveCover = new THREE.CylinderGeometry(0.44, 0.44, 0.06, 24);
    valveCover.rotateX(Math.PI / 2);
    valveCover.translate(0, 0, valveZ + 0.16);
    parts.push(valveCover);
    for(let vp = 0; vp < 12; vp++){
        const vpAngle = vp / 12 * Math.PI * 2;
        const boss = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 10);
        boss.rotateZ(vpAngle);
        boss.translate(Math.cos(vpAngle) * 0.44, Math.sin(vpAngle) * 0.44, valveZ);
        parts.push(boss);
    }
    const vacNozzle = new THREE.CylinderGeometry(0.11, 0.11, 0.35, 16);
    vacNozzle.translate(0.15, -0.38, valveZ);
    parts.push(vacNozzle);
    const vacFlange = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16);
    vacFlange.translate(0.15, -0.54, valveZ);
    parts.push(vacFlange);
    const adjLever = new THREE.BoxGeometry(0.035, 0.45, 0.02);
    adjLever.translate(-0.35, 0.22, valveZ + 0.18);
    parts.push(adjLever);
    const adjHandle = new THREE.CylinderGeometry(0.02, 0.02, 0.12, 10);
    adjHandle.rotateX(Math.PI / 2);
    adjHandle.translate(-0.35, 0.42, valveZ + 0.22);
    parts.push(adjHandle);
    for (const bz of [
        -2.05,
        2.05
    ]){
        const baseP = new THREE.BoxGeometry(0.55, 0.35, 0.45);
        baseP.translate(0, -0.24, bz);
        parts.push(baseP);
        const cap = new THREE.CylinderGeometry(0.24, 0.24, 0.38, 16, 1, false, 0, Math.PI);
        cap.rotateZ(Math.PI / 2);
        cap.rotateY(Math.PI / 2);
        cap.translate(0, 0, bz);
        parts.push(cap);
        for (const bx of [
            -0.2,
            0.2
        ]){
            for (const bo of [
                -0.14,
                0.14
            ]){
                const bolt = new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8);
                bolt.translate(bx, -0.05, bz + bo);
                parts.push(bolt);
            }
        }
        const solePlate = new THREE.BoxGeometry(0.75, 0.06, 0.65);
        solePlate.translate(0, -0.44, bz);
        parts.push(solePlate);
        for (const ax of [
            -0.32,
            0.32
        ]){
            for (const az of [
                -0.26,
                0.26
            ]){
                const stud = new THREE.CylinderGeometry(0.018, 0.018, 0.12, 6);
                stud.translate(ax, -0.38, bz + az);
                parts.push(stud);
            }
        }
    }
    const bladeBeam = new THREE.BoxGeometry(0.08, 0.08, drumL);
    bladeBeam.translate(drumR + 0.04, -0.15, 0);
    parts.push(bladeBeam);
    const scraperBlade = new THREE.BoxGeometry(0.012, 0.16, drumL);
    scraperBlade.rotateZ(-0.35);
    scraperBlade.translate(drumR + 0.02, -0.12, 0);
    parts.push(scraperBlade);
    const torqueShaft = new THREE.CylinderGeometry(0.035, 0.035, drumL + 0.5, 12);
    torqueShaft.rotateX(Math.PI / 2);
    torqueShaft.translate(drumR + 0.22, -0.32, 0);
    parts.push(torqueShaft);
    for (const pz of [
        -halfL + 0.3,
        halfL - 0.3
    ]){
        const pArm = new THREE.BoxGeometry(0.24, 0.05, 0.06);
        pArm.translate(drumR + 0.12, -0.22, pz);
        parts.push(pArm);
        const cwArm = new THREE.BoxGeometry(0.04, 0.55, 0.04);
        cwArm.rotateZ(0.25);
        cwArm.translate(drumR + 0.32, -0.55, pz);
        parts.push(cwArm);
        const cweight = new THREE.CylinderGeometry(0.09, 0.09, 0.16, 16);
        cweight.rotateX(Math.PI / 2);
        cweight.translate(drumR + 0.42, -0.78, pz);
        parts.push(cweight);
    }
    const chute = new THREE.BoxGeometry(0.65, 0.02, drumL);
    chute.rotateZ(Math.PI / 4);
    chute.translate(drumR + 0.42, -0.55, 0);
    parts.push(chute);
    const gearZ = -halfL - 0.55;
    const gearcase = new THREE.BoxGeometry(0.72, 0.72, 0.45);
    gearcase.translate(-0.15, -0.15, gearZ);
    parts.push(gearcase);
    const inspCover = new THREE.BoxGeometry(0.38, 0.38, 0.03);
    inspCover.translate(-0.15, -0.15, gearZ - 0.23);
    parts.push(inspCover);
    const motorZ = gearZ - 0.15;
    const motorBody = new THREE.CylinderGeometry(0.22, 0.22, 0.62, 16);
    motorBody.rotateX(Math.PI / 2);
    motorBody.translate(-0.68, -0.22, motorZ);
    parts.push(motorBody);
    const termBox = new THREE.BoxGeometry(0.16, 0.14, 0.14);
    termBox.translate(-0.68, 0.04, motorZ);
    parts.push(termBox);
    const bedplate = new THREE.BoxGeometry(1.15, 0.08, 0.75);
    bedplate.translate(-0.45, -0.54, gearZ);
    parts.push(bedplate);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createOliverFilterVatGeometry() {
    const parts = [];
    const vatR = 1.3;
    const vatL = 3.8;
    const halfL = vatL / 2;
    const trough = new THREE.CylinderGeometry(vatR, vatR, vatL, 24, 1, true, Math.PI / 2, Math.PI);
    trough.rotateX(Math.PI / 2);
    trough.rotateZ(-Math.PI / 2);
    parts.push(trough);
    for (const side of [
        -vatR,
        vatR
    ]){
        const wall = new THREE.BoxGeometry(0.02, 0.35, vatL);
        wall.translate(side, 0.15, 0);
        parts.push(wall);
        const rimAngle = new THREE.BoxGeometry(0.08, 0.05, vatL + 0.08);
        rimAngle.translate(side + (side > 0 ? 0.03 : -0.03), 0.32, 0);
        parts.push(rimAngle);
    }
    for (const ez of [
        -halfL,
        halfL
    ]){
        const endPlate = new THREE.CylinderGeometry(vatR, vatR, 0.03, 24, 1, false, Math.PI / 2, Math.PI);
        endPlate.rotateX(Math.PI / 2);
        endPlate.rotateZ(-Math.PI / 2);
        endPlate.translate(0, 0, ez);
        parts.push(endPlate);
        const endWallTop = new THREE.BoxGeometry(vatR * 2, 0.35, 0.03);
        endWallTop.translate(0, 0.15, ez);
        parts.push(endWallTop);
    }
    for(let c = 0; c < 4; c++){
        const cz = -halfL + 0.5 + c * 0.95;
        const rib = new THREE.CylinderGeometry(vatR + 0.045, vatR + 0.045, 0.06, 24, 1, true, Math.PI / 2, Math.PI);
        rib.rotateX(Math.PI / 2);
        rib.rotateZ(-Math.PI / 2);
        rib.translate(0, 0, cz);
        parts.push(rib);
    }
    const weirX = -vatR - 0.18;
    const weir = new THREE.BoxGeometry(0.32, 0.35, 2.2);
    weir.translate(weirX, 0.05, 0);
    parts.push(weir);
    const weirPipe = new THREE.CylinderGeometry(0.08, 0.08, 0.65, 12);
    weirPipe.translate(weirX, -0.32, 0);
    parts.push(weirPipe);
    const feedPipe = new THREE.CylinderGeometry(0.12, 0.12, 0.45, 16);
    feedPipe.translate(0, -vatR - 0.18, 0);
    parts.push(feedPipe);
    const feedFlange = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16);
    feedFlange.translate(0, -vatR - 0.38, 0);
    parts.push(feedFlange);
    const agitShaft = new THREE.CylinderGeometry(0.032, 0.032, vatL + 0.4, 12);
    agitShaft.rotateX(Math.PI / 2);
    agitShaft.translate(0, -vatR + 0.25, 0);
    parts.push(agitShaft);
    for (const fx of [
        -vatR + 0.1,
        vatR - 0.1
    ]){
        for (const fz of [
            -halfL + 0.4,
            halfL - 0.4
        ]){
            const foot = new THREE.BoxGeometry(0.24, 0.15, 0.28);
            foot.translate(fx, -vatR - 0.02, fz);
            parts.push(foot);
        }
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createOliverFoundationPlinthGeometry() {
    const parts = [];
    const baseSlab = new THREE.BoxGeometry(4.6, 0.75, 4.4);
    baseSlab.translate(0, 0.375, 0);
    parts.push(baseSlab);
    const westCurb = new THREE.BoxGeometry(0.8, 0.65, 4.4);
    westCurb.translate(-1.9, 0.75 + 0.325, 0);
    parts.push(westCurb);
    const eastCurb = new THREE.BoxGeometry(0.8, 0.65, 4.4);
    eastCurb.translate(1.9, 0.75 + 0.325, 0);
    parts.push(eastCurb);
    for (const pz of [
        -2.05,
        2.05
    ]){
        const ped = new THREE.BoxGeometry(1.2, 0.65, 0.75);
        ped.translate(0, 0.75 + 0.325, pz);
        parts.push(ped);
        const plate = new THREE.BoxGeometry(0.82, 0.04, 0.58);
        plate.translate(0, 1.4 + 0.02, pz);
        parts.push(plate);
        for (const ax of [
            -0.34,
            0.34
        ]){
            for (const az of [
                -0.22,
                0.22
            ]){
                const stud = new THREE.CylinderGeometry(0.016, 0.016, 0.12, 6);
                stud.translate(ax, 1.45, pz + az);
                parts.push(stud);
            }
        }
    }
    const motorPlinth = new THREE.BoxGeometry(1.1, 0.55, 0.85);
    motorPlinth.translate(-1.8, 0.75 + 0.275, -2.1);
    parts.push(motorPlinth);
    const drainTrench = new THREE.BoxGeometry(0.4, 0.12, 3.2);
    drainTrench.translate(0, 0.69, 0);
    parts.push(drainTrench);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createFilterPortalFrameBentGeometry(width = 10.6, height = 6.3) {
    const parts = [];
    const halfW = width / 2;
    for (const cx of [
        -halfW,
        halfW
    ]){
        const footing = new THREE.BoxGeometry(0.9, 0.4, 0.9);
        footing.translate(cx, 0.2, 0);
        parts.push(footing);
        const col = new THREE.BoxGeometry(0.6, height, 0.6);
        col.translate(cx, height / 2, 0);
        parts.push(col);
        for (const rx of [
            -0.15,
            0.15
        ]){
            for (const rz of [
                -0.15,
                0.15
            ]){
                const rebar = new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6);
                rebar.translate(cx + rx, height + 0.2, rz);
                parts.push(rebar);
            }
        }
    }
    const midBeamY = 3.2;
    const midBeam = new THREE.BoxGeometry(width - 0.6, 0.65, 0.5);
    midBeam.translate(0, midBeamY, 0);
    parts.push(midBeam);
    const roofBeamY = 6.0;
    const roofBeam = new THREE.BoxGeometry(width - 0.6, 0.6, 0.5);
    roofBeam.translate(0, roofBeamY, 0);
    parts.push(roofBeam);
    for (const side of [
        -1,
        1
    ]){
        const kx = side * (halfW - 0.55);
        const midHaunch = new THREE.BoxGeometry(0.45, 0.45, 0.45);
        midHaunch.rotateZ(side * Math.PI / 4);
        midHaunch.translate(kx, midBeamY - 0.32, 0);
        parts.push(midHaunch);
        const roofHaunch = new THREE.BoxGeometry(0.45, 0.45, 0.45);
        roofHaunch.rotateZ(side * Math.PI / 4);
        roofHaunch.translate(kx, roofBeamY - 0.3, 0);
        parts.push(roofHaunch);
    }
    const monoBracket = new THREE.BoxGeometry(0.24, 0.25, 0.35);
    monoBracket.translate(0, roofBeamY - 0.38, 0);
    parts.push(monoBracket);
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createVacuumReceiverVesselGeometry() {
    const parts = [];
    const vesselR = 0.8;
    const vesselL = 4.2;
    const halfL = vesselL / 2;
    const shell = new THREE.CylinderGeometry(vesselR, vesselR, vesselL - 0.6, 24, 1, true);
    shell.rotateX(Math.PI / 2);
    parts.push(shell);
    for (const ez of [
        -halfL + 0.3,
        halfL - 0.3
    ]){
        const head = new THREE.SphereGeometry(vesselR, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
        head.scale(1, 1, 0.45);
        head.rotateX(ez > 0 ? -Math.PI / 2 : Math.PI / 2);
        head.translate(0, 0, ez);
        parts.push(head);
    }
    for (const bz of [
        -1.1,
        0,
        1.1
    ]){
        const band = new THREE.CylinderGeometry(vesselR + 0.015, vesselR + 0.015, 0.09, 24, 1, true);
        band.rotateX(Math.PI / 2);
        band.translate(0, 0, bz);
        parts.push(band);
        for(let r = 0; r < 16; r++){
            const rAngle = r / 16 * Math.PI * 2;
            const rivet = new THREE.SphereGeometry(0.016, 8, 8);
            rivet.translate(Math.cos(rAngle) * (vesselR + 0.022), Math.sin(rAngle) * (vesselR + 0.022), bz);
            parts.push(rivet);
        }
    }
    const manwayNeck = new THREE.CylinderGeometry(0.3, 0.3, 0.28, 16);
    manwayNeck.translate(0, vesselR + 0.14, -0.5);
    parts.push(manwayNeck);
    const manwayFlange = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16);
    manwayFlange.translate(0, vesselR + 0.28, -0.5);
    parts.push(manwayFlange);
    const vacNozzle = new THREE.CylinderGeometry(0.14, 0.14, 0.32, 16);
    vacNozzle.translate(0, vesselR + 0.16, 0.6);
    parts.push(vacNozzle);
    const vacFlange = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 16);
    vacFlange.translate(0, vesselR + 0.32, 0.6);
    parts.push(vacFlange);
    const drainNozzle = new THREE.CylinderGeometry(0.1, 0.1, 0.25, 16);
    drainNozzle.translate(0, -vesselR - 0.12, 0);
    parts.push(drainNozzle);
    const drainFlange = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 16);
    drainFlange.translate(0, -vesselR - 0.24, 0);
    parts.push(drainFlange);
    for (const sz of [
        -1.3,
        1.3
    ]){
        const saddleBase = new THREE.BoxGeometry(1.8, 0.55, 0.45);
        saddleBase.translate(0, -vesselR - 0.28, sz);
        parts.push(saddleBase);
        for (const side of [
            -0.7,
            0.7
        ]){
            const horn = new THREE.BoxGeometry(0.35, 0.35, 0.45);
            horn.translate(side, -vesselR + 0.05, sz);
            parts.push(horn);
        }
    }
    const nonIndexedParts = parts.map((p: any) => p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createIndustrialFireTankBasinGeometry() {
    const parts = [];
    const totalLenX = 16.8;
    const totalWidZ = 12.0;
    const wallH = 3.6;
    const wallT = 0.45;
    const divT = 0.42;
    // 1. Monolithic foundation footing slab
    const footing = new THREE.BoxGeometry(totalLenX + 0.8, 0.35, totalWidZ + 0.8);
    footing.translate(0, 0.175, 0);
    parts.push(footing);
    // 2. Interior floor slabs for West and East cells with slight slope to sump
    const halfX = totalLenX / 2;
    const halfZ = totalWidZ / 2;
    const cellInnerX = (totalLenX - wallT * 2 - divT) / 2;
    const cellInnerZ = totalWidZ - wallT * 2;
    // West cell floor (x < 0)
    const westFloor = new THREE.BoxGeometry(cellInnerX, 0.22, cellInnerZ);
    westFloor.translate(-cellInnerX / 2 - divT / 2, 0.46, 0);
    parts.push(westFloor);
    // East cell floor (x > 0)
    const eastFloor = new THREE.BoxGeometry(cellInnerX, 0.22, cellInnerZ);
    eastFloor.translate(cellInnerX / 2 + divT / 2, 0.46, 0);
    parts.push(eastFloor);
    // 3. West cell deep emergency suction sump curb
    const sumpCurb = new THREE.BoxGeometry(2.0, 0.18, 2.0);
    sumpCurb.translate(-cellInnerX / 2 - divT / 2 - 2.2, 0.58, -halfZ + wallT + 1.2);
    parts.push(sumpCurb);
    // 4. Exterior North & South perimeter retaining walls
    for (const sz of [
        -halfZ + wallT / 2,
        halfZ - wallT / 2
    ]){
        const pWall = new THREE.BoxGeometry(totalLenX, wallH, wallT);
        pWall.translate(0, 0.35 + wallH / 2, sz);
        parts.push(pWall);
        // Chamfered coping rim ledge on top
        const coping = new THREE.BoxGeometry(totalLenX + 0.3, 0.18, wallT + 0.24);
        coping.translate(0, 0.35 + wallH + 0.09, sz);
        parts.push(coping);
    }
    // 5. Exterior West & East perimeter retaining walls
    for (const sx of [
        -halfX + wallT / 2,
        halfX - wallT / 2
    ]){
        const eWall = new THREE.BoxGeometry(wallT, wallH, cellInnerZ);
        eWall.translate(sx, 0.35 + wallH / 2, 0);
        parts.push(eWall);
        const copingE = new THREE.BoxGeometry(wallT + 0.24, 0.18, cellInnerZ + 0.3);
        copingE.translate(sx, 0.35 + wallH + 0.09, 0);
        parts.push(copingE);
    }
    // 6. Central dividing baffle wall
    const divWall = new THREE.BoxGeometry(divT, wallH, cellInnerZ);
    divWall.translate(0, 0.35 + wallH / 2, 0);
    parts.push(divWall);
    const divCoping = new THREE.BoxGeometry(divT + 0.2, 0.18, cellInnerZ);
    divCoping.translate(0, 0.35 + wallH + 0.09, 0);
    parts.push(divCoping);
    // 7. Internal scum baffle weir wall in East cell
    const baffle = new THREE.BoxGeometry(0.14, 1.8, cellInnerZ - 1.2);
    baffle.translate(cellInnerX / 2 + divT / 2 + 1.8, 0.35 + 1.8 / 2 + 0.4, 0);
    parts.push(baffle);
    // 8. Low-level suction bellmouth penetration sleeve (through west wall into SW sump)
    const westSleeve = new THREE.CylinderGeometry(0.22, 0.22, wallT + 0.28, 16);
    westSleeve.rotateZ(Math.PI / 2);
    westSleeve.translate(-halfX + wallT / 2, 0.35 + 0.8, -halfZ + wallT + 1.2);
    parts.push(westSleeve);
    // High-level overflow weir slot in East wall
    const ovSlot = new THREE.BoxGeometry(wallT + 0.2, 0.35, 0.85);
    ovSlot.translate(halfX - wallT / 2, 0.35 + wallH - 0.35, 0);
    parts.push(ovSlot);
    // 9. Exposed corroded reinforcement dowels on spalled corner sections
    for (const cx of [
        -halfX + 0.1,
        halfX - 0.1
    ]){
        for (const cz of [
            -halfZ + 0.1,
            halfZ - 0.1
        ]){
            for(let r = 0; r < 3; r++){
                const rebar = new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6);
                rebar.translate(cx + (r - 1) * 0.08, 0.35 + wallH + 0.35, cz);
                parts.push(rebar);
            }
        }
    }
    const nonIndexedParts = parts.map((p)=>p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createTankCounterfortButtressGeometry() {
    const parts = [];
    const bHeight = 3.6;
    const bWidth = 0.55;
    const bToe = 1.05;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(bToe, 0);
    shape.lineTo(0.22, bHeight);
    shape.lineTo(0, bHeight);
    shape.closePath();
    const buttress = new THREE.ExtrudeGeometry(shape, {
        depth: bWidth,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.03,
        bevelThickness: 0.03
    });
    buttress.rotateY(-Math.PI / 2);
    buttress.translate(bWidth / 2, 0, 0);
    parts.push(buttress);
    // Foundation footing pad
    const pad = new THREE.BoxGeometry(bWidth + 0.2, 0.22, bToe + 0.25);
    pad.translate(0, 0.11, bToe / 2);
    parts.push(pad);
    const nonIndexedParts = parts.map((p)=>p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createConicalSlurryTankGeometry() {
    const parts = [];
    const tankR = 1.8;
    const shellH = 2.2;
    const coneH = 2.0;
    const legH = 2.2;
    // 1. Inverted conical bottom hopper
    const cone = new THREE.CylinderGeometry(tankR, 0.25, coneH, 24, 1, false);
    cone.translate(0, legH + coneH / 2, 0);
    parts.push(cone);
    // Bottom apex flanged discharge gate nozzle
    const apexNozzle = new THREE.CylinderGeometry(0.18, 0.18, 0.45, 16);
    apexNozzle.translate(0, legH - 0.15, 0);
    parts.push(apexNozzle);
    const apexFlange = new THREE.CylinderGeometry(0.28, 0.28, 0.05, 16);
    apexFlange.translate(0, legH - 0.35, 0);
    parts.push(apexFlange);
    // 2. Cylindrical upper plate-steel shell
    const shell = new THREE.CylinderGeometry(tankR, tankR, shellH, 24, 1, false);
    shell.translate(0, legH + coneH + shellH / 2, 0);
    parts.push(shell);
    // 3. Circumferential riveted lap seam bands with dome rivets
    for (const y of [
        legH + coneH + 0.2,
        legH + coneH + shellH / 2,
        legH + coneH + shellH - 0.15
    ]){
        const band = new THREE.CylinderGeometry(tankR + 0.02, tankR + 0.02, 0.08, 24, 1, true);
        band.translate(0, y, 0);
        parts.push(band);
        for(let r = 0; r < 12; r++){
            const ang = r / 12 * Math.PI * 2;
            const rivet = new THREE.SphereGeometry(0.016, 6, 6);
            rivet.translate(Math.cos(ang) * (tankR + 0.035), y, Math.sin(ang) * (tankR + 0.035));
            parts.push(rivet);
        }
    }
    // 4. Tangential slurry feed inlet nozzle
    const inlet = new THREE.CylinderGeometry(0.14, 0.14, 0.85, 14);
    inlet.rotateZ(Math.PI / 2);
    inlet.translate(tankR + 0.35, legH + coneH + shellH - 0.45, 0.4);
    parts.push(inlet);
    const inletFlange = new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14);
    inletFlange.rotateZ(Math.PI / 2);
    inletFlange.translate(tankR + 0.75, legH + coneH + shellH - 0.45, 0.4);
    parts.push(inletFlange);
    // 5. Peripheral top overflow launder trough
    const launder = new THREE.CylinderGeometry(tankR + 0.25, tankR + 0.25, 0.35, 24, 1, true);
    launder.translate(0, legH + coneH + shellH + 0.15, 0);
    parts.push(launder);
    // 6. 4 Heavy structural steel support legs (L150x150x12)
    for(let i = 0; i < 4; i++){
        const ang = i / 4 * Math.PI * 2 + Math.PI / 4;
        const lx = Math.cos(ang) * (tankR - 0.08);
        const lz = Math.sin(ang) * (tankR - 0.08);
        const leg = new THREE.BoxGeometry(0.18, legH + 0.8, 0.18);
        leg.translate(lx, (legH + 0.8) / 2, lz);
        parts.push(leg);
        const basePlate = new THREE.BoxGeometry(0.36, 0.028, 0.36);
        basePlate.translate(lx, 0.014, lz);
        parts.push(basePlate);
        for (const ox of [
            -0.12,
            0.12
        ]){
            for (const oz of [
                -0.12,
                0.12
            ]){
                const bolt = new THREE.CylinderGeometry(0.014, 0.014, 0.05, 6);
                bolt.translate(lx + ox, 0.04, lz + oz);
                parts.push(bolt);
            }
        }
        const pier = new THREE.BoxGeometry(0.65, 0.45, 0.65);
        pier.translate(lx, 0.225, lz);
        parts.push(pier);
    }
    // Diagonal horizontal sway bracing ties between legs
    for(let i = 0; i < 4; i++){
        const a1 = i / 4 * Math.PI * 2 + Math.PI / 4;
        const a2 = (i + 1) / 4 * Math.PI * 2 + Math.PI / 4;
        const x1 = Math.cos(a1) * (tankR - 0.08);
        const z1 = Math.sin(a1) * (tankR - 0.08);
        const x2 = Math.cos(a2) * (tankR - 0.08);
        const z2 = Math.sin(a2) * (tankR - 0.08);
        const tieLen = Math.hypot(x2 - x1, z2 - z1);
        const tie = new THREE.BoxGeometry(tieLen, 0.08, 0.05);
        tie.rotateY(-Math.atan2(z2 - z1, x2 - x1));
        tie.translate((x1 + x2) / 2, 1.2, (z1 + z2) / 2);
        parts.push(tie);
    }
    const nonIndexedParts = parts.map((p)=>p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createIndustrialCentrifugalPumpGeometry() {
    const parts = [];
    const bedplate = new THREE.BoxGeometry(2.4, 0.18, 1.15);
    bedplate.translate(0, 0.09, 0);
    parts.push(bedplate);
    for (const bx of [
        -1.05,
        1.05
    ]){
        for (const bz of [
            -0.48,
            0.48
        ]){
            const bolt = new THREE.CylinderGeometry(0.014, 0.014, 0.06, 6);
            bolt.translate(bx, 0.21, bz);
            parts.push(bolt);
        }
    }
    // Volute casing
    const volute = new THREE.CylinderGeometry(0.42, 0.42, 0.38, 18);
    volute.rotateZ(Math.PI / 2);
    volute.translate(-0.55, 0.48, 0);
    parts.push(volute);
    const splitSeam = new THREE.BoxGeometry(0.44, 0.04, 0.92);
    splitSeam.translate(-0.55, 0.48, 0);
    parts.push(splitSeam);
    const suctionNozzle = new THREE.CylinderGeometry(0.18, 0.18, 0.35, 16);
    suctionNozzle.rotateZ(Math.PI / 2);
    suctionNozzle.translate(-0.85, 0.48, 0);
    parts.push(suctionNozzle);
    const suctionFlange = new THREE.CylinderGeometry(0.28, 0.28, 0.04, 16);
    suctionFlange.rotateZ(Math.PI / 2);
    suctionFlange.translate(-1.02, 0.48, 0);
    parts.push(suctionFlange);
    const dischNozzle = new THREE.CylinderGeometry(0.15, 0.15, 0.38, 16);
    dischNozzle.translate(-0.55, 0.78, 0);
    parts.push(dischNozzle);
    const dischFlange = new THREE.CylinderGeometry(0.25, 0.25, 0.04, 16);
    dischFlange.translate(-0.55, 0.96, 0);
    parts.push(dischFlange);
    const guard = new THREE.CylinderGeometry(0.18, 0.18, 0.28, 16);
    guard.rotateZ(Math.PI / 2);
    guard.translate(-0.08, 0.48, 0);
    parts.push(guard);
    const motorBody = new THREE.CylinderGeometry(0.34, 0.34, 0.92, 20);
    motorBody.rotateZ(Math.PI / 2);
    motorBody.translate(0.65, 0.48, 0);
    parts.push(motorBody);
    for(let f = 0; f < 8; f++){
        const ang = f / 8 * Math.PI;
        const fin = new THREE.BoxGeometry(0.85, 0.02, 0.74);
        fin.rotateX(ang);
        fin.translate(0.65, 0.48, 0);
        parts.push(fin);
    }
    const termBox = new THREE.BoxGeometry(0.24, 0.18, 0.18);
    termBox.translate(0.55, 0.85, 0.15);
    parts.push(termBox);
    const cowl = new THREE.CylinderGeometry(0.35, 0.33, 0.16, 20);
    cowl.rotateZ(Math.PI / 2);
    cowl.translate(1.15, 0.48, 0);
    parts.push(cowl);
    const nonIndexedParts = parts.map((p)=>p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createFlangedGateValveGeometry() {
    const parts = [];
    const body = new THREE.SphereGeometry(0.16, 12, 10);
    parts.push(body);
    for (const x of [
        -0.18,
        0.18
    ]){
        const neck = new THREE.CylinderGeometry(0.12, 0.12, 0.12, 14);
        neck.rotateZ(Math.PI / 2);
        neck.translate(x / 2, 0, 0);
        parts.push(neck);
        const flange = new THREE.CylinderGeometry(0.22, 0.22, 0.035, 14);
        flange.rotateZ(Math.PI / 2);
        flange.translate(x, 0, 0);
        parts.push(flange);
    }
    const bonnet = new THREE.CylinderGeometry(0.13, 0.15, 0.22, 12);
    bonnet.translate(0, 0.2, 0);
    parts.push(bonnet);
    const stem = new THREE.CylinderGeometry(0.02, 0.02, 0.38, 8);
    stem.translate(0, 0.45, 0);
    parts.push(stem);
    const wheelRim = new THREE.TorusGeometry(0.22, 0.018, 6, 16);
    wheelRim.rotateX(Math.PI / 2);
    wheelRim.translate(0, 0.62, 0);
    parts.push(wheelRim);
    const wheelHub = new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10);
    wheelHub.translate(0, 0.62, 0);
    parts.push(wheelHub);
    for(let s = 0; s < 4; s++){
        const spoke = new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6);
        spoke.rotateY(s / 4 * Math.PI);
        spoke.rotateZ(Math.PI / 2);
        spoke.translate(0, 0.62, 0);
        parts.push(spoke);
    }
    const nonIndexedParts = parts.map((p)=>p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

export function createTankCatwalkAndStairGeometry() {
    const parts = [];
    const catwalkLenZ = 12.0;
    const catwalkW = 1.05;
    const catwalkY = 3.65;
    const deck = new THREE.BoxGeometry(catwalkW, 0.04, catwalkLenZ);
    deck.translate(0, catwalkY, 0);
    parts.push(deck);
    for (const cx of [
        -catwalkW / 2 + 0.02,
        catwalkW / 2 - 0.02
    ]){
        const channel = new THREE.BoxGeometry(0.04, 0.15, catwalkLenZ);
        channel.translate(cx, catwalkY - 0.05, 0);
        parts.push(channel);
    }
    for (const cx of [
        -catwalkW / 2 + 0.03,
        catwalkW / 2 - 0.03
    ]){
        for(let i = 0; i <= 6; i++){
            const sz = -catwalkLenZ / 2 + catwalkLenZ * i / 6;
            const stanchion = new THREE.BoxGeometry(0.04, 1.05, 0.04);
            stanchion.translate(cx, catwalkY + 0.525, sz);
            parts.push(stanchion);
        }
        const topRail = new THREE.CylinderGeometry(0.021, 0.021, catwalkLenZ, 10);
        topRail.rotateX(Math.PI / 2);
        topRail.translate(cx, catwalkY + 1.05, 0);
        parts.push(topRail);
        const midRail = new THREE.CylinderGeometry(0.014, 0.014, catwalkLenZ, 8);
        midRail.rotateX(Math.PI / 2);
        midRail.translate(cx, catwalkY + 0.55, 0);
        parts.push(midRail);
        const kickPlate = new THREE.BoxGeometry(0.015, 0.12, catwalkLenZ);
        kickPlate.translate(cx, catwalkY + 0.06, 0);
        parts.push(kickPlate);
    }
    // Access Stair Flight: ascends from Y = 0 to Y = 3.65m over 4.2m run (landing to South)
    const stairRunZ = 4.2;
    const stairRiseY = catwalkY;
    const numSteps = 15;
    const treadW = 0.95;
    for(let s = 0; s < numSteps; s++){
        const u = (s + 0.5) / numSteps;
        const ty = u * stairRiseY;
        const tz = catwalkLenZ / 2 + (1 - u) * stairRunZ;
        const tread = new THREE.BoxGeometry(treadW, 0.035, stairRunZ / numSteps + 0.03);
        tread.translate(0, ty, tz);
        parts.push(tread);
    }
    const stairLen = Math.hypot(stairRunZ, stairRiseY);
    const stairAng = Math.atan2(stairRiseY, stairRunZ);
    for (const sx of [
        -treadW / 2 - 0.02,
        treadW / 2 + 0.02
    ]){
        const stringer = new THREE.BoxGeometry(0.04, 0.18, stairLen);
        stringer.rotateX(-stairAng);
        stringer.translate(sx, stairRiseY / 2, catwalkLenZ / 2 + stairRunZ / 2);
        parts.push(stringer);
        const handrail = new THREE.CylinderGeometry(0.021, 0.021, stairLen + 0.3, 10);
        handrail.rotateX(Math.PI / 2 - stairAng);
        handrail.translate(sx, stairRiseY / 2 + 0.95, catwalkLenZ / 2 + stairRunZ / 2);
        parts.push(handrail);
    }
    const nonIndexedParts = parts.map((p)=>p.index ? p.toNonIndexed() : p);
    const merged = mergeGeometries(nonIndexedParts, false);
    merged.computeVertexNormals();
    merged.computeBoundingBox();
    return merged;
}

// =========================================================================

// =========================================================================
// SHAFT 4 WIND TUNNEL & COAL PREPARATION COMPLEX HERO GEOMETRIES
// =========================================================================

// 1. Shaft 4 Concrete Structure (Collar, Lining down to -12m, Winder Beds)
export function createShaft4CollarConcreteGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const boreR = 3.0; // Ø 6.0m circular bore

  // Outer square footing pad
  const pad = new THREE.BoxGeometry(9.6, 0.4, 9.6);
  pad.translate(0, 0.2, 0);
  parts.push(pad);

  // Raised collar curb ring around circular opening
  const curbSegments = 24;
  for (let i = 0; i < curbSegments; i++) {
    const a0 = (i / curbSegments) * Math.PI * 2;
    const a1 = ((i + 1) / curbSegments) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const segLen = (Math.PI * 2 * boreR) / curbSegments;
    const curb = new THREE.BoxGeometry(0.35, 0.45, segLen + 0.05);
    curb.rotateY(-am);
    curb.translate(Math.cos(am) * (boreR + 0.175), 0.4 + 0.225, Math.sin(am) * (boreR + 0.175));
    parts.push(curb);
  }

  // Corner deck slabs
  for (const [cx, cz] of [[-3.0, -3.0], [3.0, -3.0], [-3.0, 3.0], [3.0, 3.0]]) {
    const corner = new THREE.BoxGeometry(3.0, 0.3, 3.0);
    corner.translate(cx, 0.4 + 0.15, cz);
    parts.push(corner);
  }

  // Circular Shaft Wall Lining descending to Y = -12.0m
  const shaftDepth = 12.0;
  const shaftLining = new THREE.CylinderGeometry(boreR, boreR, shaftDepth, 24, 6, true);
  shaftLining.translate(0, -shaftDepth / 2 + 0.4, 0);
  parts.push(shaftLining);

  // Concrete water-clearing ring curbs (水切りリング)
  for (const ringY of [-2.0, -5.0, -8.0, -11.0]) {
    const ring = new THREE.TorusGeometry(boreR - 0.08, 0.08, 6, 24);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, ringY, 0);
    parts.push(ring);
  }

  // Dark bottom absorber disk
  const bottomDisk = new THREE.CircleGeometry(boreR, 24);
  bottomDisk.rotateX(-Math.PI / 2);
  bottomDisk.translate(0, -shaftDepth + 0.4, 0);
  parts.push(bottomDisk);

  // Winding Engine Pedestals (第四竪坑捲座) to the South (Z = -6.8)
  for (const wx of [-1.8, 1.8]) {
    const winderBed = new THREE.BoxGeometry(1.6, 1.4, 3.8);
    winderBed.translate(wx, 0.7, -6.8);
    parts.push(winderBed);
  }

  // Recessed cable haulage trench
  const trenchCurbL = new THREE.BoxGeometry(0.3, 0.8, 4.2);
  trenchCurbL.translate(-0.85, 0.4, -6.8);
  parts.push(trenchCurbL);
  const trenchCurbR = new THREE.BoxGeometry(0.3, 0.8, 4.2);
  trenchCurbR.translate(0.85, 0.4, -6.8);
  parts.push(trenchCurbR);

  const nonIndexedParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexedParts, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 2. Shaft 4 Steel Structure (Buntons, Safety Grates, Winder Sole Plates)
export function createShaft4CollarSteelGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const boreR = 3.0;

  // Buntons across bore
  const buntonZ = new THREE.BoxGeometry(0.24, 0.24, boreR * 2 - 0.1);
  buntonZ.translate(0, 0.3, 0);
  parts.push(buntonZ);

  for (const bz of [-1.2, 1.2]) {
    const buntonX = new THREE.BoxGeometry(boreR * 2 - 0.3, 0.24, 0.24);
    buntonX.translate(0, 0.3, bz);
    parts.push(buntonX);
  }

  // Grating
  const numGrates = 14;
  for (let g = 0; g < numGrates; g++) {
    const gz = -boreR * 0.85 + (g / numGrates) * boreR * 1.7;
    const gw = Math.sqrt(Math.max(0.1, boreR * boreR - gz * gz)) * 0.95;
    const grate = new THREE.BoxGeometry(gw, 0.035, 0.08);
    grate.translate(gw / 2 + 0.15, 0.35, gz);
    parts.push(grate);
  }

  // Winder sole plates and anchor bolts
  for (const wx of [-1.8, 1.8]) {
    const solePlate = new THREE.BoxGeometry(1.4, 0.05, 3.4);
    solePlate.translate(wx, 1.425, -6.8);
    parts.push(solePlate);

    for (const az of [-1.2, -0.4, 0.4, 1.2]) {
      const stud = new THREE.CylinderGeometry(0.03, 0.03, 0.14, 6);
      stud.translate(wx + 0.55, 1.52, -6.8 + az);
      parts.push(stud);
      const stud2 = new THREE.CylinderGeometry(0.03, 0.03, 0.14, 6);
      stud2.translate(wx - 0.55, 1.52, -6.8 + az);
      parts.push(stud2);
    }
  }

  const nonIndexedParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexedParts, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 3. Shaft 4 Headframe Footing Pier (4 instanced piers around collar)
export function createShaft4HeadframePierGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const baseBlock = new THREE.BoxGeometry(1.6, 0.5, 1.6);
  baseBlock.translate(0, 0.25, 0);
  parts.push(baseBlock);

  const pierBody = new THREE.BoxGeometry(1.35, 0.85, 1.35);
  pierBody.translate(0, 0.5 + 0.425, 0);
  parts.push(pierBody);

  const topCap = new THREE.BoxGeometry(1.4, 0.1, 1.4);
  topCap.translate(0, 1.35 + 0.05, 0);
  parts.push(topCap);

  const sole = new THREE.BoxGeometry(0.85, 0.06, 0.85);
  sole.translate(0, 1.45 + 0.03, 0);
  parts.push(sole);

  for (const [bx, bz] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) {
    const bolt = new THREE.CylinderGeometry(0.035, 0.035, 0.18, 6);
    bolt.translate(bx, 1.48 + 0.09, bz);
    parts.push(bolt);
    const nut = new THREE.CylinderGeometry(0.055, 0.055, 0.05, 6);
    nut.translate(bx, 1.48 + 0.06, bz);
    parts.push(nut);
  }

  const stubH = 0.45;
  const colL = new THREE.BoxGeometry(0.04, stubH, 0.42);
  colL.translate(-0.19, 1.51 + stubH / 2, 0);
  parts.push(colL);
  const colR = new THREE.BoxGeometry(0.04, stubH, 0.42);
  colR.translate(0.19, 1.51 + stubH / 2, 0);
  parts.push(colR);
  const colF = new THREE.BoxGeometry(0.38, stubH, 0.04);
  colF.translate(0, 1.51 + stubH / 2, 0.19);
  parts.push(colF);
  const colB = new THREE.BoxGeometry(0.38, stubH, 0.04);
  colB.translate(0, 1.51 + stubH / 2, -0.19);
  parts.push(colB);

  for (const [gx, gz, ang] of [[-0.24, 0, 0], [0.24, 0, Math.PI], [0, -0.24, -Math.PI / 2], [0, 0.24, Math.PI / 2]]) {
    const gusset = new THREE.BoxGeometry(0.12, 0.25, 0.02);
    gusset.rotateY(ang);
    gusset.translate(gx, 1.51 + 0.125, gz);
    parts.push(gusset);
  }

  const nonIndexedParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexedParts, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 4. Shaft 4 Wind Tunnel Duct (風洞)
export function createShaft4WindTunnelGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const tunnelLen = 16.0;
  const innerW = 3.4;
  const wallThick = 0.4;
  const outerW = innerW + wallThick * 2;
  const innerH = 2.6;

  const floor = new THREE.BoxGeometry(outerW, 0.35, tunnelLen);
  floor.translate(0, 0.175, 0);
  parts.push(floor);

  for (const wx of [-innerW / 2 - wallThick / 2, innerW / 2 + wallThick / 2]) {
    const wall = new THREE.BoxGeometry(wallThick, innerH, tunnelLen);
    wall.translate(wx, 0.35 + innerH / 2, 0);
    parts.push(wall);

    for (let tz = -tunnelLen / 2 + 1.5; tz < tunnelLen / 2; tz += 2.5) {
      for (const ty of [1.2, 2.2]) {
        const tie = new THREE.CylinderGeometry(0.04, 0.04, wallThick + 0.05, 6);
        tie.rotateZ(Math.PI / 2);
        tie.translate(wx, ty, tz);
        parts.push(tie);
      }
    }
  }

  const roofSegments = [
    [-tunnelLen / 2, -2.0],
    [5.0, tunnelLen / 2],
  ];

  for (const [z0, z1] of roofSegments) {
    const spanZ = z1 - z0;
    const midZ = (z0 + z1) / 2;
    const roof = new THREE.BoxGeometry(outerW + 0.2, wallThick, spanZ);
    roof.translate(0, 0.35 + innerH + wallThick / 2, midZ);
    parts.push(roof);

    for (let rz = z0 + 1.0; rz < z1; rz += 2.0) {
      const rib = new THREE.BoxGeometry(innerW, 0.18, 0.3);
      rib.translate(0, 0.35 + innerH - 0.09, rz);
      parts.push(rib);
    }
  }

  for (const rx of [-1.2, -0.4, 0.5, 1.1]) {
    const rebar = new THREE.CylinderGeometry(0.015, 0.015, 1.4, 6);
    rebar.rotateZ(0.35);
    rebar.rotateY(0.2 * rx);
    rebar.translate(rx, 0.35 + innerH - 0.2, 2.1);
    parts.push(rebar);
    const rebar2 = new THREE.CylinderGeometry(0.015, 0.015, 1.4, 6);
    rebar2.rotateZ(-0.3);
    rebar2.rotateY(-0.15 * rx);
    rebar2.translate(rx, 0.35 + innerH - 0.2, 4.9);
    parts.push(rebar2);
  }

  for (const sx of [-innerW / 2 + 0.08, innerW / 2 - 0.08]) {
    const guide = new THREE.BoxGeometry(0.12, innerH, 0.16);
    guide.translate(sx, 0.35 + innerH / 2, -4.0);
    parts.push(guide);
  }
  const shutterBeam = new THREE.BoxGeometry(innerW, 0.24, 0.2);
  shutterBeam.translate(0, 0.35 + innerH - 0.12, -4.0);
  parts.push(shutterBeam);

  const doorLintel = new THREE.BoxGeometry(wallThick + 0.15, 0.25, 1.4);
  doorLintel.translate(innerW / 2 + wallThick / 2, 2.3, -1.0);
  parts.push(doorLintel);

  const nonIndexedParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexedParts, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 5. Main Ventilation Fan Room & Expanding Evasee Diffuser Chimney (主要扇風機室)
export function createMainFanRoomAndEvaseeGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const scrollR = 2.1;
  const scrollW = 2.6;
  const scrollSegs = 16;
  for (let i = 0; i < scrollSegs; i++) {
    const a0 = Math.PI * 0.75 + (i / scrollSegs) * Math.PI * 1.0;
    const a1 = Math.PI * 0.75 + ((i + 1) / scrollSegs) * Math.PI * 1.0;
    const am = (a0 + a1) / 2;
    const segLen = (Math.PI * 1.0 * scrollR) / scrollSegs;
    const shroud = new THREE.BoxGeometry(scrollW, 0.35, segLen + 0.05);
    shroud.rotateX(am);
    shroud.translate(0, scrollR + Math.sin(am) * scrollR * 0.75, Math.cos(am) * scrollR);
    parts.push(shroud);
  }

  const fanCradle = new THREE.BoxGeometry(scrollW + 0.8, 1.4, scrollR * 2 + 0.6);
  fanCradle.translate(0, 0.7, 0);
  parts.push(fanCradle);

  for (const bx of [-scrollW / 2 - 0.35, scrollW / 2 + 0.35]) {
    const ped = new THREE.BoxGeometry(0.55, 1.8, 0.85);
    ped.translate(bx, 0.9, 0);
    parts.push(ped);
    const cap = new THREE.CylinderGeometry(0.18, 0.18, 0.5, 8);
    cap.rotateZ(Math.PI / 2);
    cap.translate(bx, 1.85, 0);
    parts.push(cap);
  }

  const evaseeH = 5.2;
  const evaseeBaseW = 2.8;
  const evaseeBaseZ = 2.4;

  for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const col = new THREE.BoxGeometry(0.35, evaseeH, 0.35);
    col.translate(cx * (evaseeBaseW / 2 + 0.15), 2.5 + evaseeH / 2, cz * (evaseeBaseZ / 2 + 0.15) - 2.8);
    parts.push(col);
  }
  const wallS = new THREE.BoxGeometry(evaseeBaseW, evaseeH, 0.22);
  wallS.translate(0, 2.5 + evaseeH / 2, -2.8 - evaseeBaseZ / 2);
  parts.push(wallS);
  const wallN = new THREE.BoxGeometry(evaseeBaseW, evaseeH, 0.22);
  wallN.translate(0, 2.5 + evaseeH / 2, -2.8 + evaseeBaseZ / 2);
  parts.push(wallN);
  const wallW = new THREE.BoxGeometry(0.22, evaseeH, evaseeBaseZ);
  wallW.translate(-evaseeBaseW / 2, 2.5 + evaseeH / 2, -2.8);
  parts.push(wallW);

  const motorPlinth = new THREE.BoxGeometry(3.6, 1.1, 2.2);
  motorPlinth.translate(-3.6, 0.55, 0);
  parts.push(motorPlinth);
  const gearPlinth = new THREE.BoxGeometry(2.0, 1.25, 2.0);
  gearPlinth.translate(-1.8, 0.625, 0);
  parts.push(gearPlinth);

  for (const sx of [-4.5, -2.8]) {
    for (const sz of [-0.7, 0.7]) {
      const stud = new THREE.CylinderGeometry(0.025, 0.025, 0.12, 6);
      stud.translate(sx, 1.16, sz);
      parts.push(stud);
    }
  }

  const thimble = new THREE.CylinderGeometry(0.35, 0.35, 0.45, 12);
  thimble.rotateZ(Math.PI / 2);
  thimble.translate(-1.4, 1.85, 0);
  parts.push(thimble);

  for (const bz of [-5.5, 4.5]) {
    for (const bx of [-5.6, 2.6]) {
      const col = new THREE.BoxGeometry(0.55, 5.8, 0.55);
      col.translate(bx, 2.9, bz);
      parts.push(col);
    }
    const girder = new THREE.BoxGeometry(8.8, 0.55, 0.5);
    girder.translate(-1.5, 5.8, bz);
    parts.push(girder);
  }

  const nonIndexedParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexedParts, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 6. Air Compressor House Concrete Plinths & Beds
export function createAirCompressorPlinthsGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (const cx of [-2.2, 2.2]) {
    const plinth = new THREE.BoxGeometry(2.2, 1.1, 6.4);
    plinth.translate(cx, 0.55, 0);
    parts.push(plinth);

    const pitCurbL = new THREE.BoxGeometry(0.35, 0.6, 2.2);
    pitCurbL.translate(cx - 0.75, 1.2, 0);
    parts.push(pitCurbL);
    const pitCurbR = new THREE.BoxGeometry(0.35, 0.6, 2.2);
    pitCurbR.translate(cx + 0.75, 1.2, 0);
    parts.push(pitCurbR);

    for (const sz of [-2.4, -1.2, 1.2, 2.4]) {
      const sole = new THREE.BoxGeometry(0.45, 0.04, 0.45);
      sole.translate(cx, 1.12, sz);
      parts.push(sole);
      const bolt = new THREE.CylinderGeometry(0.025, 0.025, 0.12, 6);
      bolt.translate(cx, 1.18, sz);
      parts.push(bolt);
    }
  }

  for (const rx of [-3.8, 3.8]) {
    const rz = -4.2;
    const pad = new THREE.CylinderGeometry(1.1, 1.2, 0.45, 16);
    pad.translate(rx, 0.225, rz);
    parts.push(pad);
  }

  const nonIndexedParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexedParts, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 7. Air Compressor High-Pressure Receivers & Header (Rust/Steel)
export function createAirCompressorReceiversGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (const rx of [-3.8, 3.8]) {
    const rz = -4.2;
    const vessel = new THREE.CylinderGeometry(0.8, 0.8, 3.6, 16);
    vessel.translate(rx, 0.45 + 1.8, rz);
    parts.push(vessel);

    const topHead = new THREE.SphereGeometry(0.8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    topHead.translate(rx, 0.45 + 3.6, rz);
    parts.push(topHead);

    for (const gy of [1.4, 2.6, 3.8]) {
      const band = new THREE.CylinderGeometry(0.82, 0.82, 0.08, 16);
      band.translate(rx, gy, rz);
      parts.push(band);
    }

    const neck = new THREE.CylinderGeometry(0.08, 0.08, 0.35, 8);
    neck.translate(rx, 4.85, rz);
    parts.push(neck);
    const valve = new THREE.BoxGeometry(0.24, 0.28, 0.24);
    valve.translate(rx, 5.15, rz);
    parts.push(valve);

    const drain = new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8);
    drain.rotateZ(Math.PI / 2);
    drain.translate(rx, 0.65, rz + 0.85);
    parts.push(drain);
  }

  const headerLen = 8.8;
  const header = new THREE.CylinderGeometry(0.15, 0.15, headerLen, 12);
  header.rotateZ(Math.PI / 2);
  header.translate(0, 3.2, -4.2);
  parts.push(header);

  for (const px of [-3.2, 0, 3.2]) {
    const stanchion = new THREE.BoxGeometry(0.12, 3.2, 0.12);
    stanchion.translate(px, 1.6, -4.2);
    parts.push(stanchion);
  }

  const nonIndexedParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexedParts, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 8. Baum Jig Washer Concrete Structure & Launders
export function createBaumWasherBentsGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const tankLen = 7.6;
  const tankW = 3.8;

  const cradle = new THREE.BoxGeometry(tankW + 0.6, 0.7, tankLen + 0.6);
  cradle.translate(0, 0.35, 0);
  parts.push(cradle);

  const dewaterBed = new THREE.BoxGeometry(tankW - 0.4, 0.6, 2.2);
  dewaterBed.translate(0, 1.2, tankLen / 2 + 1.6);
  parts.push(dewaterBed);

  const flume = new THREE.BoxGeometry(0.7, 0.45, tankLen + 4.0);
  flume.translate(tankW / 2 + 1.5, 0.225, 1.0);
  parts.push(flume);

  for (const bz of [-tankLen / 2 - 1.0, 0, tankLen / 2 + 2.5]) {
    for (const bx of [-tankW / 2 - 1.8, tankW / 2 + 2.2]) {
      const col = new THREE.BoxGeometry(0.6, 6.4, 0.6);
      col.translate(bx, 3.2, bz);
      parts.push(col);
    }
    const girder = new THREE.BoxGeometry(tankW + 4.6, 0.6, 0.5);
    girder.translate(0.2, 6.4, bz);
    parts.push(girder);
  }

  const nonIndexedParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexedParts, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 9. Baum Jig Washer Steel Machinery (Pulsation Chambers, Screens, Elevator Sumps)
export function createBaumWasherMachineryGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const tankLen = 7.6;
  const tankW = 3.8;
  const tankH = 2.6;

  for (const rz of [-2.8, 2.8]) {
    const sump = new THREE.BoxGeometry(1.4, 1.2, 1.4);
    sump.translate(tankW / 2 + 0.5, 0.6, rz);
    parts.push(sump);
    const trunk = new THREE.BoxGeometry(0.65, 4.2, 0.75);
    trunk.translate(tankW / 2 + 0.5, 2.7, rz);
    parts.push(trunk);
    const driveHead = new THREE.BoxGeometry(0.85, 0.7, 0.95);
    driveHead.translate(tankW / 2 + 0.5, 5.0, rz);
    parts.push(driveHead);
  }

  for (const sx of [-tankW / 2, tankW / 2]) {
    const wall = new THREE.BoxGeometry(0.08, tankH, tankLen);
    wall.translate(sx, 0.7 + tankH / 2, 0);
    parts.push(wall);
    for (let sz = -tankLen / 2 + 0.8; sz < tankLen / 2; sz += 1.2) {
      const stiff = new THREE.BoxGeometry(0.12, tankH, 0.08);
      stiff.translate(sx + (sx > 0 ? 0.06 : -0.06), 0.7 + tankH / 2, sz);
      parts.push(stiff);
    }
  }

  for (const ez of [-tankLen / 2, tankLen / 2]) {
    const endWall = new THREE.BoxGeometry(tankW, tankH, 0.08);
    endWall.translate(0, 0.7 + tankH / 2, ez);
    parts.push(endWall);
  }

  for (const pz of [-2.2, 0, 2.2]) {
    const chamber = new THREE.BoxGeometry(0.9, 1.8, 1.6);
    chamber.translate(-tankW / 2 - 0.45, 0.7 + 1.2, pz);
    parts.push(chamber);
    const elbow = new THREE.CylinderGeometry(0.14, 0.14, 0.9, 8);
    elbow.translate(-tankW / 2 - 0.45, 0.7 + 2.3, pz);
    parts.push(elbow);
  }

  const airManifold = new THREE.CylinderGeometry(0.16, 0.16, tankLen, 12);
  airManifold.rotateX(Math.PI / 2);
  airManifold.translate(-tankW / 2 - 0.45, 0.7 + 2.8, 0);
  parts.push(airManifold);

  const screen = new THREE.BoxGeometry(tankW - 0.4, 0.04, tankLen - 0.4);
  screen.translate(0, 0.7 + 1.1, 0);
  parts.push(screen);

  const weirLip = new THREE.BoxGeometry(tankW - 0.6, 0.08, 0.9);
  weirLip.rotateX(0.2);
  weirLip.translate(0, 0.7 + tankH - 0.3, tankLen / 2 + 0.4);
  parts.push(weirLip);

  const nonIndexedParts = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexedParts, false);
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  return merged;
}

// 10. Block 71 School Gymnasium (端島小中学校体育館) Architecture & Steel Trusses
export {
  createBlock71ConcreteGeometry,
  createBlock71SteelTrussGeometry,
  createBlock71GymInteriorGeometry,
  createBlock71GroundFloorInteriorGeometry,
} from "./hashimaBlock71Geometry";

// 11. Block 65 & Hashima Park Courtyard (65号棟・端島公園) Megastructure Complex
export {
  createBlock65ConcreteGeometry,
  createBlock65CourtyardGeometry,
  createBlock65RooftopNurseryGeometry,
  createBlock65InteriorsGeometry,
  createBlock65TrimGeometry,
  createBlock65BridgesGeometry,
  createSchool70BridgeGeometry,
  createBlock65MetalDetailGeometry,
  createBlock65VegetationGeometry,
  createBlock65DebrisGeometry,
} from "./hashimaBlock65Geometry";

// 12. Block 57 Miyanoshita Residential & Commercial Ruins (57号棟)
export {
  createBlock57ConcreteRuinGeometry,
  createBlock57CollapseSlabsGeometry,
  createBlock57MetalShoringGeometry,
  createBlock57DebrisGeometry,
  createBlock57VegetationGeometry,
} from "./hashimaBlock57Geometry";

// 13. Blocks 68 & 69 Hospital Complex (68号棟 隔離病棟 · 69号棟 端島病院)
export {
  createHospitalConcreteGeometry,
  createHospitalInteriorsGeometry,
  createHospitalMedicalPropsGeometry,
  createHospitalMetalDetailGeometry,
  createHospitalDebrisGeometry,
  createHospitalVegetationGeometry,
} from "./hashimaHospitalGeometry";

// 14. Building 111 Coal-Washing Blower Machinery Room (111号施設 水洗機ブロワー室)
export {
  createBlowerConcreteGeometry,
  createBlowerMachineryGeometry,
  createBlowerSteelGeometry,
  createBlowerDebrisGeometry,
  createBlowerVegetationGeometry,
} from "./hashimaBlowerGeometry";

// 15. Dolphin-South Coal Sorting Terrace & Pipe Yard (ドルフィン南選炭テラス・配管ヤード · OSM 507180772)
export {
  createDolphinSouthConcreteGeometry,
  createDolphinSouthSteelGeometry,
  createDolphinSouthPipesGeometry,
  createDolphinSouthDebrisGeometry,
  createDolphinSouthVegetationGeometry,
} from "./hashimaDolphinSouthGeometry";

// 16. Shaft 2 Coal Bunker & Screening Hall (二坑口桟橋・石炭積込設備 · OSM 507180764)
export {
  createShaft2ConcreteGeometry,
  createShaft2SteelGeometry,
  createShaft2MachineryGeometry,
  createShaft2DebrisGeometry,
  createShaft2VegetationGeometry,
} from "./hashimaShaft2BunkerGeometry";

// 17. South-East Seawall Workshop Ruins (南東岸壁作業場跡 · OSM 507180773)
export {
  createWorkshopConcreteGeometry,
  createWorkshopSteelGeometry,
  createWorkshopMachineryGeometry,
  createWorkshopDebrisGeometry,
  createWorkshopVegetationGeometry,
  WORKSHOP_POINTS_2D,
  toWorkshopWorld,
} from "./hashimaSoutheastWorkshopGeometry";

// 18. General Colliery Management Building (総合事務所跡 · OSM 507180766)
export {
  createOfficeConcreteGeometry,
  createOfficeBrickGeometry,
  createOfficeSteelGeometry,
  createOfficeTileGeometry,
  createOfficeDebrisGeometry,
  createOfficeVegetationGeometry,
  OFFICE_SURVEY_POINTS,
  toOfficeWorld,
} from "./hashimaManagementOfficeGeometry";

// 19. Colliery Meeting Hall (鉱山会議室 / 107号施設 · Facility 107 · OSM 507180767)
export {
  createMeetingConcreteGeometry,
  createMeetingSteelGeometry,
  createMeetingInteriorGeometry,
  createMeetingDebrisGeometry,
  createMeetingVegetationGeometry,
  MEETING_SURVEY_POINTS,
  toMeetingWorld,
} from "./hashimaMeetingHallGeometry";

// 20. Southern Prow Service Hall & Workshop Ruins (南舳先サービスホール・製缶鍛冶工場跡 · OSM 507180774)
export {
  createProwConcreteGeometry,
  createProwSteelGeometry,
  createProwInteriorGeometry,
  createProwDebrisGeometry,
  createProwVegetationGeometry,
  PROW_SURVEY_POINTS,
  toProwWorld,
} from "./hashimaSouthernProwGeometry";

// 21. Block 3 Senior Management Housing (3号棟・幹部職員社宅 · OSM 190946506)
export {
  createBlock3ConcreteGeometry,
  createBlock3SteelGeometry,
  createBlock3InteriorGeometry,
  createBlock3DebrisGeometry,
  createBlock3VegetationGeometry,
} from "./hashimaBlock3Geometry";

// 22. Block 8 Upper Ridge Housing & Ueburo Bathhouse (8号棟・上風呂・職員社宅 · OSM 507180736)
export {
  createBlock8ConcreteGeometry,
  createBlock8TimberGeometry,
  createBlock8SteelGeometry,
  createBlock8DebrisGeometry,
  createBlock8VegetationGeometry,
} from "./hashimaBlock8Geometry";




