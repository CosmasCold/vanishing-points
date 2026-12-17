import {
  Point,
  SurveyBBox,
  CatalogBuilding,
  CirculationRoute,
  UndergroundGallery,
  InvestigationSpot,
  TopoContour,
} from "../../shared/survey/surveyTypes";

/**
 * Authoritative Spatial Reconnaissance Catalog for Falkenruh Sanatorium: The Quiet Ward
 * Case ID: case-02
 * Real-world inspiration: Beelitz-Heilstätten, Brandenburg, Germany
 */

export const FALKENRUH_MAP_BBOX: SurveyBBox = {
  minX: -160.0,
  maxX: 160.0,
  minZ: -140.0,
  maxZ: 90.0,
  width: 320.0,
  height: 230.0,
};

export const FALKENRUH_UNDERGROUND_BBOX: SurveyBBox = {
  minX: -90.0,
  maxX: 90.0,
  minZ: -100.0,
  maxZ: 40.0,
  width: 180.0,
  height: 140.0,
};

export const FALKENRUH_TOPO_CONTOURS: readonly TopoContour[] = [
  {
    elevation: 0.8,
    paths: ["M -150 -120 Q 0 -130 150 -120"],
    label: "+0.8m MSL (North Pine Forest Basal Basin)",
  },
  {
    elevation: 1.0,
    paths: [
      "M -150 53 L 150 53",
      "M -150 -15 L 150 -15",
      "M 0 -95 L 0 75",
    ],
    label: "+1.0m MSL (Campus Avenue & Courtyard Datum)",
  },
  {
    elevation: 1.2,
    paths: ["M -50 48 L 50 48 L 50 10 L -50 10 Z"],
    label: "+1.2m MSL (Building A & Pavilions Plinth Level)",
  },
];

