import * as THREE from "three";

/**
 * VORON-2 — THE DEAD FREQUENCY
 * Authoritative spatial master plan for Case 14.
 *
 * Every mesh, collider and map element in the case is derived from the
 * definitions in this file. There are no parallel coordinate sets.
 *
 * Site datum: Y = 0.0 (forest floor clearing)
 * Arrays:      low band 275 m x 140 m at Z = -168; high band 140 m x 90 m at Z = -150
 * Technical:   receiver R-1, signal hall S-1, command K-1, power district
 * Settlement:  barracks, officers, administration, mess, medical, club, workshop
 * Underground: B1 -4.5 m, B2 -9.0 m, B3 -13.5 m
 */

export type Rect = readonly [number, number, number, number]; // x0, z0, x1, z1

export const rectX0 = (r: Rect) => Math.min(r[0], r[2]);
export const rectX1 = (r: Rect) => Math.max(r[0], r[2]);

/** Split a slab rect around stair/open-shaft openings so floors are never sealed.
 *  Each hole is subtracted in four non-overlapping strips; the result tiles the
 *  remainder exactly, which keeps slab geometry watertight. */
export function slabPieces(rect: Rect, holes: Rect[]): Rect[] {
  let pieces: Rect[] = [rect];
  for (const hole of holes) {
    const hx0 = rectX0(hole); const hx1 = rectX1(hole);
    const hz0 = rectZ0(hole); const hz1 = rectZ1(hole);
    const next: Rect[] = [];
    for (const p of pieces) {
      const px0 = rectX0(p); const px1 = rectX1(p);
      const pz0 = rectZ0(p); const pz1 = rectZ1(p);
      const ix0 = Math.max(px0, hx0); const ix1 = Math.min(px1, hx1);
      const iz0 = Math.max(pz0, hz0); const iz1 = Math.min(pz1, hz1);
      if (ix1 <= ix0 || iz1 <= iz0) { next.push(p); continue; }
      if (ix0 > px0) next.push([px0, pz0, ix0, pz1]);
      if (ix1 < px1) next.push([ix1, pz0, px1, pz1]);
      if (iz0 > pz0) next.push([ix0, pz0, ix1, iz0]);
      if (iz1 < pz1) next.push([ix0, iz1, ix1, pz1]);
    }
    pieces = next;
  }
  return pieces;
}
export const rectZ0 = (r: Rect) => Math.min(r[1], r[3]);
export const rectZ1 = (r: Rect) => Math.max(r[1], r[3]);
export const rectCenter = (r: Rect): [number, number] => [
  (r[0] + r[2]) / 2,
  (r[1] + r[3]) / 2,
];
export const rectContains = (r: Rect, x: number, z: number, pad = 0) =>
  x >= rectX0(r) - pad && x <= rectX1(r) + pad && z >= rectZ0(r) - pad && z <= rectZ1(r) + pad;

export const VORON_WORLD_BOUNDS = {
  minX: -215,
  maxX: 285,
  minZ: -205,
  maxZ: 258,
};

export const VORON_SPAWN = {
  position: [0, 0.0, 238] as [number, number, number],
  yaw: 0,
  pitch: 0.02,
};

export const VORON_LAMP_POSITION: [number, number, number] = [14, 0.0, 208];

/* ------------------------------------------------------------------ */
/* Arrays                                                              */
/* ------------------------------------------------------------------ */

export interface ArraySpec {
  id: string;
  designation: string;
  title: string;
  cyrillic: string;
  band: string;
  x0: number;
  x1: number;
  z: number;
  height: number;
  mastXs: number[];
  /** distance from the reflector screen to the driven dipole plane */
  standoff: number;
  bayWidth: number;
  rowSpacing: number;
  reflector: string;
  note: string;
}

export const VORON_ARRAYS: ArraySpec[] = [
  {
    id: "array-low",
    designation: "ANT-1",
    title: "Low-Band Receiving Curtain",
    cyrillic: "Антенна НЧ-1 · Приёмная",
    band: "5.5 – 9.0 MHz",
    x0: -170,
    x1: 105,
    z: -168,
    height: 140,
    mastXs: [-170, -101, -32, 37, 105],
    standoff: 6.5,
    bayWidth: 6.2,
    rowSpacing: 12,
    reflector: "Galvanised vertical wire reflector on mast-supported rails",
    note:
      "Five lattice masts carry the 140 m curtain. Cage dipoles are hung 6.5 m forward of the reflector screen on stand-off beams and fed by open ladder line.",
  },
  {
    id: "array-high",
    designation: "ANT-2",
    title: "High-Band Receiving Curtain",
    cyrillic: "Антенна ВЧ-2 · Приёмная",
    band: "9.0 – 17.5 MHz",
    x0: 118,
    x1: 258,
    z: -150,
    height: 90,
    mastXs: [118, 188, 258],
    standoff: 5.0,
    bayWidth: 4.4,
    rowSpacing: 10,
    reflector: "Galvanised vertical wire reflector on mast-supported rails",
    note:
      "The shorter curtain shares the same engineering language as ANT-1: three masts, wire reflector, open-wire feeders into the cable head house.",
  },
];

/** Elevated inspection gallery on the westernmost low-band bay. */
export const VORON_GALLERY = {
  y: 12,
  rect: [-170, -156, -101, -150] as Rect,
  stair: [-151, -150, -131, -146] as Rect,
  railingY: 12.9,
};

export const VORON_ARRAY_FOUNDATIONS: { x: number; z: number; w: number; d: number }[] = [
  ...VORON_ARRAYS.flatMap(a => {
    const half = a.id === "array-low" ? 3.9 - 2.2 * .9 / a.height : 3.25 - 1.8 * .9 / a.height;
    return a.mastXs.flatMap(x => [-1, 1].flatMap(sx => [-1, 1].map(sz =>
      ({ x: x + sx * half, z: a.z + sz * half, w: 2.15, d: 2.15 }))));
  }),
];

/* ------------------------------------------------------------------ */
/* Buildings                                                           */
/* ------------------------------------------------------------------ */

export type RoomKind =
  | "corridor"
  | "vestibule"
  | "guard"
  | "receiver"
  | "rack"
  | "comms"
  | "office"
  | "archive"
  | "store"
  | "workshop"
  | "plant"
  | "generator"
  | "switchgear"
  | "control"
  | "ops"
  | "map"
  | "briefing"
  | "barracks"
  | "mess"
  | "kitchen"
  | "medical"
  | "club"
  | "cinema"
  | "supply"
  | "stairs"
  | "vault"
  | "recording"
  | "classified"
  | "investigation"
  | "decon"
  | "gallery"
  | "lab"
  | "substation";

export interface DoorSpec {
  side: "n" | "s" | "e" | "w";
  at: number;
  width?: number;
  /** 0 for a door opening; windows are generated separately */
  height?: number;
}

export interface RoomSpec {
  id: string;
  name: string;
  cyrillic?: string;
  kind: RoomKind;
  rect: Rect;
  doors?: DoorSpec[];
  note?: string;
  secret?: boolean;
}

export interface LevelSpec {
  label: string;
  y: number;
  height: number;
  rooms: RoomSpec[];
}

export interface BuildingSpec {
  id: string;
  number: string;
  title: string;
  cyrillic: string;
  role: string;
  category: "technical" | "command" | "residential" | "utility" | "security";
  rect: Rect;
  levels: LevelSpec[];
  roofY: number;
  roof: "flat" | "gable";
  finish: "brick" | "render" | "concrete" | "steel";
  doors: DoorSpec[];
  condition: string;
  anchorId?: string;
}

const door = (side: DoorSpec["side"], at: number, width = 2.2): DoorSpec => ({ side, at, width });

export const VORON_RECEIVER_RACK_X = [-9.45, -4.75, -.05, 4.05] as const;
export const VORON_RECEIVER_RACK_Z = [-90.5, -86.9, -83.3, -79.7, -76.1] as const;
export const VORON_RECEIVER_BAY_A_RACKS = [
  ...Array.from({ length: 7 }, (_, i) => ({ x: -24.35, z: -95.2 + i * 1.5 })),
  ...Array.from({ length: 9 }, (_, i) => ({ x: -36.4, z: -95.2 + i * 1.5 })),
] as const;
export const VORON_SIGNAL_CONSOLE_X = [-40, -35, -30, -25] as const;
export const VORON_SIGNAL_CONSOLE_Z = [-112, -108] as const;

