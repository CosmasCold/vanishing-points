"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { CASE_CONCLUSION_REQUIREMENTS } from '@/data/caseConclusion';
import { archiveCaseFolderById, caseFolderEvidence } from '@/data/archiveCaseFolders';
import { caseRoute } from '@/lib/caseRoutes';
import { useGameStore } from '@/stores/gameStore';
import { playSelect, playTick } from '@/components/shared/investigatorAudio';
import { vpGlobalStyles } from '@/components/shared/investigatorTheme';
import styles from './ArchiveFieldTravel.module.css';

const DESTINATION_DEFS = [
  {
    id: 'case-01',
    location: 'st-elmo-lighthouse',
    number: '01',
    name: 'St. Elmo Lighthouse',
    region: 'Oregon, United States',
    record: 'Keeper’s Log · 14 March 1942',
    description:
      'A keeper’s record, a dead lamp, and a headland traverse that will not close: 8.9 metres of horizontal shear and a reef bearing 6.1° off the 1942 chart.',
  },
  {
    id: 'case-02',
    location: 'falkenruh',
    number: '02',
    name: 'Falkenruh Sanatorium',
    region: 'Brandenburg Forest, Germany',
    record: '1938 Clinical Admission Register & Ward Transfer Log',
    description:
      'Clinical admission registers for Ward B-3 end in November 1938 without discharge receipts, transfers, or mortuary certificates; a +2.2 m wall discrepancy separates two eras of the same room.',
  },
  {
    id: 'case-03',
    location: 'borovsko',
    number: '03',
    name: 'Borovsko',
    region: 'Central Bohemia, Czech Republic',
    record: '1939–1950 Highway Engineering Drawings & Reservoir Log',
    description:
      'Pre-war drawings use the Adriatic datum; the submerged Pier 2 rivet and valley-to-deck traverse leave a +1.45 m residual that no single survey datum explains.',
  },
  {
    id: 'case-04',
    location: 'ani',
    number: '04',
    name: 'Ani',
    region: 'Kars Province, Türkiye',
    record: 'Northern Double-Wall Traverse & Citadel Laser Survey',
    description:
      'The northern double-wall traverse corrects the published plans; a laser prism aimed from the Citadel threshold stops 40 metres short inside uncarved basalt.',
  },
  {
    id: 'case-05',
    location: 'sedlec-ossuary',
    number: '05',
    name: 'Sedlec Ossuary',
    region: 'Kutná Hora, Czech Republic',
    record: '1870 Parish Inventory & Masonry Fabric Record',
    description:
      'A consecrated burial chapel cared for across centuries: the 1870 parish inventory and masonry fabric are read as architectural and archival record, with one small 3.1 m residual left unreconciled.',
  },
  {
    id: 'case-06',
    location: 'canfranc-station',
    number: '06',
    name: 'Canfranc Station',
    region: 'Pyrenees, Spain',
    record: '1943 Dual-Gauge Freight Manifest & Paper-Tape Relay Log',
    description:
      'A 1943 dual-gauge freight manifest logs the same tungsten-ore wagons twice; a paper-tape relay records a 14-axle Track-4 passage three nights running on a track pinned out of service.',
  },
  {
    id: 'case-07',
    location: 'gedi',
    number: '07',
    name: 'Gedi',
    region: 'Kilifi County, Kenya',
    record: 'Gedi Water-Table & Conduit Survey',
    description:
      'A medieval Swahili coral-rag city of wells and conduits; its falling freshwater lens is written into stone, with a 4 cm well oscillation out of phase with the tide by an exact constant.',
  },
  {
    id: 'case-08',
    location: 'vallencourt-estate',
    number: '08',
    name: 'Vallencourt Estate',
    region: 'Northern France',
    record: 'Estate Cadastre & Four-Century Renovation Ledger',
    description:
      'Four centuries of estate partitions explain most blocked doors and servant corridors; the mausoleum fabric carries a discrepancy the cadastre does not.',
  },
  {
    id: 'case-09',
    location: 'hashima-island',
    number: '09',
    name: 'Hashima Island',
    region: 'Nagasaki Prefecture, Japan',
    record: 'Block 65 Elevations & Shaft 2 Sub-Seabed Chart',
    description:
      'Block 65 and the stepped seawall resolve most missing-room claims by floor-numbering convention, while Shaft 2 carries a dry pressure pulse beneath the sealed bulkhead.',
  },
  {
    id: 'case-10',
    location: 'goli-otok',
    number: '10',
    name: 'Goli Otok',
    region: 'Kvarner Gulf, Croatia',
    record: 'Camp & Penal-Industrial Phase Survey',
    description:
      'The phase survey separates the 1949–1956 political camp from the 1956–1988 penal-industrial prison — two distinct building histories kept distinct on one karst island.',
  },
  {
    id: 'case-11',
    location: 'villa-epecuen',
    number: '11',
    name: 'Villa Epecuén',
    region: 'Laguna Epecuén, Buenos Aires, Argentina',
    record: '1977–1985 Dyke & Lake-Level Series',
    description:
      'The 1977–1985 dyke and lake-level series records the rising hypersaline lagoon and the 10 November 1985 breach that drowned Villa Epecuén.',
  },
  {
    id: 'case-12',
    location: 'kamen-12',
    number: '12',
    name: 'Kamen-12',
    region: 'Dinaric Alps, Southeastern Europe',
    record: 'Final Aircraft Movement Register & Decommissioning Order',
    description:
      'A final aircraft movement register logs three sorties after demolition charges sealed Gallery 2; telemetry cross-matches Canfranc’s Track-4 anomaly.',
  },
  {
    id: 'case-13',
    location: 'veyrsk',
    number: '13',
    name: 'Veyrsk',
    region: 'The High Arctic',
    record: 'Veyrsk Final Evacuation Register & Boiler Inspection',
    description:
      'The evacuation register claims an orderly summer shutdown; the frozen boiler plant proves heavy winter load at abandonment, and 1879 brass survey tags sit in a deep coal drift.',
  },
  {
    id: 'case-14',
    location: 'voron-2',
    number: '14',
    name: 'Voron-2',
    region: 'Eastern European Forest Zone',
    record: '1989 Receiver Hall Log & Archive Recording 1989/14',
    description:
      'A 1989 receiver log and ionospheric chart strip away weather and false returns until one clean bearing holds 8.58° W toward St Kilda, echoing St. Elmo’s 6.0-second pulse.',
  },
  {
    id: 'case-15',
    location: 'st-kilda',
    number: '15',
    name: 'St Kilda',
    region: 'Outer Hebrides, Scotland',
    record: '1892 Meridian Hydrographic Sheet & Cleit Survey',
    description:
      'A working economy of ~1,400 stone cleits, the 1930 evacuation, and a 1929 calm-sky corpusant; the 1892 Meridian sheet’s marginal bearing repeats the 6.1° / 8.9 m residual from St. Elmo.',
  },
] as const;

