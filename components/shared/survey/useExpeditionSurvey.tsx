"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useExpeditionStore } from "@/lib/expedition/store";
import type { FieldAnnotation } from "@/lib/expedition/types";
import { ANNOTATION_LABELS, inSurveySlice, makeSurveyAnnotation, surveyPoint, surveyRouteSegments, type SurveyPosition, type SurveySlice } from "@/lib/expedition/surveyMapping";
import { inputManager } from "@/lib/input/InputManager";
import type { PlayerPose } from "./surveyTypes";
import styles from "./ExpeditionSurveyControls.module.css";

export interface ExpeditionSurveyOptions {
  controls?: "portal" | "inline";
  /** Opens the register immediately; the field-notes sheet uses this. */
  defaultExpanded?: boolean;
}

/** Mount once per survey; the layer follows the sheet's own SVG viewport. */
export function useExpeditionSurvey(
  caseId: string,
  pose: PlayerPose | undefined,
  slice: SurveySlice = {},
  markerSize = 2,
  options: ExpeditionSurveyOptions = {},
) {
  const controlsMode = options.controls ?? "portal";
  const records = useExpeditionStore((s) => s.records);
  const active = useExpeditionStore((s) => s.active);
  const annotations = useExpeditionStore((s) => s.annotations);
  const [currentRoute, setCurrentRoute] = useState(true);
  const [history, setHistory] = useState<string[]>([]);
  const [showIncidents, setShowIncidents] = useState(true);
  const [showNotes, setShowNotes] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [kind, setKind] = useState<FieldAnnotation["kind"]>("observation");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [floor, setFloor] = useState("");
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState(options.defaultExpanded ?? false);

  useEffect(() => {
    setMounted(true);
    inputManager.clearAllInput();
    inputManager.setContext("SURVEY");
    if (document.pointerLockElement) document.exitPointerLock();
    return () => {
      inputManager.clearAllInput();
      if (inputManager.getContext() === "SURVEY") inputManager.setContext("AWAITING_POINTER_LOCK");
    };
  }, []);

  const caseRecords = records.filter((r) => r.caseId === caseId);
  const live = active?.caseId === caseId ? active : null;
  const allRecords = live ? [...caseRecords, live] : caseRecords;
  const notes = annotations.filter((a) => a.caseId === caseId);
  // Floor choices contain only the investigator's persisted positions, never architecture.
  const elevations = [...new Set([...allRecords.flatMap((r) => [...r.route, ...r.incidents]), ...notes]
    .filter((p) => inSurveySlice(p, slice)).map((p) => Math.round(p.y * 2) / 2))].sort((a, b) => a - b);
  const chosenFloor = floor !== "" && elevations.includes(Number(floor)) ? floor : "";
  const viewSlice = chosenFloor === "" ? slice : { ...slice, elevation: Number(chosenFloor) };
  const shownRecords = allRecords.filter((r) => r.id === live?.id ? currentRoute : history.includes(r.id));
  const incidents = allRecords.flatMap((record) => record.incidents.map((incident) => ({ record, incident })))
    .filter(({ incident }) => inSurveySlice(incident, viewSlice));
  const positionLabel = (p: SurveyPosition) => formatPosition({ ...p, floor: p.floor ?? slice.floorLabelAt?.(p) ?? `Datum ${p.y.toFixed(1)} m` });
  const selectedIncident = incidents.find(({ incident }) => incident.id === selected);
  const selectedNote = notes.find((a) => a.id === selected);
  const beginEdit = (annotation?: FieldAnnotation) => {
    setEditing(annotation?.id ?? "new"); setKind(annotation?.kind ?? "observation");
    setTitle(annotation?.title ?? ""); setNote(annotation?.note ?? "");
  };
  const save = () => {
    const store = useExpeditionStore.getState();
    if (editing === "new") {
      if (!pose) return;
      const position: SurveyPosition = { x: pose.x, y: pose.feetY, z: pose.z, floor: pose.currentFloor };
      const annotation = makeSurveyAnnotation(caseId, position, kind, title, note);
      store.addAnnotation(annotation); setSelected(annotation.id);
    } else if (editing && notes.some((a) => a.id === editing)) {
      store.updateAnnotation(editing, { kind, title: title.trim().slice(0, 100) || ANNOTATION_LABELS[kind], note: note.trim().slice(0, 2000) });
    }
    setEditing(null);
  };
  const selectMarker = (id: string) => { setSelected(id); setEditing(null); setExpanded(true); };
  const marker = (id: string, point: SurveyPosition, color: string, label: string, incident = false) => (
    <g key={id} transform={`translate(${surveyPoint(point).join(" ")})`} role="button" tabIndex={0} aria-label={label}
      onMouseDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); selectMarker(id); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); selectMarker(id); } }} style={{ cursor: "pointer" }}>
      <title>{label}</title>
      <circle r={markerSize * 2.2} fill="transparent" />
      {incident ? <path d={`M 0 ${-markerSize} L ${markerSize} ${markerSize} L ${-markerSize} ${markerSize} Z`} fill={color} stroke="#0d1418" strokeWidth={markerSize * .22} />
        : <rect x={-markerSize * .72} y={-markerSize * .72} width={markerSize * 1.44} height={markerSize * 1.44} fill={color} stroke="#0d1418" strokeWidth={markerSize * .22} />}
      {selected === id && <circle r={markerSize * 1.7} fill="none" stroke="white" strokeWidth={markerSize * .22} opacity="0.9" />}
    </g>
  );

  const layer = <g data-testid="expedition-survey-layer">
    {shownRecords.map((r) => <g key={r.id} aria-label={`Expedition ${r.number} route`}>
      {surveyRouteSegments(r.route, viewSlice).map((segment, i) => <polyline key={i} points={segment.map((p) => surveyPoint(p).join(",")).join(" ")}
        fill="none" stroke={r.id === live?.id ? "#66cbd8" : "#b895d4"} strokeWidth={markerSize * .42} strokeDasharray={r.id === live?.id ? undefined : `${markerSize * 1.8} ${markerSize}`} vectorEffect="non-scaling-stroke" pointerEvents="none" opacity={r.id === live?.id ? 0.95 : 0.75} />)}
      {([r.route[0], r.route[r.route.length - 1]]).map((p, i) => p && inSurveySlice(p, viewSlice) && <g key={i} transform={`translate(${surveyPoint(p).join(" ")})`} pointerEvents="none">
        <title>{`Expedition ${r.number} ${i === 0 ? "start" : r.endedAt ? "end" : "latest position"}`}</title>
        <circle r={markerSize * (i ? .78 : 1.05)} fill={i ? "#ebc777" : "#89d8a7"} stroke="#15202a" strokeWidth={markerSize * .22} />
        <text x={markerSize * 1.6} y={markerSize * .9} fontSize={markerSize * 2.1} fill={i ? "#ebc777" : "#89d8a7"} fontFamily="ui-monospace, monospace" letterSpacing="0.08em">{i ? r.endedAt ? "END" : "NOW" : "START"} {r.number}</text>
      </g>)}
    </g>)}
    {showIncidents && incidents.map(({ incident, record }) => marker(incident.id, incident, "#f28b72", `Expedition ${record.number}: ${incident.summary}`, true))}
    {showNotes && notes.filter((a) => inSurveySlice(a, viewSlice)).map((a) => marker(a.id, a, "#efcf78", `${ANNOTATION_LABELS[a.kind]}: ${a.title}`))}
  </g>;

  const panelClass = `${styles.panel} ${controlsMode === "inline" ? styles.inline : styles.portal}`;
  const controlsBody = (
    <details open={expanded} data-testid="survey-expedition-controls" className={panelClass}
      onKeyDownCapture={(e) => { if (e.target instanceof HTMLElement && e.target.matches("input, textarea, select")) e.stopPropagation(); }}>
      <summary className={styles.summary} onClick={(e) => { e.preventDefault(); setExpanded(!expanded); }}>Expeditions & field annotations</summary>
      <div className={styles.body}>
        <div className={styles.section}>
          <p className={styles.sectionTitle}>Route layers</p>
          <div className={styles.row}><label className={styles.checkLabel}><input type="checkbox" checked={currentRoute} onChange={(e) => setCurrentRoute(e.target.checked)} /> Current route</label></div>
          {caseRecords.map((r) => <div key={r.id} className={styles.row}><label className={styles.checkLabel}><input type="checkbox" checked={history.includes(r.id)} onChange={(e) => setHistory(e.target.checked ? [...history, r.id] : history.filter((id) => id !== r.id))} /> Expedition {r.number} · {r.startedAt.slice(0, 10)}</label></div>)}
          <div className={styles.row}><label className={styles.checkLabel}><input type="checkbox" checked={showIncidents} onChange={(e) => setShowIncidents(e.target.checked)} /> Incident markers</label> <label className={styles.checkLabel}><input type="checkbox" checked={showNotes} onChange={(e) => setShowNotes(e.target.checked)} /> Notes</label></div>
        </div>

        <label className={styles.selectLabel}>Recorded elevation <select className={styles.select} aria-label="Recorded elevation" value={chosenFloor} onChange={(e) => setFloor(e.target.value)}><option value="">Sheet floors (routes separated)</option>{elevations.map((y) => <option key={y} value={y}>{y.toFixed(1)} m</option>)}</select></label>

        <p className={styles.legend}>Green: start · Gold: end/latest · Triangle: incident · Square: note</p>

        {selectedIncident && <div className={styles.card}><strong className={styles.cardTitle}>{selectedIncident.incident.summary}</strong><p className={styles.cardMeta}>Expedition {selectedIncident.record.number} · {selectedIncident.incident.classification}{"\n"}{positionLabel(selectedIncident.incident)}</p><div className={styles.actions}><button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => window.dispatchEvent(new CustomEvent("vp:open-expedition-record", { detail: selectedIncident.record }))}>Open expedition report</button></div></div>}
        {selectedNote && <div className={styles.card}><strong className={styles.cardTitle}>{selectedNote.title}</strong><p className={styles.cardMeta}>{selectedNote.note}</p><p className={styles.cardMeta}>{positionLabel(selectedNote)}</p><div className={styles.actions}><button type="button" className={styles.btn} onClick={() => beginEdit(selectedNote)}>Edit note</button> <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={() => { useExpeditionStore.getState().removeAnnotation(selectedNote.id); setSelected(null); setEditing(null); }}>Delete note</button></div></div>}

        <div className={styles.actions}><button type="button" className={`${styles.btn} ${styles.btnPrimary}`} disabled={!pose} onClick={() => beginEdit()}>Annotate current position</button></div>
        {!pose && <p className={styles.empty}>Current field position unavailable; existing records remain accessible.</p>}

        {editing && <form className={styles.card} onSubmit={(e) => { e.preventDefault(); save(); }}>
          <label className={styles.selectLabel}>Category <select className={styles.select} value={kind} onChange={(e) => setKind(e.target.value as FieldAnnotation["kind"])}>{Object.entries(ANNOTATION_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label className={styles.fieldLabel} style={{ display: "block" }}>Title (optional)<input className={styles.input} aria-label="Annotation title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} style={{ width: "100%" }} /></label>
          <label className={styles.fieldLabel}>Text (optional)<textarea className={styles.textarea} aria-label="Annotation text" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} style={{ width: "100%" }} /></label>
          <div className={styles.actions}><button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>Save note</button> <button type="button" className={styles.btn} onClick={() => setEditing(null)}>Cancel</button></div>
        </form>}

        <details className={styles.inventory}><summary>Field note inventory ({notes.length})</summary><div className={styles.inventoryList}>{notes.map((a) => <div key={a.id}><button type="button" className={styles.inventoryItem} onClick={() => selectMarker(a.id)}>{a.title} · {a.y.toFixed(1)} m</button></div>)}</div></details>
      </div>
    </details>
  );

  const controls = controlsMode === "inline"
    ? controlsBody
    : (mounted && createPortal(controlsBody, document.body));

  return { layer, controls, positionVisible: (p: PlayerPose) => inSurveySlice({ x: p.x, y: p.feetY, z: p.z }, viewSlice) };
}

function formatPosition(p: SurveyPosition) {
  return `X ${p.x.toFixed(1)} · Y ${p.y.toFixed(1)} m · Z ${p.z.toFixed(1)}${p.floor ? ` · ${p.floor}` : ""}`;
}
