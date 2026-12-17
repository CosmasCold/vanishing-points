"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { CASE_CONCLUSION_REQUIREMENTS } from '@/data/caseConclusion';
import { WALL_MAP_EDGES } from '@/data/narrativeTypes';
import { caseRoute } from '@/lib/caseRoutes';
import { useGameStore } from '@/stores/gameStore';
import { playSelect, playTick } from '@/components/shared/investigatorAudio';
import { vpGlobalStyles } from '@/components/shared/investigatorTheme';
import styles from './ArchiveFieldTravel.module.css';

export const FIELD_DESTINATIONS = [
  {id:'case-01', location:'st-elmo-lighthouse', number:'01', name:'St. Elmo', subtitle:'The lighthouse',
    region:'North Atlantic coast', record:'Keeper’s log · 14 March 1942', image:'/images/stelmoload.png',
    description:'A light at the edge of the Atlantic. The keeper’s account ends before the records do.'},
  {id:'case-02', location:'falkenruh', number:'02', name:'Falkenruh Sanatorium', subtitle:'The Quiet Ward',
    region:'Brandenburg Forest, Germany', record:'1938 Clinical Admission Register & Ward Transfer Log', image:'/images/falkenruh-field-atlas.png',
    description:'An abandoned medical complex lies deep within the Brandenburg forest. Its patient wings, surgical facilities, and underground service passages remain largely intact, but the surviving institutional records contain troubling gaps in the facility’s final years.'},
  {id:'case-03', location:'borovsko', number:'03', name:'Borovsko', subtitle:'The unfinished crossing',
    region:'Central Bohemia', record:'Engineering survey · Unresolved continuation', image:'/images/borovskoloading.png',
    description:'A bridge disappears into the reservoir. The surviving plans describe a crossing that was never completed.'},
  {id:'case-04', location:'ani', number:'04', name:'Ani', subtitle:'The unexcavated capital',
    region:'Kars Province, Türkiye', record:'Architectural survey · standing structures', image:'/images/wittenoom-field-atlas.png',
    description:'A medieval Armenian capital on a closed border plateau above the Akhuryan gorge. Its double walls, churches and roofless cathedral still stand; most of the city has never been excavated.'},
    {id:'case-05', location:'sedlec-ossuary', number:'05', name:'Sedlec Ossuary', subtitle:'The bone church',
      region:'Kutná Hora, Czech Republic', record:'Chandelier Assembly Logs', image:'/images/sedlec-ossuary.png',
      description:'A subterranean chapel entirely lined with human skeletal remains, used for scientific investigation.'},
    {id:'case-06', location:'canfranc-station', number:'06', name:'Canfranc Station', subtitle:'The International Line',
      region:'Pyrenees, Spain', record:'1943 Freight Manifest', image:'/images/canfranc-station.png',
      description:'A monumental railway terminal stranded in an alpine valley. A wartime manifest contains a notation whose chronology does not agree with the record.'},
    {id:'case-07', location:'gedi', number:'07', name:'Gedi', subtitle:'The city of wells',
      region:'Kilifi County, Kenya', record:'NMK/Zamani laser-scan survey plan · February 2024', image:'/images/gedi-field-atlas.svg',
      description:'A medieval Swahili city of coral-rag stone inside two rings of walls, reclaimed by coastal forest; more than twenty-eight wells and their conduits still trace its water. Registration placeholder — the environment itself is under construction.'},
    {id:'case-08', location:'vallencourt-estate', number:'08', name:'Vallencourt Estate', subtitle:'The Sealed Inheritance',
      region:'Northern France', record:'Estate Cadastre & Secret Wing Survey', image:'/images/vallencourt-field-atlas.jpg',
      description:'Built across four incompatible centuries and abandoned under late-autumn mist, the Vallencourt château hides blocked children’s quarters, behind-wall servant corridors, and masonry passages tunnelling toward its detached park mausoleum.'},
    {id:'case-09', location:'hashima-island', number:'09', name:'Hashima Island', subtitle:'The concrete island',
      region:'Nagasaki Prefecture, Japan', record:'Island Architecture & Colliery Survey', image:'/images/hashima-field-atlas.png',
      description:'An ocean-bound settlement of concrete apartments, narrow passages and former mine workings. The island remains; the lives once held within it must be approached through the surviving place.'},
    {id:'case-10', location:'goli-otok', number:'10', name:'Goli Otok', subtitle:'Barren Island',
      region:'Kvarner Gulf, Croatia', record:'Island Geography & Camp Architecture Survey', image:'/images/goli-otok-field-atlas.svg',
      description:'An uninhabited karst limestone island in the Kvarner Gulf, site of the 1949–1956 political labour camp and the 1956–1988 penal-industrial prison. Registration placeholder — spatial blockout pending.'},
    {id:'case-11', location:'villa-epecuen', number:'11', name:'Villa Epecuén', subtitle:'The drowned resort',
      region:'Laguna Epecuén, Buenos Aires, Argentina', record:'Lagoon level survey · 1985 breach & 2004 re-exposure', image:'/images/villa-epecuen-field-atlas.svg',
      description:'A lakeside resort built on a hypersaline lagoon, submerged for two decades after the dyke failed on 10 November 1985, then re-exposed as a salt-crusted ruin field. The town, the dyke line, the railway and the present shoreline still describe what happened.'},
    {id:'case-12', location:'kamen-12', number:'12', name:'Kamen-12', subtitle:'The Hollow Mountain',
      region:'Dinaric Alps, Southeastern Europe', record:'Final Aircraft Movement Register & Decommissioning Order', image:'/images/kamen12-field-atlas.jpg',
      description:'An immense Cold War air base lies buried within a limestone mountain. Its underground aircraft galleries, command facilities, and runways were abandoned after a violent decommissioning, yet surviving flight records contain movements that cannot be explained.'},
    {id:'case-13', location:'veyrsk', number:'13', name:'Veyrsk', subtitle:'The Last Winter',
      region:'The High Arctic', record:'Veyrsk Evacuation Register', image:'/images/veyrsk-field-atlas.png',
      description:'A Soviet Arctic mining settlement lies deserted beneath a mountain of coal and ice. Its final evacuation records describe an ending that the surviving buildings do not support.'},
    {id:'case-14', location:'voron-2', number:'14', name:'Voron-2', subtitle:'The Dead Frequency',
      region:'Eastern European Forest Zone', record:'1989 Receiver Log & Archive Recording 1989/14', image:'/images/voron2-field-atlas.png',
      description:'An abandoned military radar installation stands beneath a vast steel receiving array. The complex was shut down decades ago, yet an archived recording appears to originate from its final silent years.'},
    {id:'case-15', location:'st-kilda', number:'15', name:'St Kilda', subtitle:'The Empty Season',
      region:'Eastern Mediterranean', record:'1974 Municipal Archive & Golden Sands Guest Register', image:'/images/kalyra-field-atlas.png',
      description:'An abandoned Mediterranean resort city remains almost perfectly intact beneath the coastal sun. Its hotels, shops, and homes have stood empty for decades, yet municipal records suggest someone continued maintaining parts of the city long after its official closure.'},] as const;