type DestinationDefinition = typeof DESTINATION_DEFS[number];
export type FieldCaseId = DestinationDefinition['id'];

export const FIELD_DESTINATIONS = DESTINATION_DEFS.map((item) => {
  const folder = archiveCaseFolderById(item.id);
  return {
    ...item,
    name: folder?.title ?? item.name,
    coordinate: folder?.coordinate ?? null,
  };
});

type FieldDestination = (typeof FIELD_DESTINATIONS)[number];
type SiteState = 'available' | 'active' | 'completed' | 'backtrack' | 'locked';
type FilterId = 'all' | 'available' | 'completed';

const STATE_LABELS: Record<SiteState, string> = {
  available: 'Available',
  active: 'Active Survey',
  completed: 'Survey Complete',
  backtrack: 'Backtrack Available',
  locked: 'Locked',
};

const FILTERS: readonly { id: FilterId; label: string }[] = [
  { id: 'all', label: 'All Sites' },
  { id: 'available', label: 'Available' },
  { id: 'completed', label: 'Completed' },
];

const OBSERVED_STATES = new Set(['OBSERVED', 'VERIFIED', 'RECORDED', 'PROVISIONAL', 'SUPPORTED', 'STRONGLY_SUPPORTED']);

/* Cartographic geometry for the preserved field atlas artwork (1536 × 1024).
 * Site coordinates drive silent map placement only; displayed coordinates come
 * from the canonical Archive case folders. */