export const FALKENRUH_BUILDINGS_CATALOG: readonly CatalogBuilding[] = [
  // 1. BUILDING A: GRAND MAIN SANATORIUM
  {
    id: "building-a-main-sanatorium",
    sourceId: "FLK-01",
    numberLabel: "01",
    title: "Grand Main Sanatorium",
    historicalRole: "Das Hauptsanatorium (Lungenheilstätte) · Inpatient Treatment & Sun Balconies",
    category: "medical",
    structureType: "Monumental Historicist Yellow Clinker Brick Pavilion with Groin Vaults",
    yearBuilt: "1902",
    floors: 4,
    accessibleFloors: ["Keller", "Erdgeschoss", "1.OG", "Dach"],
    baseY: 1.2,
    roofY: 26.5,
    centroid: [0.0, 29.0],
    width: 100.0,
    depth: 38.0,
    footprint: [
      [-50.0, 48.0],
      [50.0, 48.0],
      [50.0, 10.0],
      [-50.0, 10.0],
    ],
    portals: [
      { id: "p-a-main", name: "South Monumental Portal", x: 0.0, z: 48.0, type: "ground", accessible: true },
      { id: "p-a-stair-up", name: "Grand Imperial Staircase", x: 0.0, z: 27.0, floor: "1.OG", type: "stair", accessible: true },
      { id: "p-a-base-dn", name: "Basement Utility Stairs", x: -12.0, z: 21.0, floor: "Keller", type: "stair", accessible: true },
      { id: "p-a-balcony", name: "Liegehalle Balcony Portal", x: -28.0, z: 48.0, floor: "1.OG", type: "ground", accessible: true },
    ],
    connections: ["route-central-allee", "tunnel-main-spine"],
    surveyCondition: "Vacated · Preserved Interior · Structurally Sound",
    hasAccessibleInterior: true,
    investigationAnchorId: "anchor-admission-registry",
    floorPlans: [
      {
        floorNumber: 0,
        floorLabel: "Erdgeschoss (Ground Floor)",
        elevationMsl: 1.2,
        footprint: [[-50, 48], [50, 48], [50, 10], [-50, 10]],
        portals: [
          { id: "p-a-main", name: "South Entrance", x: 0.0, z: 48.0, type: "ground", accessible: true },
          { id: "p-a-stair", name: "Grand Stair Flight", x: 0.0, z: 32.0, type: "stair", accessible: true },
        ],
        rooms: [
          {
            id: "room-a-hall",
            name: "Monumental Entrance Hall (Empfangshalle)",
            bounds: [[-14, 47], [14, 47], [14, 32], [-14, 32]],
            center: [0.0, 39.5],
            purpose: "Reception, patient triage, and public circulation.",
            accessible: true,
          },
          {
            id: "room-a-ward-102",
            name: "Patient Ward 102 (Krankenzimmer)",
            bounds: [[-36, 47], [-24, 47], [-24, 29], [-36, 29]],
            center: [-30.0, 38.0],
            purpose: "Furnished inpatient pulmonary recovery room with clinical cots and washstand.",
            accessible: true,
          },
          {
            id: "room-a-doctor",
            name: "Doctor's Examination Office (Arztzimmer)",
            bounds: [[24, 47], [36, 47], [36, 29], [24, 29]],
            center: [30.0, 38.0],
            purpose: "Head physician consultation room, clinical safe, and diagnostic records.",
            accessible: true,
          },
          {
            id: "room-a-corridor",
            name: "Main Treatment Spine (Hauptflur)",
            bounds: [[-48, 28.5], [48, 28.5], [48, 24.0], [-48, 24.0]],
            center: [0.0, 26.5],
            purpose: "High-ceilinged longitudinal distribution corridor with cast-iron radiators.",
            accessible: true,
          },
        ],
      },
      {
        floorNumber: 1,
        floorLabel: "1. Obergeschoss (Upper Floor & Liegehalle)",
        elevationMsl: 5.2,
        footprint: [[-50, 48], [50, 48], [50, 10], [-50, 10]],
        portals: [
          { id: "p-a-stair-1og", name: "Grand Stair Gallery Landing", x: 0.0, z: 27.0, type: "stair", accessible: true },
        ],
        rooms: [
          {
            id: "room-a-liegehalle",
            name: "Fresh-Air Sun Balcony (Liegehalle)",
            bounds: [[-46, 52.5], [-16, 52.5], [-16, 48.0], [-46, 48.0]],
            center: [-31.0, 50.2],
            purpose: "Cantilevered timber rest gallery for pulmonary fresh-air sun therapy.",
            accessible: true,
          },
          {
            id: "room-a-gallery",
            name: "Upper Staircase Mezzanine Gallery",
            bounds: [[-10, 32], [10, 32], [10, 24], [-10, 24]],
            center: [0.0, 28.0],
            purpose: "Overlook overlooking the ground hall and northern stained glass window.",
            accessible: true,
          },
        ],
      },
      {
        floorNumber: -1,
        floorLabel: "Kellergeschoss (Basement Infrastructure)",
        elevationMsl: -3.5,
        footprint: [[-50, 48], [50, 48], [50, 10], [-50, 10]],
        portals: [
          { id: "p-a-tunnel-conn", name: "Fernwärmetunnel Subterranean Portal", x: 0.0, z: 20.0, type: "tunnel", accessible: true },
        ],
        rooms: [
          {
            id: "room-a-basement-vault",
            name: "Sanatorium Steam Sub-Station & Distribution Cellar",
            bounds: [[-20, 28], [20, 28], [20, 16], [-20, 16]],
            center: [0.0, 22.0],
            purpose: "Heating heat-exchanger junction and service tunnel branch point.",
            accessible: true,
          },
        ],
      },
    ],
  },

  // 2. BUILDING B: SURGICAL PAVILION
  {
    id: "building-b-surgical-pavilion",
    sourceId: "FLK-02",
    numberLabel: "02",
    title: "Surgical Pavilion",
    historicalRole: "Chirurgischer Pavillon (Chirurgie) · Operating Theaters & Sterilization",
    category: "medical",
    structureType: "2-Story Medical Pavilion with Glass Dome Skylight & Ceramic Wainscoting",
    yearBuilt: "1905",
    floors: 2,
    accessibleFloors: ["Erdgeschoss", "Zuschauertribüne"],
    baseY: 1.2,
    roofY: 16.5,
    centroid: [100.0, 25.0],
    width: 60.0,
    depth: 40.0,
    footprint: [
      [70.0, 45.0],
      [130.0, 45.0],
      [130.0, 5.0],
      [70.0, 5.0],
    ],
    portals: [
      { id: "p-b-portal", name: "Surgical Entrance Portico", x: 100.0, z: 45.0, type: "ground", accessible: true },
      { id: "p-b-tunnel", name: "Underground Tunnel Air-Lock", x: 100.0, z: 24.0, floor: "Keller", type: "tunnel", accessible: true },
    ],
    connections: ["route-promenade-sud", "tunnel-surgical-branch"],
    surveyCondition: "Vacated · Preserved Operating Table & Shadowless Lamp",
    hasAccessibleInterior: true,
    investigationAnchorId: "anchor-surgical-ledger",
    floorPlans: [
      {
        floorNumber: 0,
        floorLabel: "Erdgeschoss (Operating Theaters)",
        elevationMsl: 1.2,
        footprint: [[70, 45], [130, 45], [130, 5], [70, 5]],
        portals: [{ id: "p-b-portal", name: "South Entrance", x: 100.0, z: 45.0, type: "ground", accessible: true }],
        rooms: [
          {
            id: "room-b-theater-1",
            name: "Operating Theater 1 (Chirurgischer Saal 1)",
            bounds: [[90, 34], [110, 34], [110, 16], [90, 16]],
            center: [100.0, 25.0],
            purpose: "Monumental operating theater with central hydraulic table, domed skylight, and shadowless surgical lamp.",
            accessible: true,
          },
          {
            id: "room-b-autoclave",
            name: "Sterilization & Autoclave Battery (Sterilisation)",
            bounds: [[92, 16], [108, 16], [108, 6], [92, 6]],
            center: [100.0, 11.0],
            purpose: "Pressurized steam sterilizers, medical drums, and surgical instrument washing.",
            accessible: true,
          },
          {
            id: "room-b-recovery",
            name: "Post-Operative Recovery Ward (Aufwachraum)",
            bounds: [[112, 40], [128, 40], [128, 10], [112, 10]],
            center: [120.0, 25.0],
            purpose: "Clinical recovery ward for post-surgical pulmonary patients.",
            accessible: true,
          },
        ],
      },
    ],
  },

  // 3. BUILDING C: HYDROTHERAPY & BATHHOUSE
  {
    id: "building-c-hydrotherapy-bathhouse",
    sourceId: "FLK-03",
    numberLabel: "03",
    title: "Hydrotherapy & Bathhouse",
    historicalRole: "Badehaus & Hydrotherapie · Thermal Baths, Pools & Balneotherapy",
    category: "medical",
    structureType: "Vaulted Bathhouse with Sunken Immersion Basin & Art-Nouveau Glazed Tiles",
    yearBuilt: "1904",
    floors: 1,
    accessibleFloors: ["Erdgeschoss", "Tauchbecken"],
    baseY: 1.2,
    roofY: 15.0,
    centroid: [-100.0, 25.0],
    width: 60.0,
    depth: 40.0,
    footprint: [
      [-130.0, 45.0],
      [-70.0, 45.0],
      [-70.0, 5.0],
      [-130.0, 5.0],
    ],
    portals: [
      { id: "p-c-portal", name: "Bathhouse South Entrance", x: -100.0, z: 45.0, type: "ground", accessible: true },
      { id: "p-c-tunnel", name: "Hydrotherapy Steam Vault", x: -100.0, z: 24.0, floor: "Keller", type: "tunnel", accessible: true },
    ],
    connections: ["route-promenade-sud", "tunnel-bathhouse-branch"],
    surveyCondition: "Intact Glazed Tiles · Intact Sunken Basin",
    hasAccessibleInterior: true,
    floorPlans: [
      {
        floorNumber: 0,
        floorLabel: "Erdgeschoss (Thermal Baths & Immersion Hall)",
        elevationMsl: 1.2,
        footprint: [[-130, 45], [-70, 45], [-70, 5], [-130, 5]],
        portals: [{ id: "p-c-portal", name: "Entrance Arch", x: -100.0, z: 45.0, type: "ground", accessible: true }],
        rooms: [
          {
            id: "room-c-plunge-pool",
            name: "Central Immersion Plunge Pool (Tauchbecken)",
            bounds: [[-105, 30], [-95, 30], [-95, 20], [-105, 20]],
            center: [-100.0, 25.0],
            purpose: "Sunken tiled therapeutic bath with cold and warm spring circulation.",
            accessible: true,
          },
          {
            id: "room-c-cubicles",
            name: "Perimeter Balneotherapy Cubicles (Wannenbäder)",
            bounds: [[-126, 38], [-110, 38], [-110, 12], [-126, 12]],
            center: [-118.0, 25.0],
            purpose: "Private enameled clawfoot baths with high-pressure massage hoses.",
            accessible: true,
          },
        ],
      },
    ],
  },

  // 4. BUILDING D: PATIENT PAVILION (WOMEN'S WARD)
  {
    id: "building-d-patient-pavilion",
    sourceId: "FLK-04",
    numberLabel: "04",
    title: "Women's Sanatorium Pavilion",
    historicalRole: "Frauen-Lungenheilstätte · Residential Pulmonary Sanatorium",
    category: "residential",
    structureType: "3-Story Brick Pavilion with Stepped Dutch Gables & Sun Verandas",
    yearBuilt: "1903",
    floors: 3,
    accessibleFloors: ["Erdgeschoss", "1.OG", "2.OG"],
    baseY: 1.2,
    roofY: 16.0,
    centroid: [-90.0, -35.0],
    width: 60.0,
    depth: 40.0,
    footprint: [
      [-120.0, -15.0],
      [-60.0, -15.0],
      [-60.0, -55.0],
      [-120.0, -55.0],
    ],
    portals: [{ id: "p-d-portal", name: "South Veranda Portal", x: -90.0, z: -15.0, type: "ground", accessible: true }],
    connections: ["route-service-transverse"],
    surveyCondition: "Vacated · Overgrown Exterior",
    hasAccessibleInterior: true,
    floorPlans: [],
  },

  // 5. BUILDING E: ADMINISTRATION & RECORDS
  {
    id: "building-e-administration-records",
    sourceId: "FLK-05",
    numberLabel: "05",
    title: "Administration & Records Archive",
    historicalRole: "Verwaltungsgebäude & Zentralarchiv · Hospital Administration & Vaults",
    category: "civic",
    structureType: "2-Story Administrative Block with Bedrock Security Vaults",
    yearBuilt: "1901",
    floors: 2,
    accessibleFloors: ["Keller (-3.5m)", "Erdgeschoss"],
    baseY: 1.2,
    roofY: 15.5,
    centroid: [87.5, -35.0],
    width: 55.0,
    depth: 40.0,
    footprint: [
      [60.0, -15.0],
      [115.0, -15.0],
      [115.0, -55.0],
      [60.0, -55.0],
    ],
    portals: [
      { id: "p-e-portal", name: "Administrative South Portico", x: 87.5, z: -15.0, type: "ground", accessible: true },
      { id: "p-e-vault-dn", name: "Records Vault Staircase", x: 105.5, z: -23.0, floor: "Keller", type: "stair", accessible: true },
    ],
    connections: ["route-service-transverse", "tunnel-admin-vault-branch"],
    surveyCondition: "Partially Sealed · Subterranean Security Grille Intact",
    hasAccessibleInterior: true,
    investigationAnchorId: "anchor-director-vault",
    floorPlans: [
      {
        floorNumber: 0,
        floorLabel: "Erdgeschoss (Registry & Director's Suite)",
        elevationMsl: 1.2,
        footprint: [[60, -15], [115, -15], [115, -55], [60, -55]],
        portals: [{ id: "p-e-portal", name: "South Entrance", x: 87.5, z: -15.0, type: "ground", accessible: true }],
        rooms: [
          {
            id: "room-e-registry",
            name: "Clinical Registry Archive (Krankenakten-Archiv)",
            bounds: [[78, -20], [105, -20], [105, -45], [78, -45]],
            center: [91.5, -32.5],
            purpose: "Shelving ranges holding admission ledgers, card catalogues, and archival files.",
            accessible: true,
          },
          {
            id: "room-e-director",
            name: "Director's Executive Office (Direktorenzimmer)",
            bounds: [[65, -20], [77, -20], [77, -40], [65, -40]],
            center: [71.0, -30.0],
            purpose: "Executive office with walnut desk, period green armchair, and wall safe.",
            accessible: true,
          },
        ],
      },
      {
        floorNumber: -1,
        floorLabel: "Kellergeschoss (Subterranean Records Vault)",
        elevationMsl: -3.5,
        footprint: [[70, -25], [105, -25], [105, -45], [70, -45]],
        portals: [{ id: "p-e-tunnel-conn", name: "Heating Tunnel Junction", x: 75.0, z: -35.0, type: "tunnel", accessible: true }],
        rooms: [
          {
            id: "room-e-secret-vault",
            name: "Sealed Classified Records Vault (Geheimarchiv)",
            bounds: [[80, -28], [102, -28], [102, -42], [80, -42]],
            center: [91.0, -35.0],
            purpose: "Locked security iron grille vault concealing redacted clinical quarantine manifests.",
            accessible: true,
            isSecret: true,
          },
        ],
      },
    ],
  },

  // 6. BUILDING H: CENTRAL POWERHOUSE & BOILER BUILDING
  {
    id: "building-h-powerhouse-boiler",
    sourceId: "FLK-08",
    numberLabel: "08",
    title: "Central Powerhouse & Boiler Building",
    historicalRole: "Heizkraftwerk & Schornstein · District Steam Generation & Electrical Grid",
    category: "industrial",
    structureType: "Monumental Industrial Boiler Hall with 38m Octagonal Red Brick Smokestack",
    yearBuilt: "1900",
    floors: 2,
    accessibleFloors: ["Kesselhaus", "Kranbühne"],
    baseY: 1.0,
    roofY: 38.0,
    centroid: [0.0, -95.0],
    width: 80.0,
    depth: 40.0,
    footprint: [
      [-40.0, -75.0],
      [40.0, -75.0],
      [40.0, -115.0],
      [-40.0, -115.0],
    ],
    portals: [
      { id: "p-h-door", name: "Boiler Hall South Equipment Portal", x: 0.0, z: -75.0, type: "ground", accessible: true },
      { id: "p-h-tunnel-main", name: "Fernwärmetunnel Primary Terminal", x: 0.0, z: -85.0, floor: "Keller", type: "tunnel", accessible: true },
    ],
    connections: ["route-central-allee", "tunnel-main-spine"],
    surveyCondition: "Boiler Battery Preserved · Smokestack Structurally Sound",
    hasAccessibleInterior: true,
    investigationAnchorId: "anchor-heating-manifest",
    floorPlans: [
      {
        floorNumber: 0,
        floorLabel: "Kesselhaus (Boiler Hall Floor)",
        elevationMsl: 1.0,
        footprint: [[-40, -75], [40, -75], [40, -115], [-40, -115]],
        portals: [{ id: "p-h-door", name: "Equipment Doors", x: 0.0, z: -75.0, type: "ground", accessible: true }],
        rooms: [
          {
            id: "room-h-boilers",
            name: "Steam Boiler Battery & Turbine Hall",
            bounds: [[-35, -78], [35, -78], [35, -110], [-35, -110]],
            center: [0.0, -94.0],
            purpose: "3 industrial boilers, coal stoking chutes, steam turbines, and primary heating manifold.",
            accessible: true,
          },
        ],
      },
    ],
  },
];