export type FieldCaseId = typeof FIELD_DESTINATIONS[number]['id'];
type FieldDestination = typeof FIELD_DESTINATIONS[number];
type SiteState = 'available' | 'active' | 'completed' | 'backtrack' | 'locked';

const SITE_COORDS: Record<FieldCaseId, { x: number; y: number }> = {
  'case-01': { x: 145, y: 185 },
  'case-02': { x: 408, y: 175 },
  'case-03': { x: 390, y: 262 },
  'case-04': { x: 528, y: 305 },
  'case-05': { x: 460, y: 245 },
  'case-06': { x: 325, y: 280 },
  'case-07': { x: 505, y: 415 },
  'case-08': { x: 350, y: 205 },
  'case-09': { x: 612, y: 275 },
  'case-10': { x: 378, y: 322 },
  'case-11': { x: 205, y: 465 },
  'case-12': { x: 438, y: 318 },
  'case-13': { x: 495, y: 80 },
  'case-14': { x: 470, y: 185 },
  'case-15': { x: 472, y: 368 },
};

const SITE_CODES: Record<FieldCaseId, string> = {
  'case-01': 'SE',
  'case-02': 'FK',
  'case-03': 'BO',
  'case-04': 'AN',
  'case-05': 'SD',
  'case-06': 'CA',
  'case-07': 'GE',
  'case-08': 'VL',
  'case-09': 'HA',
  'case-10': 'GO',
  'case-11': 'VE',
  'case-12': 'KM',
  'case-13': 'VY',
  'case-14': 'VO',
  'case-15': 'SK',
};