const MAP_WIDTH = 1536;
const MAP_HEIGHT = 1024;
const MAP_ZOOM = 1.85;
const ARCHIVE_ORIGIN = { x: 769, y: 288 };

const SITE_LON_LAT: Record<FieldCaseId, readonly [longitude: number, latitude: number]> = {
  'case-01': [-124.11, 44.67],
  'case-02': [13.1, 52.4],
  'case-03': [15.0, 49.7],
  'case-04': [43.6, 40.5],
  'case-05': [15.27, 49.95],
  'case-06': [-0.5, 42.7],
  'case-07': [40.1, -3.3],
  'case-08': [2.5, 48.5],
  'case-09': [129.7, 32.6],
  'case-10': [14.9, 44.8],
  'case-11': [-62.5, -37.0],
  'case-12': [18.0, 43.0],
  'case-13': [20.0, 75.0],
  'case-14': [30.0, 53.0],
  'case-15': [-8.58, 57.81],
};

function projectSite(lon: number, lat: number) {
  return {
    x: 30 + ((lon + 180) / 360) * 1478,
    y: Math.min(930, Math.max(72, 509 - lat * 4.3)),
  };
}

const SITE_COORDS = Object.fromEntries(
  FIELD_DESTINATIONS.map((item) => [item.id, projectSite(...SITE_LON_LAT[item.id as FieldCaseId])]),
) as Record<FieldCaseId, { x: number; y: number }>;

const ARC_PATH = (() => {
  return (target: { x: number; y: number }) => {
    const { x: ax, y: ay } = ARCHIVE_ORIGIN;
    const { x: bx, y: by } = target;
    const dx = bx - ax;
    const dy = by - ay;
    const bend = 0.14;
    const cx = (ax + bx) / 2 - dy * bend;
    const cy = (ay + by) / 2 + dx * bend;
    return `M ${ax} ${ay} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${bx.toFixed(2)} ${by.toFixed(2)}`;
  };
})();

function matchesFilter(filter: FilterId, state: SiteState) {
  if (filter === 'available') return state === 'available' || state === 'active' || state === 'backtrack';
  if (filter === 'completed') return state === 'completed';
  return true;
}

function coverMetrics(width: number, height: number) {
  const mapAspect = MAP_WIDTH / MAP_HEIGHT;
  const viewAspect = width / height;
  let renderedWidth: number;
  let renderedHeight: number;
  let offsetX: number;
  let offsetY: number;
  if (viewAspect > mapAspect) {
    renderedWidth = width;
    renderedHeight = width / mapAspect;
    offsetX = 0;
    offsetY = (height - renderedHeight) / 2;
  } else {
    renderedHeight = height;
    renderedWidth = height * mapAspect;
    offsetX = (width - renderedWidth) / 2;
    offsetY = 0;
  }
  return { renderedWidth, renderedHeight, offsetX, offsetY };
}

const PERIMETER_LATS = ['60° N', '30° N', '0°', '30° S'];
const PERIMETER_LONS = ['120° W', '60° W', '0°', '60° E', '120° E'];