export const FALKENRUH_UNDERGROUND_GALLERIES: readonly UndergroundGallery[] = [
  {
    id: "tunnel-main-spine",
    name: "Central Heating Tunnel (Fernwärmetunnel Hauptstrang)",
    level: -1,
    levelLabel: "-3.5m",
    depthY: -3.5,
    type: "mainHaulageDrift",
    footprint: [
      [-1.6, -85.0],
      [1.6, -85.0],
      [1.6, 24.0],
      [-1.6, 24.0],
    ],
    center: [0.0, -30.0],
    supportType: "Segmental Red Brick Groin Vault with Concrete Foundations",
    status: "accessible",
    description: "High-pressure steam and condensate utility tunnel connecting the Powerhouse directly to the Main Sanatorium.",
  },
  {
    id: "tunnel-surgical-branch",
    name: "Surgical Pavilion Utility Branch (Ostflügel-Stollen)",
    level: -1,
    levelLabel: "-3.5m",
    depthY: -3.5,
    type: "substation",
    footprint: [
      [1.6, 22.5],
      [75.0, 22.5],
      [75.0, 25.5],
      [1.6, 25.5],
    ],
    center: [38.0, 24.0],
    supportType: "Red Brick Vaulted Arch",
    status: "accessible",
    description: "East tunnel feeding clinical steam and hot water to the Surgical Pavilion autoclaves.",
  },
  {
    id: "tunnel-bathhouse-branch",
    name: "Hydrotherapy Thermal Branch (Westflügel-Stollen)",
    level: -1,
    levelLabel: "-3.5m",
    depthY: -3.5,
    type: "substation",
    footprint: [
      [-75.0, 22.5],
      [-1.6, 22.5],
      [-1.6, 25.5],
      [-75.0, 25.5],
    ],
    center: [-38.0, 24.0],
    supportType: "Red Brick Vaulted Arch",
    status: "accessible",
    description: "Heavy insulated dual steam lines supplying the thermal bathhouse pools and heating manifolds.",
  },
  {
    id: "tunnel-admin-vault-branch",
    name: "Subterranean Records Corridor (Archiv-Verbindungsgang)",
    level: -1,
    levelLabel: "-3.5m",
    depthY: -3.5,
    type: "archivalVault",
    footprint: [
      [1.6, -36.5],
      [75.0, -36.5],
      [75.0, -33.5],
      [1.6, -33.5],
    ],
    center: [38.0, -35.0],
    supportType: "Heavy Masonry Security Vault Passage",
    status: "restricted",
    description: "Service passage leading to the restricted records vault beneath the Administration Building.",
    isSecret: true,
  },
];