const STATE_LABELS: Record<SiteState, string> = {
  available: 'AVAILABLE',
  active: 'IN PROGRESS',
  completed: 'CONCLUDED · ARCHIVED',
  backtrack: 'BACKTRACK AVAILABLE',
  locked: 'GATED',
};

const OBSERVED_STATES = new Set(['OBSERVED', 'VERIFIED', 'RECORDED', 'PROVISIONAL', 'SUPPORTED', 'STRONGLY_SUPPORTED']);
const DESTINATION_IDS = new Set<string>(FIELD_DESTINATIONS.map((item) => item.id));

function isFieldCaseId(id: string): id is FieldCaseId {
  return DESTINATION_IDS.has(id);
}

function curvePath(from: FieldCaseId, to: FieldCaseId, bend = 0.12) {
  const a = SITE_COORDS[from];
  const b = SITE_COORDS[to];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const cx = (a.x + b.x) / 2 - dy * bend;
  const cy = (a.y + b.y) / 2 + dx * bend;
  return `M ${a.x} ${a.y} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${b.x} ${b.y}`;
}

const SEQUENCE_THREADS = FIELD_DESTINATIONS.slice(0, -1).map((item, index) => {
  const next = FIELD_DESTINATIONS[index + 1];
  return {
    id: `sequence-${item.id}-${next.id}`,
    edgeId: undefined as string | undefined,
    from: item.id as FieldCaseId,
    to: next.id as FieldCaseId,
    path: curvePath(item.id as FieldCaseId, next.id as FieldCaseId, 0.09),
    related: false,
  };
});

const RELATED_THREADS = WALL_MAP_EDGES.flatMap((edge) => {
  if (!isFieldCaseId(edge.fromCaseId) || !isFieldCaseId(edge.toCaseId)) return [];
  return [{
    id: edge.id,
    edgeId: edge.id,
    from: edge.fromCaseId,
    to: edge.toCaseId,
    path: curvePath(edge.fromCaseId, edge.toCaseId, -0.16),
    related: true,
  }];
});

const THREADS = [...SEQUENCE_THREADS, ...RELATED_THREADS];

const DEGREE_STEPS = Array.from({ length: 41 }, (_, index) => index * 25);