export default function ArchiveFieldTravel({panelRef, selectedCase, confirmed, departing, onSelect, onTravel, onClose}: {
  panelRef: RefObject<HTMLElement | null>; selectedCase: FieldCaseId; confirmed: boolean; departing: boolean;
  onSelect: (id: FieldCaseId, location: string) => void; onTravel: () => void; onClose: () => void;
}) {
  const selected = FIELD_DESTINATIONS.find(item => item.id === selectedCase) ?? FIELD_DESTINATIONS[0];
  const panelNodeRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pendingDeployRef = useRef<FieldCaseId | null>(null);
  const [hoveredId, setHoveredId] = useState<FieldCaseId | null>(null);
  const [filter, setFilter] = useState<FilterId>('all');
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

  const caseProgress = useGameStore((state) => state.caseProgress);
  const evidence = useGameStore((state) => state.evidence);
  const events = useGameStore((state) => state.events);
  const narrativeTools = useGameStore((state) => state.narrativeTools);

  const siteStates = useMemo<Record<FieldCaseId, SiteState>>(() => {
    const concluded = new Set<string>();
    for (const progress of Object.values(caseProgress)) {
      if (progress.lifecycle === 'ARCHIVE') concluded.add(progress.caseId);
    }
    for (const event of events) {
      if (event.type === 'CASE_CONCLUDED') concluded.add(event.caseId);
    }

    const states = {} as Record<FieldCaseId, SiteState>;
    for (const item of FIELD_DESTINATIONS) {
      const id = item.id as FieldCaseId;
      if (!caseRoute(id)) {
        states[id] = 'locked';
        continue;
      }
      if (concluded.has(id)) {
        const requirement = CASE_CONCLUSION_REQUIREMENTS[id];
        const hasBacktrack = requirement?.conditionalEvidence.some((conditional) =>
          narrativeTools.includes(conditional.requiresTool) &&
          !OBSERVED_STATES.has(evidence[conditional.id]?.epistemicState ?? 'UNKNOWN'),
        ) ?? false;
        states[id] = hasBacktrack ? 'backtrack' : 'completed';
        continue;
      }
      const progress = caseProgress[id];
      if (progress && progress.opened && progress.lifecycle !== 'OPEN') {
        states[id] = 'active';
      } else {
        states[id] = 'available';
      }
    }
    return states;
  }, [caseProgress, evidence, events, narrativeTools]);

  const evidenceCounts = useMemo(() => {
    const counts = {} as Record<FieldCaseId, { observed: number; total: number }>;
    for (const item of FIELD_DESTINATIONS) {
      const id = item.id as FieldCaseId;
      const packet = caseFolderEvidence(id);
      const observed = packet.filter((entry) => {
        const state = evidence[entry.id]?.epistemicState;
        return state !== undefined && state !== 'UNKNOWN' && state !== 'REJECTED';
      }).length;
      counts[id] = { observed, total: packet.length };
    }
    return counts;
  }, [evidence]);

  const filterCounts = useMemo(() => {
    const counts: Record<FilterId, number> = { all: FIELD_DESTINATIONS.length, available: 0, completed: 0 };
    for (const item of FIELD_DESTINATIONS) {
      const state = siteStates[item.id as FieldCaseId];
      if (matchesFilter('available', state)) counts.available += 1;
      if (matchesFilter('completed', state)) counts.completed += 1;
    }
    return counts;
  }, [siteStates]);

  const visibleDestinations = useMemo(
    () => FIELD_DESTINATIONS.filter((item) => matchesFilter(filter, siteStates[item.id as FieldCaseId])),
    [filter, siteStates],
  );

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setStageSize((previous) => (
        Math.abs(previous.width - rect.width) < 0.5 && Math.abs(previous.height - rect.height) < 0.5
          ? previous
          : { width: rect.width, height: rect.height }
      ));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const pending = pendingDeployRef.current;
    if (pending && confirmed && selectedCase === pending) {
      pendingDeployRef.current = null;
      onTravel();
    }
  }, [confirmed, onTravel, selectedCase]);

  const focusedSite = hoveredId
    ? FIELD_DESTINATIONS.find((item) => item.id === hoveredId) ?? selected
    : selected;
  const focusedId = focusedSite.id as FieldCaseId;
  const focusedState = siteStates[focusedId];
  const focusedCoords = SITE_COORDS[focusedId];
  const focusedEvidence = evidenceCounts[focusedId];

  const camera = useMemo(() => {
    const width = stageSize.width || 768;
    const height = stageSize.height || 720;
    const { renderedWidth, renderedHeight, offsetX, offsetY } = coverMetrics(width, height);
    const baseX = offsetX + (focusedCoords.x / MAP_WIDTH) * renderedWidth;
    const baseY = offsetY + (focusedCoords.y / MAP_HEIGHT) * renderedHeight;
    const targetX = width * 0.5;
    const targetY = height * 0.4;
    const minX = width - (offsetX + renderedWidth) * MAP_ZOOM;
    const maxX = -offsetX * MAP_ZOOM;
    const minY = height - (offsetY + renderedHeight) * MAP_ZOOM;
    const maxY = -offsetY * MAP_ZOOM;
    const x = Math.min(maxX, Math.max(minX, targetX - baseX * MAP_ZOOM));
    const y = Math.min(maxY, Math.max(minY, targetY - baseY * MAP_ZOOM));
    return {
      width,
      height,
      renderedWidth,
      renderedHeight,
      offsetX,
      offsetY,
      x,
      y,
    };
  }, [focusedCoords.x, focusedCoords.y, stageSize.height, stageSize.width]);

  const setPanelNode = (node: HTMLElement | null) => {
    panelNodeRef.current = node;
    panelRef.current = node;
  };

  const focusRow = (id: FieldCaseId) => {
    requestAnimationFrame(() => {
      const row = panelNodeRef.current?.querySelector<HTMLButtonElement>(`[data-case="${id}"]`);
      if (!row) return;
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };

  const selectSite = (item: FieldDestination, sound: 'select' | 'tick' | 'none' = 'select') => {
    if (departing) return;
    const id = item.id as FieldCaseId;
    if (siteStates[id] === 'locked') {
      setHoveredId(id);
      if (sound !== 'none') playTick();
      return;
    }
    if (sound === 'select') playSelect();
    if (sound === 'tick') playTick();
    setHoveredId(null);
    onSelect(id, item.location);
  };

  const launch = (site: FieldDestination | null = focusedSite) => {
    if (departing || !site) return;
    const id = site.id as FieldCaseId;
    if (siteStates[id] === 'locked') return;
    playSelect();
    if (selectedCase !== id || !confirmed) {
      pendingDeployRef.current = id;
      onSelect(id, site.location);
      return;
    }
    onTravel();
  };

  const cycleSite = (direction: 1 | -1) => {
    if (departing || !visibleDestinations.length) return;
    const currentId = hoveredId ?? selectedCase;
    let index = visibleDestinations.findIndex((item) => item.id === currentId);
    if (index < 0) index = direction > 0 ? -1 : 0;
    const candidate = visibleDestinations[(index + direction + visibleDestinations.length) % visibleDestinations.length];
    const id = candidate.id as FieldCaseId;
    playTick();
    setHoveredId(id);
    if (siteStates[id] !== 'locked') onSelect(id, candidate.location);
    focusRow(id);
  };

  const changeFilter = (next: FilterId) => {
    if (departing || next === filter) return;
    playTick();
    setHoveredId(null);
    setFilter(next);
  };

  const key = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Tab') {
      const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      const first = focusable[0], last = focusable.at(-1);
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === event.currentTarget)) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === event.currentTarget)) {
        event.preventDefault(); first.focus();
      }
      return;
    }
    if (departing || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
      cycleSite(direction);
      return;
    }

    if (event.key === 'Enter') {
      const target = event.target as HTMLElement | null;
      const action = target?.closest<HTMLElement>('[data-action]')?.dataset.action;
      if (action === 'close' || action === 'depart' || action === 'filter') return;
      event.preventDefault();
      if (action === 'site') {
        const siteId = target?.closest<HTMLElement>('[data-case]')?.dataset.case;
        const site = FIELD_DESTINATIONS.find((item) => item.id === siteId) ?? null;
        if (!site) return;
        if (selectedCase === site.id) launch(site);
        else selectSite(site);
        return;
      }
      launch(selected);
    }
  };

  const deployLabel = departing
    ? 'Leaving the Archive'
    : focusedState === 'active' || focusedState === 'backtrack' || focusedState === 'completed'
      ? `Resume ${focusedSite.name}`
      : `Deploy to ${focusedSite.name}`;

  const arc = ARC_PATH(focusedCoords);
  const mapArtStyle = {
    left: `${camera.offsetX}px`,
    top: `${camera.offsetY}px`,
    width: `${camera.renderedWidth}px`,
    height: `${camera.renderedHeight}px`,
  };

  return <div className={`archiveInspectionRoot vp-root ${styles.root} ${departing ? styles.departing : ''}`}>
    <style>{vpGlobalStyles}</style>
    <section ref={setPanelNode} role="dialog" aria-modal="true" aria-labelledby="field-atlas-title"
      tabIndex={-1} className={styles.screen} onKeyDown={key}
      onPointerDown={event => event.stopPropagation()} onMouseDown={event => event.stopPropagation()}>

      <aside className={styles.indexColumn}>
        <header className={styles.masthead}>
          <p className={styles.kicker}>MERIDIAN TRUST · FIELD DISPATCH</p>
          <h1 id="field-atlas-title" className={styles.title}>
            <span>The Archive</span>
            <em>Field Dispatch</em>
          </h1>
          <div className={styles.titleRule} aria-hidden="true" />
          <p className={styles.deck}>Fifteen canonical survey sites, one unresolved atlas.</p>
        </header>

        <div className={styles.filterRow} role="group" aria-label="Filter destinations">
          {FILTERS.map((entry) => (
            <button key={entry.id} type="button" data-action="filter" data-filter={entry.id}
              className={`${styles.filterPill} ${filter === entry.id ? styles.filterActive : ''}`}
              aria-pressed={filter === entry.id} disabled={departing}
              onClick={() => changeFilter(entry.id)}>
              <span>{entry.label}</span>
              <span className={styles.filterCount}>{filterCounts[entry.id]}</span>
            </button>
          ))}
        </div>

        <div className={`${styles.indexScroll} vp-scroll`} role="listbox" aria-label="Survey destinations">
          {visibleDestinations.length === 0 && (
            <p className={styles.emptyState}>No surveys match this view yet.</p>
          )}
          {visibleDestinations.map((item) => {
            const id = item.id as FieldCaseId;
            const state = siteStates[id];
            const isSelected = selectedCase === id;
            const isFocused = focusedId === id;
            return <button key={id} type="button" role="option" data-case={id} data-action="site" data-state={state}
              aria-selected={isSelected} aria-current={isSelected ? 'true' : undefined}
              aria-label={`${item.name}, ${item.region}, ${STATE_LABELS[state]}`}
              className={`${styles.indexRow} ${isSelected ? styles.rowSelected : ''} ${isFocused ? styles.rowFocused : ''}`}
              onPointerEnter={() => {
                if (departing) return;
                setHoveredId(id);
                playTick();
              }}
              onPointerLeave={() => setHoveredId((current) => current === id ? null : current)}
              onFocus={() => { if (!departing) setHoveredId(id); }}
              onBlur={() => setHoveredId((current) => current === id ? null : current)}
              onClick={() => selectSite(item)}>
              <span className={styles.rowIndicator} aria-hidden="true" />
              <span className={styles.rowBody}>
                <span className={styles.rowName}>{item.name}</span>
                <span className={styles.rowMeta}>
                  <span className={styles.rowRegion}>{item.region}</span>
                  <span className={styles.rowDot} aria-hidden="true" />
                  <span className={styles.rowStatus} data-state={state}>{STATE_LABELS[state]}</span>
                </span>
              </span>
              <span className={styles.rowNumber} aria-hidden="true">{item.number}</span>
            </button>;
          })}
        </div>

        <footer className={styles.indexFooter}>
          <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
          <span><kbd>ENTER</kbd> Deploy</span>
          <span><kbd>ESC</kbd> Close</span>
        </footer>
      </aside>

      <div ref={stageRef} className={styles.mapStage}>
        <div className={styles.mapViewport} aria-hidden="true">
          <div className={styles.mapCamera} style={{
            transform: `translate3d(${camera.x.toFixed(2)}px, ${camera.y.toFixed(2)}px, 0) scale(${MAP_ZOOM})`,
          }}>
            <img className={styles.mapArt} style={mapArtStyle} src="/images/archive/maps/archive-field-atlas.jpg" alt="" draggable={false} />
            <div className={styles.mapGrade} style={mapArtStyle} />
            <svg className={styles.mapVector} style={mapArtStyle} viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} aria-hidden="true">
              <defs>
                <linearGradient id="vp-arc-gradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f4e6c3" stopOpacity="0.38" />
                  <stop offset="46%" stopColor="#dfb462" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#f4e6c3" stopOpacity="0.86" />
                </linearGradient>
              </defs>
              <g key={`${focusedId}-arc`} className={styles.arcGroup}>
                <path className={styles.arcGlow} d={arc} pathLength={1} vectorEffect="non-scaling-stroke" />
                <path className={styles.arc} d={arc} pathLength={1} vectorEffect="non-scaling-stroke" />
              </g>
              <g className={styles.hub} transform={`translate(${ARCHIVE_ORIGIN.x} ${ARCHIVE_ORIGIN.y})`}>
                <circle className={styles.hubRing} r="7" vectorEffect="non-scaling-stroke" />
                <circle className={styles.hubDot} r="2.4" />
                <text className={styles.hubLabel} x="12" y="-9">The Archive</text>
              </g>
              <g key={`${focusedId}-reticle`} className={styles.reticleGroup} transform={`translate(${focusedCoords.x} ${focusedCoords.y})`}
                data-state={focusedState}>
                <circle className={styles.reticlePulse} r="30" vectorEffect="non-scaling-stroke" />
                <circle className={styles.reticleOuter} r="34" vectorEffect="non-scaling-stroke" />
                <circle className={styles.reticleRing} r="20" vectorEffect="non-scaling-stroke" />
                <line className={styles.reticleTick} x1="-44" y1="0" x2="-31" y2="0" vectorEffect="non-scaling-stroke" />
                <line className={styles.reticleTick} x1="31" y1="0" x2="44" y2="0" vectorEffect="non-scaling-stroke" />
                <line className={styles.reticleTick} x1="0" y1="-44" x2="0" y2="-31" vectorEffect="non-scaling-stroke" />
                <line className={styles.reticleTick} x1="0" y1="31" x2="0" y2="44" vectorEffect="non-scaling-stroke" />
                <circle className={styles.reticleDot} r="2.8" />
              </g>
            </svg>
          </div>
          <div className={styles.mapVignette} />
          <div className={styles.mapGrain} />
        </div>

        <div className={styles.perimeter} aria-hidden="true">
          <span className={styles.perimeterEdgeTop} />
          <span className={styles.perimeterEdgeBottom} />
          <span className={styles.perimeterEdgeLeft} />
          <span className={styles.perimeterEdgeRight} />
          <div className={styles.latLabels}>
            {PERIMETER_LATS.map((label) => <span key={label}>{label}</span>)}
          </div>
          <div className={styles.lonLabels}>
            {PERIMETER_LONS.map((label) => <span key={label}>{label}</span>)}
          </div>
        </div>

        <div className={styles.stageFeather} aria-hidden="true" />

        <footer className={styles.dispatchBar} aria-live="polite" aria-atomic="true">
          <div className={styles.dispatchTop}>
            <div className={styles.dispatchHeading}>
              <div className={styles.dispatchMeta}>
                <span className={styles.statusPill} data-state={focusedState}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  {STATE_LABELS[focusedState]}
                </span>
                <span className={styles.dispatchCase}>Field case {focusedSite.number}</span>
                {focusedSite.coordinate && <span className={styles.dispatchCoord}>{focusedSite.coordinate}</span>}
              </div>
              <h2 className={styles.dispatchTitle} data-state={focusedState}>{focusedSite.name}</h2>
              <p className={styles.dispatchRegion}>{focusedSite.region}</p>
            </div>
          </div>

          <p className={styles.dispatchBrief}>{focusedSite.description}</p>

          {focusedState === 'backtrack' && (
            <p className={styles.gateNote}>A held instrument now opens additional evidence at this concluded site.</p>
          )}
          {focusedState === 'locked' && (
            <p className={styles.gateNote}>No survey route is registered for this site. Field dispatch is locked.</p>
          )}

          <div className={styles.dispatchFooter}>
            <div className={styles.dispatchEvidence}>
              <span className={styles.evidenceRecord}>{focusedSite.record}</span>
              <span className={styles.evidenceCount}>
                {focusedEvidence.total > 0
                  ? `${focusedEvidence.observed} of ${focusedEvidence.total} evidence items observed`
                  : 'Evidence packet pending'}
              </span>
            </div>
            <div className={styles.dispatchActions}>
              <button className={styles.deploy} data-action="depart" type="button"
                disabled={departing || focusedState === 'locked'} onClick={() => launch(focusedSite)}>
                <span>{deployLabel}</span>
                <span className={styles.deployArrow} aria-hidden="true">→</span>
              </button>
              <button className={styles.closePill} data-action="close" type="button" disabled={departing}
                onClick={onClose} aria-label="Close field atlas and return to the Archive">
                <span>Close</span><kbd>ESC</kbd>
              </button>
            </div>
          </div>
        </footer>
      </div>

      <div className={styles.transit} aria-hidden={!departing}>
        <span className={styles.transitKicker}>Field dispatch · The Archive</span>
        <p>{selected.name}</p>
        <span className={styles.transitRegion}>{selected.region}</span>
        <span className={styles.transitLine} />
      </div>
    </section>
  </div>;
}
