"use client";

import { useRef, type KeyboardEvent, type RefObject } from 'react';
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

export default function ArchiveFieldTravel({panelRef, selectedCase, confirmed, departing, onSelect, onTravel, onClose}: {
  panelRef: RefObject<HTMLElement | null>; selectedCase: FieldCaseId; confirmed: boolean; departing: boolean;
  onSelect: (id: FieldCaseId, location: string) => void; onTravel: () => void; onClose: () => void;
}) {
  const selected = FIELD_DESTINATIONS.find(item => item.id === selectedCase) ?? FIELD_DESTINATIONS[0];
  const digitBufferRef = useRef('');
  const digitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    if (/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      if (digitTimeoutRef.current) clearTimeout(digitTimeoutRef.current);
      const newBuffer = digitBufferRef.current + event.key;

      if (newBuffer.length >= 2) {
        digitBufferRef.current = '';
        const match = FIELD_DESTINATIONS.find(item => Number(item.number) === Number(newBuffer));
        if (match) {
          onSelect(match.id, match.location);
          return;
        }
      }

      digitBufferRef.current = newBuffer;
      digitTimeoutRef.current = setTimeout(() => {
        const buffered = digitBufferRef.current;
        digitBufferRef.current = '';
        const match = FIELD_DESTINATIONS.find(item => Number(item.number) === Number(buffered));
        if (match) {
          onSelect(match.id, match.location);
        }
      }, 450);
    }
  };
  return <div className={`archiveInspectionRoot ${styles.root} ${departing ? styles.departing : ''}`}>
    <section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="field-atlas-title"
      tabIndex={-1} className={styles.screen} onKeyDown={key}
      onPointerDown={event=>event.stopPropagation()} onMouseDown={event=>event.stopPropagation()}>
      <div className={styles.images} aria-hidden="true">
        {FIELD_DESTINATIONS.map(item=><div key={item.id} className={`${styles.image} ${item.id===selected.id ? styles.activeImage : ''}`}
          style={{backgroundImage:`url("${item.image}")`}} />)}
      </div>
      <div className={styles.shade} aria-hidden="true" />
      <header className={styles.header}>
        <div><span className={styles.eyebrow}>Institutional Repository</span><p id="field-atlas-title">Field atlas <span>/</span> Active investigations</p></div>
        <button className={styles.close} type="button" disabled={departing} onClick={onClose} aria-label="Return to the Archive">← <span>Return to Archive</span><kbd>Esc</kbd></button>
      </header>
      <div className={styles.content}>
        <nav className={styles.selector} aria-label="Select a field case" onKeyDown={event=>{
          if (departing || event.repeat || !['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(event.key)) return;
          event.preventDefault();const index=FIELD_DESTINATIONS.indexOf(selected);
          const count=FIELD_DESTINATIONS.length;
          const next=FIELD_DESTINATIONS[(index+(['ArrowDown','ArrowRight'].includes(event.key)?1:count-1))%count];
          onSelect(next.id,next.location);
          event.currentTarget.querySelector<HTMLButtonElement>(`[data-case="${next.id}"]`)?.focus();
        }}>
          <p className={styles.eyebrow}>Choose a dossier <span>01—{FIELD_DESTINATIONS.at(-1)?.number}</span></p>
          {FIELD_DESTINATIONS.map(item=><button key={item.id} type="button" data-case={item.id} disabled={departing}
            aria-label={`Select ${item.name}`} aria-pressed={item.id===selected.id}
            className={`${styles.case} ${item.id===selected.id ? styles.selected : ''}`}
            onClick={()=>onSelect(item.id,item.location)}>
            <span className={styles.number}>{item.number}</span><span><strong>{item.name}</strong><small>{item.subtitle}</small></span><span className={styles.caseArrow}>↗</span>
          </button>)}
          <p className={styles.hint}>Each place holds a different account.<br />Choose where to continue yours.</p>
        </nav>
        <article key={selected.id} className={styles.dossier} aria-live="polite" aria-atomic="true">
          <div className={styles.eyebrow}>Field dossier / {selected.number}</div>
          <p className={styles.region}>{selected.region}</p>
          <h1>{selected.name}<span>{selected.subtitle}</span></h1>
          <p className={styles.description}>{selected.description}</p>
          <div className={styles.record}><span>Primary record</span><p>{selected.record}</p></div>
          {selected.id==='case-04' && <div className={styles.administrative}><span>WIT-001 · FIELD DOSSIER</span><p>BORDER PLATEAU · UNEXCAVATED</p><small>Standing structures recorded. Interiors not yet surveyed.</small></div>}
        </article>
      </div>
      <footer className={styles.footer}>
        <p><span className={styles.statusDot} />{departing ? 'Field transit in progress' : confirmed ? 'Destination entered in the field register' : 'Select a dossier to authorize your field visit'}</p>
        <button className={styles.depart} type="button" disabled={!confirmed || departing} onClick={onTravel}>
          <span>{departing ? 'Leaving the Archive' : 'Begin field visit'}</span><span aria-hidden="true">→</span>
        </button>
      </footer>
      <div className={styles.transit} aria-hidden={!departing}><span className={styles.eyebrow}>Field dispatch / {selected.number}</span><p>{selected.name}</p><span className={styles.transitLine} /></div>
    </section>
  </div>;
}