export default function ArchiveFieldTravel({panelRef, selectedCase, confirmed, departing, onSelect, onTravel, onClose}: {
  panelRef: RefObject<HTMLElement | null>; selectedCase: FieldCaseId; confirmed: boolean; departing: boolean;
  onSelect: (id: FieldCaseId, location: string) => void; onTravel: () => void; onClose: () => void;
}) {
  const selected = FIELD_DESTINATIONS.find(item => item.id === selectedCase) ?? FIELD_DESTINATIONS[0];
  const digitBufferRef = useRef('');
  const digitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelNodeRef = useRef<HTMLElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const pendingDeployRef = useRef<FieldCaseId | null>(null);
  const [hoveredId, setHoveredId] = useState<FieldCaseId | null>(null);

  const caseProgress = useGameStore((state) => state.caseProgress);
  const evidence = useGameStore((state) => state.evidence);
  const events = useGameStore((state) => state.events);
  const narrativeTools = useGameStore((state) => state.narrativeTools);
  const wallMapEdges = useGameStore((state) => state.wallMapEdges);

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

  useEffect(() => {
    const pending = pendingDeployRef.current;
    if (pending && confirmed && selectedCase === pending) {
      pendingDeployRef.current = null;
      onTravel();
    }
  }, [confirmed, onTravel, selectedCase]);

  const dossierSite = hoveredId
    ? FIELD_DESTINATIONS.find((item) => item.id === hoveredId) ?? null
    : confirmed ? selected : null;
  const dossierState = dossierSite ? siteStates[dossierSite.id as FieldCaseId] : 'available';
  const selectedState = siteStates[selected.id as FieldCaseId];
  const activeThreadSite = dossierSite?.id ?? (confirmed ? selected.id : null);

  const pinStateClass: Record<SiteState, string> = {
    available: styles.pinAvailable,
    active: styles.pinActive,
    completed: styles.pinCompleted,
    backtrack: styles.pinBacktrack,
    locked: styles.pinLocked,
  };

  const statusClass: Record<SiteState, string> = {
    available: styles.statusAvailable,
    active: styles.statusActive,
    completed: styles.statusCompleted,
    backtrack: styles.statusBacktrack,
    locked: styles.statusLocked,
  };

  const setPanelNode = (node: HTMLElement | null) => {
    panelNodeRef.current = node;
    panelRef.current = node;
  };

  const selectSite = (item: FieldDestination) => {
    const id = item.id as FieldCaseId;
    if (departing || siteStates[id] === 'locked') return;
    playSelect();
    onSelect(id, item.location);
  };

  const launch = (site: FieldDestination | null = dossierSite) => {
    if (departing || !site || !confirmed) return;
    const id = site.id as FieldCaseId;
    if (siteStates[id] === 'locked') return;
    playSelect();
    if (selectedCase !== id) {
      pendingDeployRef.current = id;
      onSelect(id, site.location);
      return;
    }
    onTravel();
  };

  const focusPin = (id: FieldCaseId) => {
    requestAnimationFrame(() => {
      panelNodeRef.current?.querySelector<HTMLButtonElement>(`[data-case="${id}"]`)?.focus({ preventScroll: true });
    });
  };

  const cycleSite = (direction: 1 | -1, playSound = true) => {
    if (departing) return;
    const count = FIELD_DESTINATIONS.length;
    const start = FIELD_DESTINATIONS.findIndex((item) => item.id === selected.id);
    for (let step = 1; step <= count; step += 1) {
      const candidate = FIELD_DESTINATIONS[(start + direction * step + count) % count];
      if (siteStates[candidate.id as FieldCaseId] !== 'locked') {
        if (playSound) playSelect();
        onSelect(candidate.id as FieldCaseId, candidate.location);
        focusPin(candidate.id as FieldCaseId);
        return;
      }
    }
  };

  const onPinEnter = (item: FieldDestination) => {
    if (departing) return;
    setHoveredId(item.id as FieldCaseId);
    playTick();
  };

  const onPinFocus = (item: FieldDestination) => {
    if (departing) return;
    setHoveredId(item.id as FieldCaseId);
    playTick();
  };

  const key = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Tab') {
      const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      const first = focusable[0], last = focusable.at(-1);
      if (!first) {event.preventDefault();return;}
      if (event.shiftKey && (document.activeElement === first || document.activeElement === event.currentTarget)) {
        event.preventDefault();last?.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === event.currentTarget)) {
        event.preventDefault();first.focus();
      }
    }
    if (departing || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }

    if (/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      if (digitTimeoutRef.current) clearTimeout(digitTimeoutRef.current);
      const newBuffer = digitBufferRef.current + event.key;

      if (newBuffer.length >= 2) {
        digitBufferRef.current = '';
        const match = FIELD_DESTINATIONS.find(item => Number(item.number) === Number(newBuffer));
        if (match) {
          selectSite(match);
          return;
        }
      }

      digitBufferRef.current = newBuffer;
      digitTimeoutRef.current = setTimeout(() => {
        const buffered = digitBufferRef.current;
        digitBufferRef.current = '';
        const match = FIELD_DESTINATIONS.find(item => Number(item.number) === Number(buffered));
        if (match) {
          selectSite(match);
          focusPin(match.id as FieldCaseId);
        }
      }, 450);
      return;
    }

    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
      cycleSite(direction, true);
      return;
    }

    if (event.key === 'Enter') {
      const target = event.target as HTMLElement | null;
      const action = target?.closest<HTMLElement>('[data-action]')?.dataset.action;
      if (action === 'close' || action === 'depart') return;
      event.preventDefault();
      if (action === 'pin') {
        const pinId = target?.closest<HTMLElement>('[data-case]')?.dataset.case;
        const site = FIELD_DESTINATIONS.find((item) => item.id === pinId) ?? null;
        if (site && confirmed && selectedCase === site.id) {
          launch(site);
        } else if (site) {
          selectSite(site);
        }
        return;
      }
      if (confirmed) {
        launch(selected);
      } else {
        selectSite(selected);
      }
    }
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    const reticle = reticleRef.current;
    if (!reticle) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(Math.max(event.clientX - rect.left, 28), Math.max(28, rect.width - 28));
    const y = Math.min(Math.max(event.clientY - rect.top, 28), Math.max(28, rect.height - 28));
    reticle.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    reticle.style.opacity = '1';
  };

  const hideReticle = () => {
    if (reticleRef.current) reticleRef.current.style.opacity = '0';
  };

  const threadVerdict = (edgeId?: string) => {
    if (!edgeId) return null;
    return wallMapEdges[edgeId] ?? WALL_MAP_EDGES.find((edge) => edge.id === edgeId)?.defaultState ?? null;
  };

  const dossierPrimaryLabel = departing
    ? 'Leaving the Archive'
    : dossierState === 'active' || dossierState === 'backtrack' || dossierState === 'completed'
      ? 'Resume Survey'
      : 'Deploy to Site';

  const statusLine = departing
    ? 'Field transit in progress'
    : confirmed
      ? 'Destination entered in the survey register'
      : 'Select a survey site to authorize dispatch';

  return <div className={`archiveInspectionRoot vp-root ${styles.root} ${departing ? styles.departing : ''}`}>
    <style>{vpGlobalStyles}</style>
    <section ref={setPanelNode} role="dialog" aria-modal="true" aria-labelledby="field-atlas-title"
      tabIndex={-1} className={styles.screen} onKeyDown={key}
      onPointerMove={onPointerMove} onPointerLeave={hideReticle} onPointerEnter={onPointerMove}
      onPointerDown={event=>event.stopPropagation()} onMouseDown={event=>event.stopPropagation()}>

      <div className={styles.images} aria-hidden="true">
        {FIELD_DESTINATIONS.map(item=><div key={item.id} className={`${styles.image} ${item.id===selected.id ? styles.activeImage : ''}`}
          style={{backgroundImage:`url("${item.image}")`}} />)}
      </div>
      <div className={styles.atlasSurface} aria-hidden="true" />
      <div className={styles.shade} aria-hidden="true" />

      <svg className={styles.meridians} viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
        <g>
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M -40 0 Q 150 300 -40 600" />
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M 118 0 Q 218 300 118 600" />
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M 260 0 Q 350 300 260 600" />
          <path className={`${styles.meridian} ${styles.meridianAmber}`} vectorEffect="non-scaling-stroke" d="M 402 0 Q 462 300 402 600" />
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M 544 0 Q 590 300 544 600" />
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M 686 0 Q 720 300 686 600" />
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M 828 0 Q 852 300 828 600" />
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M 970 0 Q 990 300 970 600" />
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M 0 108 Q 500 34 1000 108" />
          <path className={`${styles.meridian} ${styles.meridianAmber}`} vectorEffect="non-scaling-stroke" d="M 0 236 Q 500 180 1000 236" />
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M 0 368 Q 500 330 1000 368" />
          <path className={styles.meridian} vectorEffect="non-scaling-stroke" d="M 0 498 Q 500 474 1000 498" />
        </g>
        <g>
          {DEGREE_STEPS.map((x, index) => {
            const major = index % 5 === 0;
            return <g key={`x-${x}`}>
              <line className={major ? styles.tickMajor : styles.tick} vectorEffect="non-scaling-stroke" x1={x} y1="0" x2={x} y2={major ? 13 : 6} />
              <line className={major ? styles.tickMajor : styles.tick} vectorEffect="non-scaling-stroke" x1={x} y1="600" x2={x} y2={major ? 587 : 594} />
            </g>;
          })}
          {DEGREE_STEPS.slice(0, 25).map((y, index) => {
            const major = index % 5 === 0;
            return <g key={`y-${y}`}>
              <line className={major ? styles.tickMajor : styles.tick} vectorEffect="non-scaling-stroke" x1="0" y1={y} x2={major ? 13 : 6} y2={y} />
              <line className={major ? styles.tickMajor : styles.tick} vectorEffect="non-scaling-stroke" x1="1000" y1={y} x2={major ? 987 : 994} y2={y} />
            </g>;
          })}
        </g>
      </svg>

      <div className={styles.coords} aria-hidden="true">
        <span style={{ left: '8%', top: '17%' }}>45°W</span>
        <span style={{ left: '33%', top: '17%' }}>00°</span>
        <span style={{ left: '52%', top: '25%' }}>30°E</span>
        <span style={{ left: '2.4%', top: '28%' }}>60°N</span>
        <span style={{ left: '2.4%', top: '57%' }}>15°N</span>
        <span style={{ left: '2.4%', top: '84%' }}>15°S</span>
      </div>

      <svg className={styles.threads} viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
        {THREADS.map((thread) => {
          const verdict = threadVerdict(thread.edgeId);
          if (verdict === 'rejected') return null;
          const active = activeThreadSite !== null && (thread.from === activeThreadSite || thread.to === activeThreadSite);
          const classNames = [
            styles.thread,
            thread.related ? styles.threadRelated : '',
            verdict === 'verified' ? styles.threadVerified : '',
            active ? styles.threadActive : '',
          ].filter(Boolean).join(' ');
          return <g key={thread.id}>
            <path className={classNames} vectorEffect="non-scaling-stroke" d={thread.path} />
            {active && <path className={styles.threadSignal} vectorEffect="non-scaling-stroke" pathLength={100} d={thread.path} />}
          </g>;
        })}
      </svg>

      <div className={styles.pins}>
        {FIELD_DESTINATIONS.map((item, index) => {
          const id = item.id as FieldCaseId;
          const state = siteStates[id];
          const coords = SITE_COORDS[id];
          const isSelected = selectedCase === id;
          const isHovered = hoveredId === id;
          const isConfirmed = isSelected && confirmed;
          const className = [
            styles.pin,
            pinStateClass[state],
            isSelected ? styles.pinSelected : '',
            isHovered ? styles.pinHovered : '',
            isConfirmed ? styles.pinConfirmed : '',
          ].filter(Boolean).join(' ');
          return <button key={item.id} type="button" data-case={item.id} data-action="pin" data-state={state}
            disabled={departing || state === 'locked'}
            aria-label={`${item.name} — ${STATE_LABELS[state]}`} aria-pressed={isSelected}
            title={state === 'locked' ? 'No survey route is registered for this site.' : `${item.name} · ${STATE_LABELS[state]}`}
            className={className} style={{ left: `${(coords.x / 10).toFixed(2)}%`, top: `${(coords.y / 6).toFixed(2)}%` }}
            onPointerEnter={() => onPinEnter(item)} onPointerLeave={() => setHoveredId((current) => current === id ? null : current)}
            onFocus={() => onPinFocus(item)} onBlur={() => setHoveredId((current) => current === id ? null : current)}
            onClick={() => selectSite(item)}>
            <span className={styles.pinPulse} style={{ animationDelay: `${(index % 7) * 0.34}s` }} aria-hidden="true" />
            <span className={styles.pinRing} aria-hidden="true">
              <span className={styles.pinDot} />
              <span className={styles.pinCheck} />
            </span>
            <span className={styles.pinLabel} aria-hidden="true">{SITE_CODES[id]}</span>
          </button>;
        })}
      </div>

      <div ref={reticleRef} className={styles.reticle} aria-hidden="true">
        <span className={styles.reticleRing} />
        <span className={styles.reticleH} />
        <span className={styles.reticleV} />
        <span className={styles.reticleDot} />
      </div>

      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.kicker}>MERIDIAN TRUST · SURVEY DISPATCH</span>
          <h1 id="field-atlas-title" className={styles.title}>The Archive</h1>
          <p className={styles.subline}>Field atlas <span>/</span> {FIELD_DESTINATIONS.length} survey sites</p>
        </div>
        <button className={styles.close} data-action="close" type="button" disabled={departing} onClick={onClose} aria-label="Close map and return to the Archive">
          <span>Close</span><kbd>ESC</kbd>
        </button>
      </header>

      {dossierSite && <article key={dossierSite.id} className={styles.dossier} aria-live="polite" aria-atomic="true">
        <div className={styles.dossierHead}>
          <span className={styles.dossierKicker}>Field dossier / {dossierSite.number}</span>
          <span className={`${styles.statusPill} ${statusClass[dossierState]}`}>
            <span className={styles.statusDot} aria-hidden="true" />{STATE_LABELS[dossierState]}
          </span>
        </div>
        <p className={styles.region}>{dossierSite.region}</p>
        <h2 className={styles.dossierTitle}>{dossierSite.name}<span>{dossierSite.subtitle}</span></h2>
        <p className={styles.description}>{dossierSite.description}</p>
        <div className={styles.divider} aria-hidden="true" />
        <div className={styles.meta}>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Site reference</span>
            <p className={styles.metaValue}>{SITE_CODES[dossierSite.id as FieldCaseId]} · {dossierSite.number} · {dossierSite.location}</p>
          </div>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Primary record</span>
            <p className={styles.metaValue}>{dossierSite.record}</p>
          </div>
        </div>
        {dossierSite.id === 'case-04' && <div className={styles.administrative}>
          <span>WIT-001 · FIELD DOSSIER</span>
          <p>BORDER PLATEAU · UNEXCAVATED</p>
          <small>Standing structures recorded. Interiors not yet surveyed.</small>
        </div>}
        {dossierState === 'backtrack' && <p className={styles.gateNote}>A held instrument now opens additional evidence at this concluded site.</p>}
        {dossierState === 'locked' && <p className={styles.gateNote}>No survey route is registered for this site.</p>}
        <div className={styles.actions}>
          <button className={styles.deploy} data-action="depart" type="button"
            disabled={!confirmed || departing || dossierState === 'locked'} onClick={() => launch(dossierSite)}>
            <span>{dossierPrimaryLabel}</span><span aria-hidden="true">→</span>
          </button>
          <button className={styles.dossierClose} data-action="close" type="button" disabled={departing} onClick={onClose}>
            <span>Close</span><kbd>ESC</kbd>
          </button>
        </div>
      </article>}

      <footer className={styles.footer}>
        <p className={styles.statusLine}><span className={styles.footerDot} aria-hidden="true" />{statusLine}</p>
        <div className={styles.keyHints} aria-hidden="true">
          <span className={styles.keyHint}><kbd>↑ ↓ ← →</kbd> Cycle sites</span>
          <span className={styles.keyHint}><kbd>ENTER</kbd> Deploy</span>
          <span className={styles.keyHint}><kbd>ESC</kbd> Close</span>
        </div>
      </footer>

      <div className={styles.transit} aria-hidden={!departing}>
        <span className={styles.transitKicker}>Field dispatch / {selected.number}</span>
        <p>{selected.name}</p>
        <span className={styles.transitLine} />
      </div>
      <span className={`vp-vernier-bottom ${styles.vernier}`} aria-hidden="true" />
    </section>
  </div>;
}