export const VORON_BUILDINGS: BuildingSpec[] = [
  /* ---------------- RECEIVER COMPLEX ---------------- */
  {
    id: "receiver-r1",
    number: "R-1",
    title: "Radar Receiver Hall",
    cyrillic: "Приёмный корпус Р-1",
    role:
      "Main receiving hall, signal-processing bays, cipher equipment and the protected stair to the underground technical levels.",
    category: "technical",
    rect: [-52, -100, 8, -48],
    roofY: 12.4,
    roof: "flat",
    finish: "brick",
    doors: [door("s", -8, 2.6), door("e", -76, 2.0), door("n", -46, 2.0)],
    condition:
      "Roof membrane failed over the eastern bay; rack rows survive with cabling intact. Glazing largely lost.",
    anchorId: "anchor-receiver-log",
    levels: [
      {
        label: "Ground · Receiver Hall",
        y: 0.15,
        height: 11.0,
        rooms: [
          {
            id: "r1-hall",
            name: "Main Receiver Hall",
            cyrillic: "Главный приёмный зал",
            kind: "receiver",
            rect: [-14, -100, 8, -54],
            doors: [door("s", -8, 3.0), door("w", -74, 2.4)],
            note:
              "Double-height hall: nineteen receiver racks in four rows, overhead cable trays, coolant manifold along the north wall.",
          },
          { id: "r1-vestibule", name: "South Vestibule", cyrillic: "Тамбур", kind: "vestibule", rect: [-14, -54, 8, -48], doors: [door("s", -8, 2.6), door("n", -8, 3.0)] },
          { id: "r1-equip-a", name: "Receiver Bay A", cyrillic: "Аппаратный зал А", kind: "rack", rect: [-38, -100, -22, -78], doors: [door("e", -84, 1.8), door("w", -97.5, 2.0)], note: "Sixteen R-250 receiver bays, spare valve store, test benches." },
          { id: "r1-cipher", name: "Cipher & Teleprinter Room", cyrillic: "Шифровальный зал", kind: "comms", rect: [-38, -78, -22, -60], doors: [door("e", -66, 1.8), door("w", -66, 1.6)], note: "Teleprinter tables, key cabinets, one-way acoustic lining." },
          { id: "r1-stair-b1", name: "Protected Descent Vestibule", cyrillic: "Защищённый спуск", kind: "stairs", rect: [-52, -100, -38, -80], doors: [door("n", -46, 2.0), door("e", -97.5, 2.0)], note: "Level entrance at the north end; a guarded central flight descends to the B1 landing." },
          { id: "r1-workshop", name: "Instrument Workshop", cyrillic: "Мастерская КИП", kind: "workshop", rect: [-52, -80, -38, -58], doors: [door("e", -66, 1.6)], note: "Valve test rig, oscilloscope bench, component drawers." },
          { id: "r1-service", name: "Cable Service Room", cyrillic: "Кабельная", kind: "plant", rect: [-52, -58, -38, -48], doors: [door("e", -54, 1.6)] },
          { id: "r1-store", name: "Spares Store", cyrillic: "Склад ЗИП", kind: "store", rect: [-38, -60, -22, -48], doors: [door("e", -54, 1.6), door("w", -54, 1.6)] },
          { id: "r1-corridor", name: "Annex Corridor", cyrillic: "Коридор", kind: "corridor", rect: [-22, -88, -14, -48], doors: [door("n", -18, 1.8), door("e", -74, 1.8), door("w", -84, 1.8), door("w", -66, 1.8), door("w", -54, 1.6)] },
          { id: "r1-stair-1f", name: "Stair to Administration Floor", cyrillic: "Лестница на второй этаж", kind: "stairs", rect: [-22, -100, -14, -88], doors: [door("s", -18, 1.8)] },
        ],
      },
      {
        label: "Upper · Analysis Gallery",
        y: 6.15,
        height: 6.25,
        rooms: [
          { id: "r1-gallery", name: "Hall Analysis Gallery", cyrillic: "Балкон анализа", kind: "gallery", rect: [-14, -60, 8, -54], doors: [door("w", -57, 1.6)] },
          { id: "r1-upper-landing", name: "Upper Stair Landing", cyrillic: "Лестничная площадка", kind: "stairs", rect: [-22, -100, -14, -96], doors: [door("s", -18, 1.8)] },
          { id: "r1-office", name: "Chief Engineer's Office", cyrillic: "Кабинет главного инженера", kind: "office", rect: [-38, -100, -22, -78], doors: [door("w", -86, 1.4), door("e", -86, 1.4)] },
          { id: "r1-lab", name: "Signal Analysis Laboratory", cyrillic: "Лаборатория сигналов", kind: "lab", rect: [-38, -78, -22, -58], doors: [door("w", -66, 1.6), door("e", -67, 1.6)] },
          { id: "r1-archive", name: "Technical Archive", cyrillic: "Технический архив", kind: "archive", rect: [-52, -78, -38, -58], doors: [door("e", -66, 1.6)] },
          { id: "r1-drawing", name: "Technical Drawing Room", cyrillic: "Чертёжная", kind: "office", rect: [-52, -100, -38, -78], doors: [door("e", -86, 1.4)] },
          { id: "r1-records", name: "Maintenance Records", cyrillic: "Журнал ремонта", kind: "archive", rect: [-52, -58, -38, -48], doors: [door("e", -54, 1.6)] },
          { id: "r1-upper-store", name: "Signal Component Store", cyrillic: "Склад деталей", kind: "store", rect: [-38, -58, -22, -48], doors: [door("e", -54, 1.6), door("w", -54, 1.6)] },
          { id: "r1-gallery-corridor", name: "Upper Corridor", cyrillic: "Коридор 2 этажа", kind: "corridor", rect: [-22, -96, -14, -48], doors: [door("n", -18, 1.8), door("w", -86, 1.6), door("w", -67, 1.6), door("w", -54, 1.6), door("e", -57, 1.6)] },
        ],
      },
    ],
  },
  {
    id: "signal-s1",
    number: "S-1",
    title: "Signal-Processing Hall",
    cyrillic: "Зал обработки сигнала С-1",
    role:
      "Wideband signal-processing hall and cable head chamber feeding the receiver complex from the antenna field.",
    category: "technical",
    rect: [-52, -116, -14, -104],
    roofY: 9.2,
    roof: "flat",
    finish: "concrete",
    doors: [door("s", -32, 2.4), door("s", -16, 2.0), door("n", -48, 2.0)],
    condition: "Concrete shell intact; service grilles corroded and several filter valves missing.",
    levels: [
      {
        label: "Ground · Processing Hall",
        y: 0.15,
        height: 9.0,
        rooms: [
          { id: "s1-hall", name: "Signal-Processing Hall", cyrillic: "Зал обработки", kind: "rack", rect: [-44, -116, -22, -104], doors: [door("s", -32, 2.4), door("w", -110, 1.8), door("e", -110, 1.8)], note: "Eight modular filter consoles, patching and chart recorders under a suspended cable ladder." },
          { id: "s1-cablehead", name: "Cable Head Chamber", cyrillic: "Кабельный ввод", kind: "plant", rect: [-52, -116, -44, -104], doors: [door("n", -48, 2.0), door("e", -110, 1.8)], note: "Feeder terminations, surge arrestors and isolated cable test bench." },
          { id: "s1-corridor", name: "Service Spine", cyrillic: "Служебный коридор", kind: "corridor", rect: [-22, -116, -18, -104], doors: [door("w", -110, 1.8), door("e", -113, 1.6), door("e", -107, 1.6)] },
          { id: "s1-control", name: "Signal Control Booth", cyrillic: "Пультовая", kind: "control", rect: [-18, -116, -14, -110], doors: [door("w", -113, 1.6)], note: "Supervision desk and calibration instruments." },
          { id: "s1-vestibule", name: "South Airlock", cyrillic: "Тамбур", kind: "vestibule", rect: [-18, -110, -14, -104], doors: [door("s", -16, 2.0), door("w", -107, 1.6)] },
        ],
      },
    ],
  },
  {
    id: "command-k1",
    number: "K-1",
    title: "Command & Communications Centre",
    cyrillic: "Командно-связной центр К-1",
    role:
      "Fortified operations centre: secure vestibule, operations room, communications switch, map room, briefing chamber and document archive.",
    category: "command",
    // The east edge carries a compact protected stair core. Keeping the core
    // inside the command-centre envelope avoids presenting it as a second
    // standalone building in the service gap toward U-1.
    rect: [44, -96, 103, -44],
    roofY: 8.6,
    roof: "flat",
    finish: "concrete",
    doors: [door("s", 63, 2.4), door("e", -54, 2.0)],
    condition:
      "Blast door seated in its frame; operations room consoles and wall plot survive under a collapsed ceiling grid.",
    anchorId: "anchor-ops-log",
    levels: [
      {
        label: "Ground · Operations",
        y: 0.15,
        height: 4.4,
        rooms: [
          { id: "k1-vestibule", name: "Secure Vestibule", cyrillic: "Контрольно-пропускной тамбур", kind: "vestibule", rect: [56, -56, 70, -44], doors: [door("s", 63, 2.4), door("n", 63, 2.0)] },
          { id: "k1-guard", name: "Guard Station", cyrillic: "Пост охраны", kind: "guard", rect: [44, -56, 56, -44], doors: [door("e", -50, 1.2)] },
          { id: "k1-corridor", name: "Operations Corridor", cyrillic: "Коридор", kind: "corridor", rect: [44, -64, 96, -56], doors: [door("w", -60, 1.8), door("e", -60, 1.8), door("n", 102, 1.6)] },
          { id: "k1-ops", name: "Operations Room", cyrillic: "Оперативный зал", kind: "ops", rect: [66, -96, 94, -64], doors: [door("s", 80, 2.2)], note: "Raised plotting dais, thirteen console positions, wall-sized situation plot." },
          { id: "k1-comms", name: "Communications Switching Room", cyrillic: "Аппаратная связи", kind: "comms", rect: [44, -96, 64, -76], doors: [door("s", 52, 1.8)], note: "HF transceivers, telegraph switchboard, crypto cabinets." },
          { id: "k1-map", name: "Map & Plotting Room", cyrillic: "Картографический зал", kind: "map", rect: [44, -74, 64, -64], doors: [door("s", 54, 1.6)] },
          { id: "k1-briefing", name: "Briefing Chamber", cyrillic: "Зал инструктажа", kind: "briefing", rect: [70, -54, 84, -44], doors: [door("n", 76, 1.6)] },
          { id: "k1-supervisor", name: "Supervisor's Office", cyrillic: "Кабинет начальника", kind: "office", rect: [84, -54, 96, -44], doors: [door("n", 90, 1.4)] },
          { id: "k1-stair-b2", name: "Protected Stair to B2", cyrillic: "Защищённая лестница", kind: "stairs", rect: [96, -88, 103, -64], doors: [door("w", -76, 1.4)] },
        ],
      },
      {
        label: "Upper · Staff Floor",
        y: 4.55,
        height: 3.6,
        rooms: [
          { id: "k1-office-open", name: "Staff Office", cyrillic: "Общий отдел", kind: "office", rect: [44, -96, 70, -64], doors: [door("e", -80, 1.6)] },
          { id: "k1-docarchive", name: "Document Archive", cyrillic: "Архив документов", kind: "archive", rect: [72, -96, 96, -76], doors: [door("s", 84, 1.6)] },
          { id: "k1-emergency", name: "Emergency Communications Room", cyrillic: "Резервная связь", kind: "comms", rect: [72, -74, 96, -64], doors: [door("w", -69, 1.4)] },
          { id: "k1-corridor-1f", name: "Upper Corridor", cyrillic: "Коридор 2 этажа", kind: "corridor", rect: [70, -76, 96, -70], doors: [door("w", -73, 1.6)] },
        ],
      },
    ],
  },

  /* ---------------- UTILITY DISTRICT ---------------- */
  {
    id: "switchhouse-u1",
    number: "U-1",
    title: "Main Switch House",
    cyrillic: "Главный распределительный пункт У-1",
    role: "Primary 6 kV switchgear, relay panels and the site's main distribution board.",
    category: "utility",
    // U-1 is the west switchgear wing of the same P-1 substation building.
    // It shares the east wall line with P-1 instead of floating across a road.
    rect: [112, -88, 145, -64],
    roofY: 5.2,
    roof: "flat",
    finish: "brick",
    // The switchgear wing is serviced from the yard side; the south entrance
    // belongs to the shared P-1 control frontage and gate approach.
    doors: [door("n", 126, 2.0)],
    condition: "Switchgear cells open; relay panels intact; cable basement dry.",
    levels: [
      {
        label: "Ground · Switchgear",
        y: 0.15,
        height: 4.8,
        rooms: [
          { id: "u1-hall", name: "Switchgear Hall", cyrillic: "Зал распределительных устройств", kind: "switchgear", rect: [114, -86, 137, -66], doors: [door("n", 126, 2.0)], note: "Two rows of 6 kV oil circuit-breaker cells, busbar gallery above." },
          { id: "u1-control", name: "Relay & Control Room", cyrillic: "Релейный зал", kind: "control", rect: [137, -86, 143, -66], doors: [door("e", -76, 1.4)] },
        ],
      },
    ],
  },
    {
    id: "substation-p1",
    number: "P-1",
    title: "110 kV Substation Control Building",
    cyrillic: "Квартал высоковольтного преобразования П-1",
    role: "Control room, 6 kV switchgear hall, relay protection and maintenance rooms for the 110 kV incoming line and transformer yard.",
    category: "utility",
    rect: [145, -88, 163, -64],
    roofY: 5.2,
    roof: "flat",
    finish: "concrete",
    doors: [door("s", 155, 2.0), door("n", 155, 1.8)],
    condition: "Control room intact; 6 kV switchgear cells open and drained; battery room scavenged; one incoming bay de-energised and tagged out.",
    anchorId: "anchor-substation-control",
    levels: [
      {
        label: "Ground · Switchyard Control",
        y: 0.15,
        height: 4.4,
        rooms: [
          { id: "p1-corridor", name: "Service Corridor", cyrillic: "Коридор", kind: "corridor", rect: [153, -82, 157, -64], doors: [door("s", 155, 2.0), door("n", 155, 1.6), door("w", -69, 1.4), door("w", -78, 1.4), door("e", -69, 1.4), door("e", -78, 1.4)], note: "Central circulation spine linking the south entrance, control room, relay room, battery room, workshop and switchgear hall." },
          { id: "p1-control", name: "Control Room", cyrillic: "Щит управления", kind: "control", rect: [145.4, -74, 153, -64], doors: [door("e", -69, 1.4)], note: "Control desks, analog metering panels and the 110 kV / 6 kV mimic diagram." },
          { id: "p1-relay", name: "Relay & Protection Room", cyrillic: "Релейная защита", kind: "control", rect: [145.4, -82, 153, -74], doors: [door("e", -78, 1.4)], note: "Protection relay cabinets, instrument transformer terminals and logbooks." },
          { id: "p1-battery", name: "Battery Room", cyrillic: "Аккумуляторная", kind: "plant", rect: [157, -74, 162.6, -64], doors: [door("w", -69, 1.4)], note: "Scavenged 220 V DC battery racks, exterior vent duct and drained acid containment tray." },
          { id: "p1-workshop", name: "Maintenance Workshop", cyrillic: "Мастерская", kind: "workshop", rect: [157, -82, 162.6, -74], doors: [door("w", -78, 1.4)], note: "Tool cabinet, workbench, cable splicing table and spare switchgear hardware." },
          { id: "p1-hall", name: "6 kV Switchgear Hall", cyrillic: "Распредустройство 6 кВ", kind: "switchgear", rect: [145.4, -87.6, 162.6, -82], doors: [door("s", 155, 1.6), door("n", 155, 1.8)], note: "6 kV distribution cubicles, floor cable trench, overhead busbars and north yard access." },
        ],
      },
    ],
  },
  { id: "generator-u2",
    number: "U-2",
    title: "Emergency Generator Hall",
    cyrillic: "Дизель-генераторная У-2",
    role: "Three standby diesel generating sets, day-tank room and exhaust stacks for the command bunker.",
    category: "utility",
    rect: [112, -26, 154, 4],
    roofY: 7.6,
    roof: "flat",
    finish: "steel",
    doors: [door("s", 120, 3.0), door("w", -16, 2.2)],
    condition: "Sets cold; one crankcase opened for inspection; exhaust lagging fallen.",
    levels: [
      {
        label: "Ground · Generator Hall",
        y: 0.15,
        height: 7.4,
        rooms: [
          { id: "u2-hall", name: "Generator Hall", cyrillic: "Машинный зал", kind: "generator", rect: [114, -24, 142, 2], doors: [door("s", 120, 3.0), door("w", -16, 1.8)], note: "Three 200 kW diesel alternators on inertia blocks." },
          { id: "u2-fuel", name: "Day-Tank Room", cyrillic: "Расходная топливная", kind: "plant", rect: [142, -24, 152, -8], doors: [door("w", -16, 1.4)] },
          { id: "u2-control", name: "Generator Control Room", cyrillic: "Пульт дизельной", kind: "control", rect: [142, -6, 152, 2], doors: [door("w", 0, 1.2)] },
        ],
      },
    ],
  },
  {
    id: "pump-u3",
    number: "U-3",
    title: "Water Pumping Station",
    cyrillic: "Насосная станция У-3",
    role: "Borehole pumps, pressure accumulator and fire main for the technical compound.",
    category: "utility",
    rect: [158, -22, 178, -4],
    roofY: 4.4,
    roof: "flat",
    finish: "brick",
    doors: [door("w", -13, 1.8)],
    condition: "Pump sets seized; accumulator vessel sound; floor drain blocked.",
    levels: [
      {
        label: "Ground · Pump Hall",
        y: 0.15,
        height: 4.2,
        rooms: [
          { id: "u3-hall", name: "Pump Hall", cyrillic: "Насосный зал", kind: "plant", rect: [160, -20, 176, -6], doors: [door("w", -13, 1.8)], note: "Two horizontal borehole pumps, pressure vessel, valve manifold." },
        ],
      },
    ],
  },
  {
    id: "cable-head-c1",
    number: "C-1",
    title: "Antenna Cable Head House",
    cyrillic: "Кабельный ввод C-1",
    role: "Weatherproof termination of the two receiving arrays, with surge arrestors and an underground feeder connection to the receiver complex.",
    category: "technical",
    rect: [-8, -134.5, 12, -123.5],
    roofY: 4.8,
    roof: "flat",
    finish: "concrete",
    doors: [
      { side: "s", at: 2, width: 2.4, height: 2.65 },
      { side: "e", at: -126.5, width: 1.8, height: 2.65 },
    ],
    condition: "Ceramic feedthroughs and surge arrestors intact; the termination benches remain accessible.",
    levels: [{
      label: "Ground · Cable Termination Room",
      y: 0.15,
      height: 4.4,
      rooms: [{
        id: "c1-termination",
        name: "Cable Termination Room",
        cyrillic: "Зал кабельного ввода",
        kind: "plant",
        rect: [-8, -134.5, 12, -123.5],
        doors: [{ side: "s", at: 2, width: 2.4 }, { side: "e", at: -126.5, width: 1.8 }],
        note: "Two feeder termination banks, ceramic standoffs, surge arrestors and buried outgoing cable duct.",
      }],
    }],
  },
  {
    id: "guard-g0",
    number: "G-0",
    title: "Checkpoint & Gatehouse",
    cyrillic: "КПП Ворон-2",
    role: "Vehicle checkpoint, guard room, issue desk and the site's Victorian return lamp.",
    category: "security",
    rect: [8, 214, 20, 224],
    roofY: 4.28,
    roof: "flat",
    finish: "brick",
    doors: [{ ...door("s", 13.6, 1.4), height: 2.65 }, { ...door("w", 219, 1.2), height: 2.65 }],
    condition: "Barrier arm lowered and seized; duty roster still pinned behind cracked glass.",
    anchorId: "anchor-gate-log",
    levels: [
      {
        label: "Ground · Checkpoint",
        y: 0.15,
        height: 3.92,
        rooms: [
          { id: "g0-room", name: "Guard Room", cyrillic: "Помещение охраны", kind: "guard", rect: [8.34, 214.34, 19.66, 223.66], doors: [door("s", 13.6, 1.4), door("w", 219, 1.2)], note: "Duty desk, telephone, pass ledger, barrier crank." },
        ],
      },
    ],
  },

  /* ---------------- SETTLEMENT ---------------- */
  {
    id: "officers-h1",
    number: "H-1",
    title: "Officers' Residence",
    cyrillic: "Дом офицерского состава",
    role: "Four senior officers' flats over a shared entrance hall and stores.",
    category: "residential",
    rect: [-174, 96, -148, 124],
    roofY: 7.6,
    roof: "gable",
    finish: "render",
    doors: [door("s", -162, 1.8)],
    condition: "Furniture overturned; upper landing window missing; stove flue intact.",
    levels: [
      {
        label: "Ground · Flats 1–2",
        y: 0.15,
        height: 3.2,
        rooms: [
          { id: "h1-hall", name: "Shared Entrance Hall", cyrillic: "Общий вестибюль", kind: "vestibule", rect: [-166, 110, -158, 124], doors: [door("s", -162, 1.6), door("n", -162, 1.6)] },
          { id: "h1-flat1", name: "Flat 1 · Living Room", cyrillic: "Квартира 1", kind: "barracks", rect: [-173, 100, -166, 122], doors: [door("e", 116, 1.2)] },
          { id: "h1-flat2", name: "Flat 2 · Living Room", cyrillic: "Квартира 2", kind: "barracks", rect: [-158, 100, -149, 122], doors: [door("w", 116, 1.2)] },
        ],
      },
      {
        label: "Upper · Flats 3–4",
        y: 3.35,
        height: 3.2,
        rooms: [
          { id: "h1-flat3", name: "Flat 3 · Bedroom", cyrillic: "Квартира 3", kind: "barracks", rect: [-173, 100, -149, 122], doors: [door("s", -162, 1.2)] },
        ],
      },
    ],
  },
  {
    id: "admin-h2",
    number: "H-2",
    title: "Garrison Administration",
    cyrillic: "Управление гарнизона",
    role: "Garrison commander's office, personnel records, pay office and duty room.",
    category: "residential",
    rect: [-140, 96, -112, 124],
    roofY: 7.6,
    roof: "gable",
    finish: "render",
    doors: [door("s", -126, 2.0)],
    condition: "Registry drawers emptied in haste; wall safe open and empty.",
    anchorId: "anchor-duty-roster",
    levels: [
      {
        label: "Ground · Offices",
        y: 0.15,
        height: 3.2,
        rooms: [
          { id: "h2-hall", name: "Orderly Hall", cyrillic: "Вестибюль", kind: "vestibule", rect: [-128, 98, -118, 108], doors: [door("s", -126, 2.0), door("n", -126, 1.4)] },
          { id: "h2-office", name: "Garrison Commander's Office", cyrillic: "Кабинет командира", kind: "office", rect: [-139, 98, -129, 116], doors: [door("e", 106, 1.4)] },
          { id: "h2-records", name: "Personnel Records", cyrillic: "Отдел кадров", kind: "archive", rect: [-139, 118, -113, 122], doors: [door("s", -126, 1.4)] },
          { id: "h2-duty", name: "Duty Room", cyrillic: "Дежурная часть", kind: "guard", rect: [-117, 110, -113, 122], doors: [door("w", 116, 1.2)] },
        ],
      },
      {
        label: "Upper · Staff Quarters",
        y: 3.35,
        height: 3.2,
        rooms: [
          { id: "h2-upper", name: "Staff Quarters", cyrillic: "Офицерские комнаты", kind: "barracks", rect: [-138, 98, -114, 122], doors: [door("s", -126, 1.2)] },
        ],
      },
    ],
  },
  {
    id: "mess-h3",
    number: "H-3",
    title: "Garrison Mess Hall",
    cyrillic: "Столовая гарнизона",
    role: "Dining hall for 180 personnel, kitchen, cold store and dishwash.",
    category: "residential",
    rect: [-104, 96, -74, 126],
    roofY: 6.4,
    roof: "gable",
    finish: "render",
    doors: [door("s", -89, 2.6), door("w", 106, 1.8)],
    condition: "Tables still set for a meal that was never served; kitchen copper stripped.",
    anchorId: "anchor-mess-roster",
    levels: [
      {
        label: "Ground · Dining",
        y: 0.15,
        height: 5.2,
        rooms: [
          { id: "h3-hall", name: "Dining Hall", cyrillic: "Обеденный зал", kind: "mess", rect: [-102, 98, -84, 124], doors: [door("s", -89, 2.6), door("e", 108, 1.8)], note: "Twelve long tables, bench seating, serving counter." },
          { id: "h3-kitchen", name: "Kitchen & Scullery", cyrillic: "Кухня и мойка", kind: "kitchen", rect: [-82, 98, -76, 124], doors: [door("w", 108, 1.6)] },
        ],
      },
    ],
  },
  {
    id: "medical-h4",
    number: "H-4",
    title: "Garrison Medical Station",
    cyrillic: "Медицинский пункт",
    role: "Examination room, four-bed ward, pharmacy and dental chair.",
    category: "residential",
    rect: [-66, 96, -44, 118],
    roofY: 5.0,
    roof: "flat",
    finish: "render",
    doors: [door("s", -55, 1.8)],
    condition: "Beds stripped; instruments sterilised and left in trays; oxygen cylinders empty.",
    levels: [
      {
        label: "Ground · Clinic",
        y: 0.15,
        height: 4.6,
        rooms: [
          { id: "h4-exam", name: "Examination Room", cyrillic: "Смотровой кабинет", kind: "medical", rect: [-64, 98, -55, 108], doors: [door("s", -59, 1.8), door("e", 104, 1.4)] },
          { id: "h4-ward", name: "Four-Bed Ward", cyrillic: "Палата", kind: "medical", rect: [-54, 98, -46, 116], doors: [door("w", 104, 1.4)] },
        ],
      },
    ],
  },
  {
    id: "barracks-h5",
    number: "H-5",
    title: "Barracks Block A",
    cyrillic: "Казарма А",
    role: "Three-storey other-rank barracks, wash room, drying room and equipment store.",
    category: "residential",
    rect: [-174, 44, -142, 78],
    roofY: 10.2,
    roof: "flat",
    finish: "brick",
    doors: [door("s", -158, 2.0)],
    condition: "Bunks intact, blankets folded; drying room still smells of coal smoke.",
    anchorId: "anchor-barracks-effects",
    levels: [
      {
        label: "Ground · Wash & Stores",
        y: 0.15,
        height: 3.1,
        rooms: [
          { id: "h5-hall", name: "Entrance Hall", cyrillic: "Вестибюль", kind: "vestibule", rect: [-162, 46, -154, 56], doors: [door("s", -158, 2.0), door("n", -158, 1.6)] },
          { id: "h5-wash", name: "Wash Room", cyrillic: "Умывальная", kind: "decon", rect: [-172, 46, -163, 68], doors: [door("e", 56, 1.4)] },
          { id: "h5-store", name: "Equipment Store", cyrillic: "Вещевой склад", kind: "store", rect: [-153, 60, -143, 76], doors: [door("w", 66, 1.4)] },
          { id: "h5-drying", name: "Drying Room", cyrillic: "Сушилка", kind: "plant", rect: [-172, 70, -160, 76], doors: [door("e", 73, 1.2)] },
          { id: "h5-stair", name: "Barracks Stair", cyrillic: "Лестница", kind: "stairs", rect: [-162, 56, -154, 64], doors: [door("s", -158, 1.4)] },
        ],
      },
      {
        label: "First Floor · Squad Bays",
        y: 3.3,
        height: 3.1,
        rooms: [
          { id: "h5-bay1", name: "Squad Bay 1", cyrillic: "Кубрик 1", kind: "barracks", rect: [-172, 46, -154, 76], doors: [door("e", 60, 1.4)] },
          { id: "h5-bay2", name: "Squad Bay 2", cyrillic: "Кубрик 2", kind: "barracks", rect: [-152, 46, -144, 76], doors: [door("w", 60, 1.4)] },
        ],
      },
      {
        label: "Second Floor · Squad Bays",
        y: 6.45,
        height: 3.1,
        rooms: [
          { id: "h5-bay3", name: "Squad Bay 3", cyrillic: "Кубрик 3", kind: "barracks", rect: [-172, 46, -144, 76], doors: [door("s", -158, 1.4)] },
        ],
      },
    ],
  },
  {
    id: "barracks-h6",
    number: "H-6",
    title: "Barracks Block B",
    cyrillic: "Казарма Б",
    role: "Three-storey barracks with a company office and arms store.",
    category: "residential",
    rect: [-136, 44, -104, 78],
    roofY: 10.2,
    roof: "flat",
    finish: "brick",
    doors: [door("s", -120, 2.0)],
    condition: "Arms store door forced; weapon racks empty; windows mostly intact.",
    levels: [
      {
        label: "Ground · Company Office",
        y: 0.15,
        height: 3.1,
        rooms: [
          { id: "h6-hall", name: "Entrance Hall", cyrillic: "Вестибюль", kind: "vestibule", rect: [-124, 46, -116, 56], doors: [door("s", -120, 2.0), door("n", -120, 1.6)] },
          { id: "h6-office", name: "Company Office", cyrillic: "Канцелярия роты", kind: "office", rect: [-134, 46, -125, 64], doors: [door("e", 58, 1.4)] },
          { id: "h6-arms", name: "Arms Store", cyrillic: "Оружейная", kind: "store", rect: [-115, 58, -106, 76], doors: [door("w", 66, 1.4)] },
          { id: "h6-stair", name: "Barracks Stair", cyrillic: "Лестница", kind: "stairs", rect: [-124, 56, -116, 64], doors: [door("s", -120, 1.4)] },
        ],
      },
      {
        label: "First Floor · Squad Bays",
        y: 3.3,
        height: 3.1,
        rooms: [
          { id: "h6-bay1", name: "Squad Bay 4", cyrillic: "Кубрик 4", kind: "barracks", rect: [-134, 46, -114, 76], doors: [door("s", -120, 1.4)] },
        ],
      },
      {
        label: "Second Floor · Squad Bays",
        y: 6.45,
        height: 3.1,
        rooms: [
          { id: "h6-bay2", name: "Squad Bay 5", cyrillic: "Кубрик 5", kind: "barracks", rect: [-134, 46, -106, 76], doors: [door("s", -120, 1.4)] },
        ],
      },
    ],
  },
  {
    id: "club-h7",
    number: "H-7",
    title: "Garrison Recreation Club",
    cyrillic: "Клуб гарнизона",
    role: "Soldiers' club: cinema hall, library, billiard room and stage.",
    category: "residential",
    rect: [-98, 44, -68, 74],
    roofY: 9.0,
    roof: "flat",
    finish: "render",
    doors: [door("s", -83, 2.4)],
    condition: "Projector missing; 140 seats intact; stage curtain mildewed but hanging.",
    anchorId: "anchor-club-reel",
    levels: [
      {
        label: "Ground · Club",
        y: 0.15,
        height: 8.4,
        rooms: [
          { id: "h7-foyer", name: "Club Foyer", cyrillic: "Фойе клуба", kind: "vestibule", rect: [-90, 46, -76, 54], doors: [door("s", -83, 2.4), door("n", -83, 1.8)] },
          { id: "h7-cinema", name: "Cinema Hall", cyrillic: "Кинозал", kind: "cinema", rect: [-96, 56, -70, 72], doors: [door("n", -83, 1.8)], note: "140 timber seats, stage, projection port." },
          { id: "h7-library", name: "Library & Reading Room", cyrillic: "Библиотека", kind: "archive", rect: [-96, 46, -91, 54], doors: [door("e", 50, 1.2)] },
          { id: "h7-billiard", name: "Billiard Room", cyrillic: "Бильярдная", kind: "club", rect: [-75, 46, -70, 54], doors: [door("w", 50, 1.2)] },
        ],
      },
    ],
  },
  {
    id: "workshop-h8",
    number: "H-8",
    title: "Vehicle Workshop & Supply",
    cyrillic: "Автомастерская и склад",
    role: "Garage pits, welding bay, tyre store and general supply warehouse.",
    category: "residential",
    rect: [-62, 44, -30, 78],
    roofY: 7.4,
    roof: "gable",
    finish: "steel",
    doors: [door("s", -46, 3.6), door("e", 60, 2.6)],
    condition: "One truck on the pit, bonnet open; cutting torch bottles empty.",
    levels: [
      {
        label: "Ground · Workshop",
        y: 0.15,
        height: 7.0,
        rooms: [
          { id: "h8-garage", name: "Garage & Inspection Pits", cyrillic: "Гараж и смотровые ямы", kind: "workshop", rect: [-60, 46, -40, 76], doors: [door("s", -46, 3.6), door("e", 58, 2.4)], note: "Two inspection pits, chain hoist, tyre press." },
          { id: "h8-supply", name: "General Supply Store", cyrillic: "Склад", kind: "supply", rect: [-38, 46, -32, 76], doors: [door("w", 58, 1.8)] },
        ],
      },
      {
        label: "Mezzanine · Parts",
        y: 4.2,
        height: 2.8,
        rooms: [
          { id: "h8-parts", name: "Parts Mezzanine", cyrillic: "Антресоль запчастей", kind: "store", rect: [-60, 46, -44, 60], doors: [door("e", 52, 1.2)] },
        ],
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Underground                                                         */
/* ------------------------------------------------------------------ */

export interface UndergroundLevel {
  id: string;
  label: string;
  depth: number;
  height: number;
  rooms: RoomSpec[];
}

const uRoom = (
  id: string,
  name: string,
  cyrillic: string,
  kind: RoomKind,
  rect: Rect,
  doors: DoorSpec[] = [],
  note?: string,
  secret = false,
): RoomSpec => ({ id, name, cyrillic, kind, rect, doors, note, secret });

export const VORON_UNDERGROUND: UndergroundLevel[] = [
  {
    id: "b1",
    label: "B1 · Technical Service",
    depth: -4.5,
    height: 4.1,
    rooms: [
      uRoom("b1-gallery", "Main Cable Gallery", "Главная кабельная галерея", "corridor", [-50, -80, 82, -74], [door("n", -46, 2.0), door("n", -9, 1.8), door("n", 78, 2.0), door("s", -32, 2.0), door("s", 13, 2.0), door("s", 42, 2.0), door("s", 64, 1.8)], "Continuous east-west cable gallery; the guarded B2 stair is at its east end."),
      uRoom("b1-stair", "Protected Stair and Lower Landing", "Лестничная клетка", "stairs", [-52, -100, -38, -80], [door("s", -46, 2.0)]),
      uRoom("b1-switchgear", "Secondary Distribution Room", "Распределительная подстанция", "switchgear", [-44, -74, -20, -48], [door("n", -32, 2.0)], "Twelve low-voltage cells, transformer cubicles, rubber matting."),
      uRoom("b1-vent", "Ventilation Plant", "Вентиляционная камера", "plant", [0, -74, 26, -48], [door("n", 13, 2.0)], "Two centrifugal fans, filter banks, chemical filter shells."),
      uRoom("b1-workshop", "Underground Workshop", "Подземная мастерская", "workshop", [30, -74, 54, -48], [door("n", 42, 2.0)], "Lathe, milling machine, bench, welding screen."),
      uRoom("b1-store", "Utility Store", "Склад имущества", "store", [58, -74, 70, -48], [door("n", 64, 1.8)]),
      uRoom("b1-feeder", "Antenna Feeder Gallery", "Фидерная галерея", "corridor", [-12, -120, -6, -80], [door("s", -9, 1.8)], "Six coaxial feeders on porcelain insulators running north to the array field."),
      uRoom("b1-feeder-head", "Feeder Termination Chamber", "Камера фидеров", "plant", [-18, -130, 0, -120], [door("s", -9, 1.8)], "Ceramic feedthroughs, surge arrestors and isolation switches under the antenna field."),
      uRoom("b1-stair-b2", "Stair to B2", "Лестница на горизонт Б2", "stairs", [76, -88, 80, -80], [door("s", 78, 2.0)]),
    ],
  },
  {
    id: "b2",
    label: "B2 · Protected Operations",
    depth: -9.0,
    height: 4.1,
    rooms: [
      uRoom("b2-corridor", "Protected Corridor", "Защищённый коридор", "corridor", [26, -96, 108, -88], [door("w", -89.5, 2.0), door("n", 48, 2.0), door("n", 78, 2.2), door("s", 30, 1.8), door("s", 50, 1.8), door("s", 68, 1.8), door("s", 78, 2.0), door("s", 90, 1.8), door("s", 102, 2.0)], "Protected east-west circulation between both surface stairs, operations, plant and the B3 descent."),
      uRoom("b2-ops", "Protected Operations Room", "Защищённый оперативный зал", "ops", [60, -124, 96, -96], [door("s", 78, 2.2)], "Raised concrete dais, nine consoles, plotting board, filtered air manifold.", true),
      uRoom("b2-comms", "Emergency Communications", "Аварийная связь", "comms", [36, -124, 58, -102], [door("s", 48, 2.0)], "Two HF transceivers, telegraph, emergency battery bank."),
      uRoom("b2-generator", "Auxiliary Generator", "Резервный дизель-генератор", "generator", [38, -102, 58, -96], [door("n", 48, 2.0), door("s", 48, 2.0)], "60 kW set on sprung mounts, exhaust to a filtered outlet."),
      uRoom("b2-store", "Technical Store", "Технический склад", "store", [28, -88, 40, -64], [door("n", 30, 1.8)]),
      uRoom("b2-decon", "Decontamination & Wash", "Санитарный пропускник", "decon", [42, -88, 58, -64], [door("n", 50, 1.8)]),
      uRoom("b2-plant", "Environment Plant", "Установка кондиционирования", "plant", [60, -88, 74, -64], [door("n", 68, 1.8)]),
      uRoom("b2-filter", "Air Filtration Control", "Щит фильтрации", "control", [82, -88, 96, -64], [door("n", 90, 1.8)], "Overpressure monitors and protected intake controls."),
      uRoom("b2-stair-up", "Stair to Command Post", "Выход в командный пункт", "stairs", [96, -88, 103, -64], [door("n", 102, 2.0)]),
      uRoom("b2-stair-down", "Stair to B3", "Лестница на горизонт Б3", "stairs", [22, -104, 26, -88], [door("e", -89.5, 2.0)]),
    ],
  },
  {
    id: "b3",
    label: "B3 · Restricted Archive",
    depth: -13.5,
    height: 4.1,
    rooms: [
      uRoom("b3-corridor", "Secure Archive Corridor", "Коридор спецархива", "corridor", [-44, -104, 22, -92], [door("e", -103, 2.0), door("n", -33, 1.8), door("n", -10, 1.8), door("n", 16, 1.8), door("s", -9, 1.8), door("s", 12, 1.8)], "Single guarded spine from the stair landing to the document, tape and equipment rooms."),
      uRoom("b3-documents", "Sealed Document Store", "Хранилище документов", "vault", [-44, -124, -22, -104], [door("s", -33, 1.6)], "Steel shelving to the ceiling, 1962–1989 signal logs.", true),
      uRoom("b3-recording", "Long-Term Recording Vault", "Фонотека", "recording", [-20, -124, 0, -104], [door("s", -10, 1.6)], "Magnetic tape racks, two tape transports, humidity cabinets.", true),
      uRoom("b3-equipment", "Classified Equipment Chamber", "Зал спецоборудования", "classified", [2, -124, 30, -104], [door("s", 16, 1.6)], "Receiving front-end modules, spectrum analysers, sealed crates.", true),
      uRoom("b3-investigation", "Investigation Room", "Комната разбора", "investigation", [-20, -92, 2, -80], [door("n", -9, 1.8)], "A single table, a tape transport and a wall of pinned printouts.", true),
      uRoom("b3-lobby", "Archive Reading Lobby", "Читальный зал", "office", [4, -92, 20, -80], [door("n", 12, 1.8)]),
      uRoom("b3-stair", "Archive Stair Landing", "Лестничная площадка", "stairs", [22, -104, 26, -88], [door("w", -103, 2.0)]),
    ],
  },
];

/** Vertical circulation, shared by the renderer and the floor solver. */
export interface StairSpec {
  id: string;
  rect: Rect;
  axis: "x" | "z";
  lowY: number;
  highY: number;
  /** true when the low end is at the rect minimum on `axis` */
  ascendToMax: boolean;
  /** Level turning space at the low and high ends of a side-entry flight. */
  lowLanding?: number;
  highLanding?: number;
  width?: number;
  label: string;
}

export const VORON_STAIRS: StairSpec[] = [
  { id: "sh1", rect: [-48, -98, -44, -80], axis: "z", lowY: -4.5, highY: 0.15, ascendToMax: false, label: "R-1 protected stair" },
  { id: "sh2", rect: [-22, -96, -14, -88], axis: "z", lowY: 0.15, highY: 6.15, ascendToMax: false, label: "R-1 upper stair" },
  { id: "sh3", rect: [-162, 56, -154, 64], axis: "z", lowY: 0.15, highY: 3.3, ascendToMax: true, label: "H-5 barracks stair" },
  { id: "sh3b", rect: [-162, 64, -154, 72], axis: "z", lowY: 3.3, highY: 6.45, ascendToMax: true, label: "H-5 upper stair" },
  { id: "sh4", rect: [-124, 56, -116, 64], axis: "z", lowY: 0.15, highY: 3.3, ascendToMax: true, label: "H-6 barracks stair" },
  { id: "sh4b", rect: [-124, 64, -116, 72], axis: "z", lowY: 3.3, highY: 6.45, ascendToMax: true, label: "H-6 upper stair" },
  { id: "sh5", rect: [-166, 112, -158, 120], axis: "z", lowY: 0.15, highY: 3.35, ascendToMax: true, label: "H-1 officers stair" },
  { id: "sh6", rect: [-126, 110, -118, 118], axis: "z", lowY: 0.15, highY: 3.35, ascendToMax: true, label: "H-2 admin stair" },
  { id: "sh7", rect: [-60, 62, -44, 70], axis: "z", lowY: 0.15, highY: 4.2, ascendToMax: false, label: "H-8 mezzanine stair" },
  { id: "sh8", rect: [96, -88, 103, -64], axis: "z", lowY: -9.0, highY: 0.15, ascendToMax: true, label: "K-1 protected stair" },
  { id: "sh9", rect: [76, -88, 80, -80], axis: "z", lowY: -9.0, highY: -4.5, ascendToMax: true, label: "B1–B2 stair" },
  { id: "sh10", rect: [22, -103, 26, -89.5], axis: "z", lowY: -13.5, highY: -9.0, ascendToMax: true, lowLanding: 2, highLanding: 2, label: "B2–B3 stair" },
  { id: "sh11", rect: [-151, -150, -131, -146], axis: "x", lowY: 0.0, highY: 12.0, ascendToMax: false, label: "Array gallery stair" },
];

export function stairFloorHeight(stair: StairSpec, x: number, z: number): number {
  const min = stair.axis === "x" ? rectX0(stair.rect) : rectZ0(stair.rect);
  const max = stair.axis === "x" ? rectX1(stair.rect) : rectZ1(stair.rect);
  const v = stair.axis === "x" ? x : z;
  const fromLowEnd = stair.ascendToMax ? v - min : max - v;
  const run = Math.max(.001, max - min - (stair.lowLanding ?? 0) - (stair.highLanding ?? 0));
  const t = THREE.MathUtils.clamp((fromLowEnd - (stair.lowLanding ?? 0)) / run, 0, 1);
  return THREE.MathUtils.lerp(stair.lowY, stair.highY, t);
}

/** Stair footprints that must read as open shafts in the slab at `levelY`. */
export function stairOpeningsAt(levelY: number): Rect[] {
  return VORON_STAIRS
    .filter(s => Math.min(s.lowY, s.highY) < levelY - 0.3 && Math.max(s.lowY, s.highY) >= levelY - 0.05)
    .map(s => s.rect);
}


/* ------------------------------------------------------------------ */
/* Site works                                                          */
/* ------------------------------------------------------------------ */

export interface RoadSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  kind: "asphalt" | "concrete" | "track" | "path";
}

export const VORON_ROADS: RoadSpec[] = [
  // The checkpoint road continues through the compound and recedes into the forest.
  { id: "gate-spine", name: "Checkpoint approach and main carriageway", x: 0, z: 110, w: 8, d: 280, kind: "asphalt" },
  { id: "forest-approach", name: "Forest road beyond the checkpoint", x: 0, z: 370, w: 8, d: 240, kind: "asphalt" },
  { id: "cross-spine", name: "Receiver and command service spine", x: -42, z: -30, w: 286, d: 8, kind: "asphalt" },
  // Garrison loop: the narrow middle lane fits between H-6 and H-7.
  { id: "garrison-west", name: "Western garrison lane", x: -182, z: 29, w: 6, d: 118, kind: "asphalt" },
  { id: "garrison-north", name: "Garrison frontage street", x: -103, z: 88, w: 160, d: 6, kind: "asphalt" },
  { id: "garrison-entrance-link", name: "Residential street to checkpoint road", x: -11.5, z: 88, w: 23, d: 6, kind: "asphalt" },
  { id: "garrison-middle", name: "Garrison courtyard lane", x: -101, z: 29, w: 4.4, d: 118, kind: "asphalt" },
  { id: "garage-spur", name: "Garage approach", x: -46, z: 4, w: 5.8, d: 76, kind: "concrete" },
  // The fenced array is reached through the signed gate at x=-60.
  { id: "array-gate", name: "Array reservation gate road", x: -60, z: -76, w: 7.5, d: 92, kind: "concrete" },
  { id: "array-inspection", name: "Low-band array inspection track", x: -60, z: -133, w: 6.8, d: 26, kind: "track" },
  { id: "array-gallery", name: "Array gallery and cable-house track", x: -66, z: -142, w: 168, d: 6, kind: "track" },
  { id: "cable-head-lane", name: "Cable head access lane", x: 18, z: -134, w: 5, d: 16, kind: "track" },
  // A narrow passage between K-1 and U-1 reaches the generator's south side.
  { id: "technical-cross", name: "Power district service road", x: 141, z: -29, w: 81, d: 5, kind: "concrete" },
  { id: "generator-west", name: "Generator west service lane", x: 108.5, z: -7, w: 5.5, d: 44, kind: "concrete" },
  { id: "generator-front", name: "Generator front apron road", x: 129, z: 14, w: 41, d: 5.5, kind: "concrete" },
  { id: "utility-east", name: "Eastern utility yard road", x: 184, z: 5.5, w: 6, d: 69, kind: "concrete" },
  // Keep the vehicle apron south of P-1's wall line; its northern edge stops
  // short of z=-64 and meets the compound gate at z=-58 without cutting into
  // the building footprint.
  // The public/service road stays south of the fence. The vertical link runs
  // along the east side of the compound, never under either building wing.
  { id: "substation-front", name: "Substation yard service apron", x: 150, z: -54.5, w: 84, d: 5, kind: "concrete" },
  { id: "substation-link", name: "Substation east service road", x: 176, z: -43.5, w: 6, d: 29, kind: "concrete" },
  { id: "fuel-spur", name: "Fuel depot loading approach", x: 169, z: 42, w: 30, d: 5, kind: "concrete" },
  // Short pedestrian connections meet actual door openings, never wall faces.
  { id: "receiver-entry", name: "Receiver main entrance walk", x: -8, z: -41, w: 2.6, d: 14, kind: "path" },
  { id: "command-entry", name: "Command main entrance walk", x: 63, z: -39, w: 2.8, d: 10, kind: "path" },
  { id: "receiver-service", name: "Receiver west service walk", x: -56, z: -97.5, w: 8, d: 2.4, kind: "path" },
  { id: "signal-entry", name: "Signal hall cable-head walk", x: -54, z: -117, w: 12, d: 2, kind: "path" },
  { id: "gallery-entry", name: "Array gallery stair walk", x: -141, z: -145.5, w: 2.6, d: 2, kind: "path" },
  { id: "cable-head-entry", name: "Cable head east entrance walk", x: 15, z: -126.5, w: 6, d: 2.4, kind: "path" },
  { id: "garage-entry", name: "Garage forecourt walk", x: -46, z: 43, w: 3.6, d: 2, kind: "path" },
  { id: "switchgear-entry", name: "Substation control entrance walk", x: 155, z: -60, w: 2.6, d: 8, kind: "path" },
  { id: "generator-entry", name: "Generator entrance walk", x: 121.1, z: 7.6, w: 1.4, d: 7.3, kind: "path" },
  { id: "plant-foot-spine", name: "Power-house pedestrian spine", x: 156, z: 0, w: 2, d: 28, kind: "path" },
  { id: "plant-foot-link", name: "Power-house pedestrian link", x: 153.25, z: 14, w: 7.5, d: 2, kind: "path" },
  { id: "pump-entry", name: "Pump-house west entrance walk", x: 157, z: -13, w: 2, d: 1.8, kind: "path" },
];

/** Checkpoint opening: the perimeter is continuous up to the pylon faces and the
 *  gatehouse walls, so the fence has no free-standing ends at the gate. */
export const VORON_GATE = {
  z: 224,
  pylonX: 4.8,
  pylonSize: 0.8,
  /** clear vehicle opening between pylon faces */
  opening: [-4.4, 4.4] as [number, number],
  /** pedestrian wicket in the fence return between pylon and gatehouse */
  wicket: [6.0, 7.4] as [number, number],
  leafWidth: 4.35,
};

/** Closed service gate across the array-fence road gap. */
export const VORON_SERVICE_GATE = { z: -120, x0: -64, x1: -56 };

/** Substation compound gate across the south service road entrance. */
export const VORON_SUBSTATION_GATE = { z: -58, x0: 148, x1: 154 };

/**
 * VORON_SUBSTATION — 110 kV / 6 kV electrical substation (inspired by Soviet-era
 * Duga field electrical infrastructure; a plausible Voron design, not an exact reconstruction).
 *
 * Positioned in the north-east utility district south of the array reservation
 * fence, fed by an overhead 110 kV line from the east forest corridor. A buried
 * 6 kV cable duct links P-1 to the main switch house U-1.
 */
export const VORON_SUBSTATION = {
  /** Fenced substation compound footprint. */
  yard: [108, -112, 192, -58] as Rect,
  /** Main outdoor transformer & 110 kV switchgear slab. */
  transformerPad: [165, -108, 189, -86] as Rect,
  /** Control building parcel. */
  building: [145, -88, 163, -64] as Rect,
  /** Incoming 110 kV transmission corridor from east off-site pylons to yard gantry. */
  transmissionLine: {
    z: -97,
    gantryX: 189,
    pylonXs: [258, 224, 199] as readonly number[],
  },
  /** Underground 6 kV cable duct from P-1 west wall into U-1 switch house. */
  cableDuct: { x0: 140, x1: 145, z0: -68, z1: -50, junctionX: 142.5, junctionZ: -54 },
} as const;


/** Main perimeter. Both side runs terminate on the array reservation fence at
 *  z = -120, and the south run terminates on the pylons and gatehouse walls.
 *  There are no open fence ends anywhere in the site boundary. */
export const VORON_FENCE_LINES: { x0: number; z0: number; x1: number; z1: number }[] = [
  { x0: -196, z0: 224, x1: -5.2, z1: 224 },
  { x0: 5.2, z0: 224, x1: 6.0, z1: 224 },
  { x0: 7.4, z0: 224, x1: 7.72, z1: 224 },
  { x0: 20.28, z0: 224, x1: 196, z1: 224 },
  { x0: 196, z0: 224, x1: 196, z1: -120 },
  { x0: -196, z0: 224, x1: -196, z1: -120 },
  // The antenna reservation has its own continuous boundary. The only road
  // opening is the eight-metre service gate at x=-60.
  { x0: -196, z0: -120, x1: -64, z1: -120 },
  { x0: -56, z0: -120, x1: 196, z1: -120 },
  { x0: 196, z0: -120, x1: 282, z1: -120 },
  { x0: 282, z0: -120, x1: 282, z1: -196 },
  { x0: 282, z0: -196, x1: -196, z1: -196 },
  { x0: -196, z0: -196, x1: -196, z1: -120 },
  // Electrical substation compound fence (see VORON_SUBSTATION).
  { x0: 108, z0: -58, x1: 148, z1: -58 },
  { x0: 154, z0: -58, x1: 192, z1: -58 },
  { x0: 192, z0: -58, x1: 192, z1: -112 },
  { x0: 192, z0: -112, x1: 144, z1: -112 },
  { x0: 108, z0: -112, x1: 108, z1: -58 },
];

/** Perimeter of the fenced technical reservation around the arrays. */
export const VORON_ARRAY_FENCE = {
  x0: -196,
  x1: 282,
  z0: -196,
  z1: -120,
};

/** Smooth quintic noise with analytical continuous derivatives (C2 continuous). */
function smoothNoise2D(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  // Quintic curve: 6t^5 - 15t^4 + 10t^3
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const sz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const hash = (a: number, b: number) => {
    let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const a = hash(ix, iz) + (hash(ix + 1, iz) - hash(ix, iz)) * sx;
  const b = hash(ix, iz + 1) + (hash(ix + 1, iz + 1) - hash(ix, iz + 1)) * sx;
  return a + (b - a) * sz;
}

/** Precomputed bounding boxes for ultra-fast clearance evaluation. */
let _cachedRoadBoxes: { x0: number; z0: number; x1: number; z1: number; hasShoulder: boolean }[] | null = null;
function getRoadBoxes() {
  if (!_cachedRoadBoxes) {
    _cachedRoadBoxes = VORON_ROADS.map((r) => ({
      x0: r.x - r.w / 2,
      z0: r.z - r.d / 2,
      x1: r.x + r.w / 2,
      z1: r.z + r.d / 2,
      hasShoulder: r.kind !== "path",
    }));
  }
  return _cachedRoadBoxes;
}

let _cachedApronBoxes: { x0: number; z0: number; x1: number; z1: number }[] | null = null;
function getApronBoxes() {
  if (!_cachedApronBoxes) {
    _cachedApronBoxes = VORON_BUILDINGS.map((b) => ({
      x0: rectX0(b.rect) - 2.2,
      z0: rectZ0(b.rect) - 2.2,
      x1: rectX1(b.rect) + 2.2,
      z1: rectZ1(b.rect) + 2.2,
    }));
  }
  return _cachedApronBoxes;
}

let _cachedFoundationBoxes: { x0: number; z0: number; x1: number; z1: number }[] | null = null;
function getFoundationBoxes() {
  if (!_cachedFoundationBoxes) {
    _cachedFoundationBoxes = [
      ...VORON_ARRAY_FOUNDATIONS.map((f) => ({
        x0: f.x - f.w / 2,
        z0: f.z - f.d / 2,
        x1: f.x + f.w / 2,
        z1: f.z + f.d / 2,
      })),
      { x0: -174, z0: -169.6, x1: 109, z1: -166.4 },
      { x0: 114, z0: -151.6, x1: 262, z1: -148.4 },
    ];
  }
  return _cachedFoundationBoxes;
}

function distToRect(x: number, z: number, x0: number, z0: number, x1: number, z1: number): number {
  const dx = Math.max(x0 - x, 0, x - x1);
  const dz = Math.max(z0 - z, 0, z - z1);
  return Math.hypot(dx, dz);
}

/** Multi-octave natural terrain sculpting for Eastern European pine/birch woodland. */
function naturalWoodlandRelief(x: number, z: number): number {
  // Layer 1: Broad macro swells across the forest floor (110m - 160m wavelengths)
  const macro1 = (smoothNoise2D(x / 140, z / 160) - 0.5) * 1.35;
  const macro2 = (smoothNoise2D(x / 85 + 13.7, z / 95 - 24.1) - 0.5) * 0.70;

  // Layer 2: Medium woodland topography - sandy hummocks, pine ridges, and shallow swales (22m - 42m wavelengths)
  const cosRot = 0.819; // cos(35 deg)
  const sinRot = 0.574; // sin(35 deg)
  const rx = x * cosRot - z * sinRot;
  const rz = x * sinRot + z * cosRot;
  const med1 = (smoothNoise2D(rx / 36 + 7.3, rz / 32 - 11.2) - 0.5) * 0.48;
  const med2 = (smoothNoise2D(rx / 22 - 31.4, rz / 20 + 19.8) - 0.5) * 0.28;

  // Shallow natural drainage hollows / depressions where moisture collects
  const hollows = -Math.pow(Math.max(0, smoothNoise2D(x / 28 + 19, z / 26 - 14) - 0.58), 1.8) * 0.75;

  // Layer 3: Woodland microtopography - organic mounds, decayed logs, root zones (6m - 12m wavelengths)
  const micro1 = (smoothNoise2D(x / 11.2 + 81.3, z / 10.4 - 55.7) - 0.5) * 0.14;
  const micro2 = (smoothNoise2D(x / 6.1 - 22.8, z / 5.8 + 39.4) - 0.5) * 0.07;

  // Peripheral forested ridges: soft distant framing, suppressed along the south approach road corridor
  const distFromCenter = Math.hypot(x - 35, z - 25);
  const rawRidge = Math.pow(Math.max(0, (distFromCenter - 250) / 210), 1.65) * 2.6
    + Math.max(0, (Math.abs(x - 35) - 220) / 130) * 1.1;
  const approachCorridorMask = z > 220
    ? (() => { const t = Math.min(1, Math.max(0, (Math.abs(x) - 35) / 95)); return t * t * (3 - 2 * t); })()
    : 1;
  const edgeRidge = Math.min(5.5, rawRidge) * approachCorridorMask;

  return macro1 + macro2 + med1 + med2 + hollows + micro1 + micro2 + edgeRidge;
}

/** Shared authoritative ground height for the rendered terrain, walking and vegetation. */
export function voronTerrainHeight(x: number, z: number): number {
  // Base slope for the long forest approach road beyond the checkpoint (Z > 260),
  // rolling off gradually past the road end (Z > 490) and laterally over 90m.
  const zClamped = Math.min(z, 490);
  const endFade = z > 490
    ? Math.exp(-Math.pow((z - 490) / 65, 2))
    : 1;
  const roadGrade = Math.max(0, zClamped - 260) * 0.012 * endFade;
  const northBlend = z > 260
    ? (() => { const t = Math.min(1, Math.max(0, (Math.abs(x) - 4.8) / 90)); return t * t * (3 - 2 * t); })()
    : 1;
  const base = z > 260 ? roadGrade * (1 - northBlend) : 0;

  // Infrastructure clearances
  const roads = getRoadBoxes();
  let roadDist = Infinity;
  let shoulderDist = Infinity;
  for (let i = 0; i < roads.length; i++) {
    const r = roads[i];
    const d = distToRect(x, z, r.x0, r.z0, r.x1, r.z1);
    if (d < roadDist) roadDist = d;
    const ds = r.hasShoulder ? Math.max(0, d - 0.70) : d;
    if (ds < shoulderDist) shoulderDist = ds;
  }

  const aprons = getApronBoxes();
  let apronDist = Infinity;
  for (let i = 0; i < aprons.length; i++) {
    const a = aprons[i];
    const d = distToRect(x, z, a.x0, a.z0, a.x1, a.z1);
    if (d < apronDist) apronDist = d;
  }

  const foundations = getFoundationBoxes();
  let foundDist = Infinity;
  for (let i = 0; i < foundations.length; i++) {
    const f = foundations[i];
    const d = distToRect(x, z, f.x0, f.z0, f.x1, f.z1);
    if (d < foundDist) foundDist = d;
  }

  // Strict road protection mask:
  // If shoulderDist <= 0.06m (on road or shoulder): weight = 0.0000 (ABSOLUTELY ZERO DISPLACEMENT)
  const roadTransitionStart = 0.06;
  const roadTransitionEnd = 5.80;
  const tRoad = Math.min(1, Math.max(0, (shoulderDist - roadTransitionStart) / (roadTransitionEnd - roadTransitionStart)));
  const roadMask = tRoad * tRoad * (3 - 2 * tRoad);

  // Building apron protection:
  const apronTransitionStart = 0.25;
  const apronTransitionEnd = 2.20;
  const tApron = Math.min(1, Math.max(0, (apronDist - apronTransitionStart) / (apronTransitionEnd - apronTransitionStart)));
  const apronMask = tApron * tApron * (3 - 2 * tApron);

  // Mast foundation protection:
  const foundTransitionStart = 0.35;
  const foundTransitionEnd = 2.00;
  const tFound = Math.min(1, Math.max(0, (foundDist - foundTransitionStart) / (foundTransitionEnd - foundTransitionStart)));
  const foundMask = tFound * tFound * (3 - 2 * tFound);

  // Combined relief mask: strictly 0 anywhere near protected infrastructure
  const reliefMask = Math.min(roadMask, apronMask, foundMask);

  // Roadside drainage swale (ditch): gentle shallow dip (0.07m - 0.11m) outside shoulders along roads
  let swale = 0;
  if (shoulderDist > 0.08 && shoulderDist < 2.2 && apronDist > 1.2 && foundDist > 1.2) {
    const swaleT = Math.sin(Math.PI * (shoulderDist - 0.08) / (2.2 - 0.08));
    const swaleVariation = 0.8 + 0.35 * smoothNoise2D(x / 14.5, z / 14.5);
    swale = -0.095 * swaleT * swaleVariation;
  }

  if (reliefMask === 0 && swale === 0) return base;

  const naturalRelief = naturalWoodlandRelief(x, z);
  return base + reliefMask * naturalRelief + swale;
}

/* ------------------------------------------------------------------ */
/* Wall solid generation                                               */
/* ------------------------------------------------------------------ */

export interface SolidBox {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export interface WallOpening {
  at: number;
  width: number;
  sill: number;
  head: number;
}

export function wallRun(
  axis: "x" | "z",
  fixed: number,
  from: number,
  to: number,
  y: number,
  height: number,
  thickness: number,
  openings: WallOpening[],
): SolidBox[] {
  const a = Math.min(from, to);
  const b = Math.max(from, to);
  const sorted = [...openings]
    .filter((o) => o.at + o.width / 2 > a && o.at - o.width / 2 < b)
    .sort((p, q) => p.at - q.at);
  const out: SolidBox[] = [];
  const push = (s: number, e: number, sy: number, sh: number) => {
    if (e - s < 0.02 || sh < 0.02) return;
    const len = e - s;
    const c = (s + e) / 2;
    if (axis === "x") {
      out.push({ x: c, y: sy, z: fixed, w: len, h: sh, d: thickness });
    } else {
      out.push({ x: fixed, y: sy, z: c, w: thickness, h: sh, d: len });
    }
  };
  let cursor = a;
  for (const o of sorted) {
    const s = Math.max(a, o.at - o.width / 2);
    const e = Math.min(b, o.at + o.width / 2);
    if (s > cursor) push(cursor, s, y, height);
    if (o.sill > 0.02) push(s, e, y, o.sill);
    const headY = y + Math.min(o.head, height);
    const top = y + height;
    if (top - headY > 0.04) push(s, e, headY, top - headY);
    cursor = Math.max(cursor, e);
  }
  if (cursor < b) push(cursor, b, y, height);
  return out;
}

/** Continuous concrete shaft walls bridge the vertical gaps between floor
 * envelopes. The B2 and B3 side doors remain cut through the appropriate end
 * of the archive flight. Shared by rendering and collision. */
export const VORON_STAIR_LINING: SolidBox[] = VORON_STAIRS
  .filter((s) => ["sh1", "sh8", "sh9", "sh10"].includes(s.id))
  .flatMap((s) => {
    const x0 = rectX0(s.rect);
    const x1 = rectX1(s.rect);
    const z0 = rectZ0(s.rect);
    const z1 = rectZ1(s.rect);
    const low = Math.min(s.lowY, s.highY);
    const height = Math.abs(s.highY - s.lowY);
    const gapY = low + 4.1;
    const gapHeight = s.highY - gapY;
    const sideOpenings = (x: number): WallOpening[] => s.id !== "sh10" ? [] : x === x0
      ? [{ at: -103, width: 2.2, sill: 0, head: 3.0 }]
      : [{ at: -89.5, width: 2.2, sill: 3.2, head: height }];
    return [
      ...wallRun("z", x0, z0, z1, low, height, .32, sideOpenings(x0)),
      ...wallRun("z", x1, z0, z1, low, height, .32, sideOpenings(x1)),
      ...(gapHeight > .02 ? [z0, z1].map((z) => ({
        x: (x0 + x1) / 2, y: gapY, z, w: x1 - x0 + .32, h: gapHeight, d: .32,
      })) : []),
    ];
  });

const sideLine = (rect: Rect, side: "n" | "s" | "e" | "w") => {
  const x0 = rectX0(rect);
  const x1 = rectX1(rect);
  const z0 = rectZ0(rect);
  const z1 = rectZ1(rect);
  switch (side) {
    case "n":
      return { axis: "x" as const, fixed: z0, from: x0, to: x1 };
    case "s":
      return { axis: "x" as const, fixed: z1, from: x0, to: x1 };
    case "w":
      return { axis: "z" as const, fixed: x0, from: z0, to: z1 };
    case "e":
      return { axis: "z" as const, fixed: x1, from: z0, to: z1 };
  }
};

function windowOpenings(from: number, to: number, doors: WallOpening[], height: number): WallOpening[] {
  const span = Math.abs(to - from);
  const out: WallOpening[] = [...doors];
  if (span < 6 || height < 3) return out;
  const count = Math.max(1, Math.floor((span - 2) / 4.6));
  const step = span / count;
  for (let i = 0; i < count; i++) {
    const at = Math.min(from, to) + step * (i + 0.5);
    if (doors.some((d) => Math.abs(d.at - at) < 2.3)) continue;
    out.push({ at, width: Math.min(1.9, step * 0.42), sill: 1.15, head: Math.min(height - 0.55, 2.55) });
  }
  return out;
}

function exteriorOpenings(b: BuildingSpec, level: LevelSpec, levelIndex: number, side: "n" | "s" | "e" | "w") {
  const line = sideLine(b.rect, side);
  const doorGaps = (levelIndex === 0 ? b.doors : [])
    .filter((d) => d.side === side)
    .map((d) => ({ at: d.at, width: d.width ?? 2.0, sill: 0, head: d.height ?? 2.35 }));
  const openings = windowOpenings(line.from, line.to, doorGaps, level.height);
  // The protected descent is a windowless concrete compartment. Both the
  // rendered glazing and the shell apertures use this same rule.
  if (b.id === "receiver-r1" && levelIndex === 0) {
    if (side === "w") return openings.filter((o) => o.sill === 0 || o.at > -79);
    if (side === "n") return openings.filter((o) => o.sill === 0 || o.at > -37);
  }
  return openings;
}

export interface WindowRect {
  axis: "x" | "z";
  fixed: number;
  at: number;
  width: number;
  sillY: number;
  headY: number;
}

/** Glazing apertures, generated from the same rules as the wall openings. */
export function levelWindows(b: BuildingSpec, level: LevelSpec, levelIndex: number): WindowRect[] {
  const out: WindowRect[] = [];
  (["n", "s", "e", "w"] as const).forEach((side) => {
    const line = sideLine(b.rect, side);
    for (const o of exteriorOpenings(b, level, levelIndex, side)) {
      if (o.sill <= 0) continue;
      out.push({
        axis: line.axis,
        fixed: line.fixed,
        at: o.at,
        width: o.width,
        sillY: level.y + o.sill,
        headY: level.y + Math.min(o.head, level.height),
      });
    }
  });
  return out;
}

export function exteriorWalls(b: BuildingSpec, level: LevelSpec, levelIndex: number): SolidBox[] {
  const thickness = b.finish === "steel" ? 0.22 : 0.55;
  const out: SolidBox[] = [];
  (["n", "s", "e", "w"] as const).forEach((side) => {
    const line = sideLine(b.rect, side);
    const openings = exteriorOpenings(b, level, levelIndex, side);
    // Meet the outside faces of the perpendicular walls. Centerline endpoints
    // leave a square void at every exterior corner.
    out.push(...wallRun(line.axis, line.fixed,
      line.from - thickness / 2, line.to + thickness / 2,
      level.y, level.height, thickness, openings));
  });
  return out;
}

/** All interior partitions for a level, with door gaps gathered from both sides. */
export function interiorWalls(level: LevelSpec): SolidBox[] {
  const seen = new Set<string>();
  const out: SolidBox[] = [];
  const allDoors: { axis: "x" | "z"; fixed: number; at: number; width: number }[] = [];
  for (const room of level.rooms) {
    for (const d of room.doors ?? []) {
      const line = sideLine(room.rect, d.side);
      allDoors.push({ axis: line.axis, fixed: line.fixed, at: d.at, width: d.width ?? 1.3 });
    }
  }
  for (const room of level.rooms) {
    for (const side of ["n", "s", "e", "w"] as const) {
      const line = sideLine(room.rect, side);
      const key = `${line.axis}:${line.fixed.toFixed(2)}:${Math.min(line.from, line.to).toFixed(2)}:${Math.max(line.from, line.to).toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const gaps = allDoors.filter(
        (d) => d.axis === line.axis && Math.abs(d.fixed - line.fixed) < 0.6,
      );
      const openings: WallOpening[] = gaps.map((g) => ({
        at: g.at,
        width: g.width,
        sill: 0,
        head: level.y < -1.2 ? 3.0 : 2.15,
      }));
      const thickness = 0.18;
      out.push(...wallRun(line.axis, line.fixed,
        line.from - thickness / 2, line.to + thickness / 2,
        level.y, level.height, thickness, openings));
    }
  }
  return out;
}

/** The upper gallery has a balustrade in place of its north partition. */
export function isReceiverGalleryFace(building: BuildingSpec, level: LevelSpec, wall: SolidBox) {
  return building.id === "receiver-r1" && level.y > 5 &&
    Math.abs(wall.z + 60) < .03 && Math.abs(wall.x + 3) < .03 && wall.w > 21;
}

/** The technical halls use their exterior shells as room perimeters. Their
 * internal partitions stop at the service ceiling or upper slab. */
export function technicalHallInteriorWalls(building: BuildingSpec, level: LevelSpec): SolidBox[] {
  const partitionHeight = building.id === "signal-s1" ? 4.3 : level.y < 1 ? 6 : level.height;
  const partitionLevel = { ...level, height: partitionHeight };
  const [west, north, east, south] = building.rect;
  const parts = interiorWalls(partitionLevel).filter(w => {
    if (isReceiverGalleryFace(building, level, w)) return false;
    if (w.w < w.d) return Math.abs(w.x - west) > .03 && Math.abs(w.x - east) > .03;
    return Math.abs(w.z - north) > .03 && Math.abs(w.z - south) > .03;
  });
  // Adjacent room edges often describe the same physical partition. Union their
  // solid intervals so there is one rendered wall and one collider per segment.
  const runs = new Map<string, { axis: "x" | "z"; fixed: number; y: number; h: number; thickness: number; spans: [number, number][] }>();
  for (const w of parts) {
    const axis = w.w < w.d ? "z" : "x";
    const fixed = axis === "z" ? w.x : w.z;
    const center = axis === "z" ? w.z : w.x;
    const length = axis === "z" ? w.d : w.w;
    const thickness = axis === "z" ? w.w : w.d;
    const key = `${axis}:${fixed.toFixed(3)}:${w.y.toFixed(3)}:${w.h.toFixed(3)}`;
    let run = runs.get(key);
    if (!run) {
      run = { axis, fixed, y: w.y, h: w.h, thickness, spans: [] };
      runs.set(key, run);
    }
    run.spans.push([center - length / 2, center + length / 2]);
  }
  const result: SolidBox[] = [];
  for (const run of runs.values()) {
    run.spans.sort((a, b) => a[0] - b[0]);
    let [start, end] = run.spans[0];
    const emit = () => result.push(run.axis === "z"
      ? { x: run.fixed, y: run.y, z: (start + end) / 2, w: run.thickness, h: run.h, d: end - start }
      : { x: (start + end) / 2, y: run.y, z: run.fixed, w: end - start, h: run.h, d: run.thickness });
    for (const [nextStart, nextEnd] of run.spans.slice(1)) {
      if (nextStart <= end + .001) end = Math.max(end, nextEnd);
      else { emit(); start = nextStart; end = nextEnd; }
    }
    emit();
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Floor solver & collision                                            */
/* ------------------------------------------------------------------ */

export function voronFloorHeight(x: number, z: number, currentY = 0.5): number {
  // 1. Stairs take precedence while the walker is within their vertical band.
  for (const s of VORON_STAIRS) {
    if (!rectContains(s.rect, x, z, 0.1)) continue;
    const lo = Math.min(s.lowY, s.highY);
    const hi = Math.max(s.lowY, s.highY);
    if (currentY < lo - 0.9 || currentY > hi + 1.1) continue;
    return stairFloorHeight(s, x, z);
  }

  // 2. Elevated array inspection gallery.
  if (
    currentY > VORON_GALLERY.y - 2.5 &&
    rectContains(VORON_GALLERY.rect, x, z, 0.2)
  ) {
    return VORON_GALLERY.y;
  }

  // 3. Underground levels (only while already below grade).
  if (currentY < -1.2) {
    let best: number | null = null;
    for (const lvl of VORON_UNDERGROUND) {
      for (const room of lvl.rooms) {
        if (!rectContains(room.rect, x, z, 0.15)) continue;
        if (lvl.depth <= currentY + 0.65 && (best === null || lvl.depth > best)) best = lvl.depth;
      }
    }
    if (best !== null) return best;
  }

  // 4. Building floors.
  let best = voronTerrainHeight(x, z);
  for (const b of VORON_BUILDINGS) {
    if (!rectContains(b.rect, x, z, 0.3)) continue;
    for (const lvl of b.levels) {
      if (b.id === "receiver-r1" && lvl.y > 5 &&
          !lvl.rooms.some(room => rectContains(room.rect, x, z, 0.05))) continue;
      if (lvl.y <= currentY + 0.7 && lvl.y > best) best = lvl.y;
    }
  }
  return best;
}

export interface VoronCollider {
  kind?: "wicket" | "serviceGate" | "substationGate";
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

function solidsToColliders(solids: SolidBox[]): VoronCollider[] {
  return solids.map((s) => ({
    minX: s.x - s.w / 2,
    maxX: s.x + s.w / 2,
    minZ: s.z - s.d / 2,
    maxZ: s.z + s.d / 2,
    minY: s.y,
    maxY: s.y + s.h,
  }));
}

function buildColliders(): VoronCollider[] {
  const out: VoronCollider[] = [];
  for (const b of VORON_BUILDINGS) {
    b.levels.forEach((lvl, i) => {
      const outerLevel = b.id === "receiver-r1" && i === 0 ? { ...lvl, height: 6 } : lvl;
      out.push(...solidsToColliders(exteriorWalls(b, outerLevel, i)));
      out.push(...solidsToColliders(b.id === "receiver-r1" || b.id === "signal-s1" || b.id === "cable-head-c1"
        ? technicalHallInteriorWalls(b, lvl) : interiorWalls(lvl)));
    });
  }
  // Receiver cabinets are solid, but the perimeter and cross aisles remain open.
  for (let bank = 0; bank < VORON_RECEIVER_RACK_X.length; bank++) {
    const x = VORON_RECEIVER_RACK_X[bank];
    for (const z of VORON_RECEIVER_RACK_Z.slice(0, bank === 0 ? 4 : 5))
      out.push({ minX: x - .72, maxX: x + .72, minZ: z - .63, maxZ: z + .72,
        minY: .15, maxY: 2.7 });
  }
  for (const rack of VORON_RECEIVER_BAY_A_RACKS) out.push({
    minX: rack.x - .65, maxX: rack.x + .65,
    minZ: rack.z - .55, maxZ: rack.z + .55,
    minY: .15, maxY: 2.45,
  });
  for (const x of VORON_SIGNAL_CONSOLE_X) for (const z of VORON_SIGNAL_CONSOLE_Z)
    out.push({ minX: x - 1.05, maxX: x + 1.05, minZ: z - .56, maxZ: z + .56,
      minY: .15, maxY: 2.05 });
  // Cable-head equipment is solid while the south-to-north and east-to-west
  // service aisles remain open to both entrances.
  for (const x of [-4.5, 1, 6.5]) out.push({
    minX: x - 1.3, maxX: x + 1.3, minZ: -132.7, maxZ: -131.7,
    minY: .15, maxY: 2.5,
  });
  out.push({ minX: 10.38, maxX: 11.08, minZ: -131.1, maxZ: -128.9, minY: .15, maxY: 2.25 });
  out.push({ minX: -6.6, maxX: -5, minZ: -129.1, maxZ: -125.9, minY: .15, maxY: 1.65 });
  // Underground: every room edge is a solid concrete wall except at door gaps.
  for (const lvl of VORON_UNDERGROUND) {
    const levelLike: LevelSpec = {
      label: lvl.label,
      y: lvl.depth,
      height: lvl.height,
      rooms: lvl.rooms,
    };
    out.push(...solidsToColliders(interiorWalls(levelLike)));
  }
  out.push(...solidsToColliders(VORON_STAIR_LINING));
  // Array mast bases and gallery rails.
  for (const f of VORON_ARRAY_FOUNDATIONS) {
    out.push({
      minX: f.x - f.w / 2,
      maxX: f.x + f.w / 2,
      minZ: f.z - f.d / 2,
      maxZ: f.z + f.d / 2,
      minY: -0.5,
      maxY: 0.9,
    });
  }
  // Gallery handrails only: the deck itself is walked on, not collided with.
  const g = VORON_GALLERY.rect;
  out.push({ minX: rectX0(g), maxX: rectX1(g), minZ: rectZ0(g) - 0.2, maxZ: rectZ0(g) + 0.2, minY: 11.4, maxY: 12.2 });
  out.push({ minX: rectX0(g), maxX: -151, minZ: rectZ1(g) - 0.2, maxZ: rectZ1(g) + 0.2, minY: 11.4, maxY: 12.2 });
  out.push({ minX: -131, maxX: rectX1(g), minZ: rectZ1(g) - 0.2, maxZ: rectZ1(g) + 0.2, minY: 11.4, maxY: 12.2 });
  // Fence lines.
  for (const f of VORON_FENCE_LINES) {
    const x0 = Math.min(f.x0, f.x1) - 0.2;
    const x1 = Math.max(f.x0, f.x1) + 0.2;
    const z0 = Math.min(f.z0, f.z1) - 0.2;
    const z1 = Math.max(f.z0, f.z1) + 0.2;
    out.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, minY: 0, maxY: 3.4 });
  }
  // Gate pylons, both closed vehicle leaves and the service gate close the boundary.
  const gate = VORON_GATE;
  for (const sx of [-1, 1]) {
    out.push({
      minX: sx * gate.pylonX - gate.pylonSize / 2,
      maxX: sx * gate.pylonX + gate.pylonSize / 2,
      minZ: gate.z - gate.pylonSize / 2,
      maxZ: gate.z + gate.pylonSize / 2,
      minY: 0,
      maxY: 3.5,
    });
  }
  out.push({ minX: -4.45, maxX: -0.03, minZ: gate.z - 0.16, maxZ: gate.z + 0.16, minY: 0, maxY: 2.5 });
  out.push({ minX: 0.03, maxX: 4.45, minZ: gate.z - 0.16, maxZ: gate.z + 0.16, minY: 0, maxY: 2.5 });
  out.push({ kind: "wicket", minX: gate.wicket[0], maxX: gate.wicket[1], minZ: gate.z - 0.14, maxZ: gate.z + 0.14, minY: 0, maxY: 2.2 });
  const sg = VORON_SERVICE_GATE;
  out.push({ kind: "serviceGate", minX: sg.x0, maxX: sg.x1, minZ: sg.z - 0.14, maxZ: sg.z + 0.14, minY: 0, maxY: 2.4 });
  const ssg = VORON_SUBSTATION_GATE;
  out.push({ kind: "substationGate", minX: ssg.x0, maxX: ssg.x1, minZ: ssg.z - 0.14, maxZ: ssg.z + 0.14, minY: 0, maxY: 2.4 });
  return out;
}

export const VORON_COLLIDERS: VoronCollider[] = buildColliders();

/** Coarse broad-phase buckets keep the per-frame collision scan cheap. */
const COLLIDER_GRID = 16;
const colliderBuckets = new Map<string, number[]>();
VORON_COLLIDERS.forEach((c, i) => {
  const gx0 = Math.floor(c.minX / COLLIDER_GRID);
  const gx1 = Math.floor(c.maxX / COLLIDER_GRID);
  const gz0 = Math.floor(c.minZ / COLLIDER_GRID);
  const gz1 = Math.floor(c.maxZ / COLLIDER_GRID);
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const key = `${gx}:${gz}`;
      const arr = colliderBuckets.get(key);
      if (arr) arr.push(i);
      else colliderBuckets.set(key, [i]);
    }
  }
});

export function resolveVoronCollision(
  pos: THREE.Vector3,
  radius = 0.34,
  feetY = 0,
  wicketOpen = true,
  serviceGateOpen = true,
  substationGateOpen = true,
): THREE.Vector3 {
  pos.x = THREE.MathUtils.clamp(pos.x, VORON_WORLD_BOUNDS.minX, VORON_WORLD_BOUNDS.maxX);
  pos.z = THREE.MathUtils.clamp(pos.z, VORON_WORLD_BOUNDS.minZ, VORON_WORLD_BOUNDS.maxZ);

  const keys = new Set<string>();
  for (const ox of [-radius, 0, radius]) {
    for (const oz of [-radius, 0, radius]) {
      keys.add(
        `${Math.floor((pos.x + ox) / COLLIDER_GRID)}:${Math.floor((pos.z + oz) / COLLIDER_GRID)}`,
      );
    }
  }
  const candidates = new Set<number>();
  keys.forEach((k) => colliderBuckets.get(k)?.forEach((i) => candidates.add(i)));

  for (const idx of candidates) {
    const box = VORON_COLLIDERS[idx];
    if (wicketOpen && box.kind === "wicket") continue;
    if (serviceGateOpen && box.kind === "serviceGate") continue;
    if (substationGateOpen && box.kind === "substationGate") continue;
    if (feetY < box.minY - 0.25 || feetY > box.maxY - 0.12) continue;
    if (
      pos.x + radius > box.minX &&
      pos.x - radius < box.maxX &&
      pos.z + radius > box.minZ &&
      pos.z - radius < box.maxZ
    ) {
      const overlapLeft = pos.x + radius - box.minX;
      const overlapRight = box.maxX - (pos.x - radius);
      const overlapNear = pos.z + radius - box.minZ;
      const overlapFar = box.maxZ - (pos.z - radius);
      const minOverlap = Math.min(overlapLeft, overlapRight, overlapNear, overlapFar);
      if (minOverlap === overlapLeft) pos.x = box.minX - radius;
      else if (minOverlap === overlapRight) pos.x = box.maxX + radius;
      else if (minOverlap === overlapNear) pos.z = box.minZ - radius;
      else pos.z = box.maxZ + radius;
    }
  }
  return pos;
}

export function voronRegionName(x: number, z: number, feetY: number): string {
  if (feetY < -12) return "B3 · Restricted Archive";
  if (feetY < -7.5) return "B2 · Protected Operations";
  if (feetY < -3.0) return "B1 · Technical Service";
  if (rectContains(VORON_SUBSTATION.building, x, z, 0.4)) return "Substation · Control Building";
  if (rectContains(VORON_SUBSTATION.yard, x, z, 0.4)) return "Substation · Switchyard";
  if (feetY > 10) return "Array Inspection Gallery";
  for (const b of VORON_BUILDINGS) {
    if (rectContains(b.rect, x, z, 0.4)) {
      const lvl = [...b.levels].reverse().find((l) => feetY >= l.y - 0.9);
      return `${b.number} · ${lvl ? lvl.label.split("·")[0].trim() : "Ground"}`;
    }
  }
  if (z < -130) return "Antenna Field";
  if (z > 200) return "Checkpoint Approach";
  if (x < -20) return "Garrison Compound";
  if (x > 100) return "Utility District";
  return "Technical Compound";
}