export const FALKENRUH_CIRCULATION_ROUTES: readonly CirculationRoute[] = [
  {
    id: "route-central-allee",
    name: "Central Carriage Avenue (Haupt-Kutschenallee)",
    type: "road",
    from: [0.0, 75.0],
    to: [0.0, -95.0],
    y0: 1.0,
    y1: 1.0,
    width: 8.0,
    description: "The primary north-south carriage spine connecting the historic gatehouse directly to all campus pavilions.",
  },
  {
    id: "route-promenade-sud",
    name: "South Forest Promenade (Südliche Waldpromenade)",
    type: "path",
    from: [-135.0, 53.0],
    to: [135.0, 53.0],
    y0: 1.0,
    y1: 1.0,
    width: 6.0,
    description: "Transverse pedestrian avenue linking the Bathhouse, Main Sanatorium, and Surgical Pavilion.",
  },
  {
    id: "route-service-transverse",
    name: "Mid-Campus Service Road (Wirtschaftsweg)",
    type: "road",
    from: [-135.0, -15.0],
    to: [135.0, -15.0],
    y0: 1.0,
    y1: 1.0,
    width: 6.0,
    description: "Industrial delivery avenue servicing the Kitchen, Laundry, and Administration facilities.",
  },
];

export const FALKENRUH_INVESTIGATION_POINTS: readonly InvestigationSpot[] = [
  {
    id: "spot-admission-ledger",
    name: "Clinical Admission Register 1938",
    x: 30.0,
    z: 38.0,
    y: 1.2,
    type: "evidence",
    description: "Registry records for Ward 102 abruptly terminating in November 1938 without discharge notices.",
  },
  {
    id: "spot-surgical-ledger",
    name: "Surgical Pavilion Operating Theater 1 Log",
    x: 100.0,
    z: 25.0,
    y: 1.2,
    type: "evidence",
    description: "Surgical theater register documenting unindexed pulmonary resections conducted under emergency protocol.",
  },
  {
    id: "spot-heating-manifest",
    name: "Heizkraftwerk Steam Distribution Manifold",
    x: 26.0,
    z: -91.0,
    y: 1.0,
    type: "evidence",
    description: "Steam pressure logs indicating continuous thermal distribution to sealed underground vaults after surface evacuation.",
  },
  {
    id: "spot-director-vault",
    name: "Sealed Records Vault Directorial Memorandum",
    x: 91.0,
    z: -35.0,
    y: -3.5,
    type: "evidence",
    description: "Directorial orders mandating the immurement of classified clinical files within the lower records vault.",
  },
  {
    id: "spot-return-lamp",
    name: "Victorian Return Lamp (Arrival Waypoint)",
    x: 8.0,
    z: 62.0,
    y: 1.0,
    type: "lamp",
    description: "Historic cast-iron gas-converted lamp marking the threshold between the Meridian Trust Archive and Falkenruh Sanatorium.",
  },
];

// Lookup dictionaries
export const FALKENRUH_BUILDING_BY_ID: Record<string, CatalogBuilding> = Object.fromEntries(
  FALKENRUH_BUILDINGS_CATALOG.map((b) => [b.id, b])
);
export const FALKENRUH_GALLERY_BY_ID: Record<string, UndergroundGallery> = Object.fromEntries(
  FALKENRUH_UNDERGROUND_GALLERIES.map((g) => [g.id, g])
);
export const FALKENRUH_ROUTE_BY_ID: Record<string, CirculationRoute> = Object.fromEntries(
  FALKENRUH_CIRCULATION_ROUTES.map((r) => [r.id, r])
);
export const FALKENRUH_SPOT_BY_ID: Record<string, InvestigationSpot> = Object.fromEntries(
  FALKENRUH_INVESTIGATION_POINTS.map((s) => [s.id, s])
);
