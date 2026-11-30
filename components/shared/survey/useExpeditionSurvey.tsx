"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useExpeditionStore } from "@/lib/expedition/store";
import type { FieldAnnotation } from "@/lib/expedition/types";
import { ANNOTATION_LABELS, inSurveySlice, makeSurveyAnnotation, surveyPoint, surveyRouteSegments, type SurveyPosition, type SurveySlice } from "@/lib/expedition/surveyMapping";
import { inputManager } from "@/lib/input/InputManager";
import type { PlayerPose } from "./surveyTypes";

/** Mount once per survey; the layer follows the sheet's own SVG viewport. */
export function useExpeditionSurvey(caseId: string, pose: PlayerPose | undefined, slice: SurveySlice = {}, markerSize = 2) {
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
  const [expanded, setExpanded] = useState(false);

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
      <circle r={markerSize * 2} fill="transparent" />
      {incident ? <path d={`M 0 ${-markerSize} L ${markerSize} ${markerSize} L ${-markerSize} ${markerSize} Z`} fill={color} stroke="#151b20" strokeWidth={markerSize * .2} />
        : <rect x={-markerSize * .7} y={-markerSize * .7} width={markerSize * 1.4} height={markerSize * 1.4} fill={color} stroke="#151b20" strokeWidth={markerSize * .2} />}
      {selected === id && <circle r={markerSize * 1.6} fill="none" stroke="white" strokeWidth={markerSize * .25} />}
    </g>
  );

  const layer = <g data-testid="expedition-survey-layer">
    {shownRecords.map((r) => <g key={r.id} aria-label={`Expedition ${r.number} route`}>
      {surveyRouteSegments(r.route, viewSlice).map((segment, i) => <polyline key={i} points={segment.map((p) => surveyPoint(p).join(",")).join(" ")}
        fill="none" stroke={r.id === live?.id ? "#66cbd8" : "#c5a1df"} strokeWidth={markerSize * .45} strokeDasharray={r.id === live?.id ? undefined : `${markerSize * 2} ${markerSize}`} pointerEvents="none" />)}
      {([r.route[0], r.route[r.route.length - 1]]).map((p, i) => p && inSurveySlice(p, viewSlice) && <g key={i} transform={`translate(${surveyPoint(p).join(" ")})`} pointerEvents="none">
        <title>{`Expedition ${r.number} ${i === 0 ? "start" : r.endedAt ? "end" : "latest position"}`}</title>
        <circle r={markerSize * (i ? .75 : 1)} fill={i ? "#ebc777" : "#89d8a7"} stroke="#15202a" strokeWidth={markerSize * .2} />
        <text x={markerSize * 1.5} y={markerSize} fontSize={markerSize * 2.3} fill={i ? "#ebc777" : "#89d8a7"}>{i ? r.endedAt ? "END" : "NOW" : "START"} {r.number}</text>
      </g>)}
    </g>)}
    {showIncidents && incidents.map(({ incident, record }) => marker(incident.id, incident, "#f28b72", `Expedition ${record.number}: ${incident.summary}`, true))}
    {showNotes && notes.filter((a) => inSurveySlice(a, viewSlice)).map((a) => marker(a.id, a, "#efcf78", `${ANNOTATION_LABELS[a.kind]}: ${a.title}`))}
  </g>;

  const controls = mounted && createPortal(<>
    <details open={expanded} data-testid="survey-expedition-controls" style={{ position: "fixed", left: 18, bottom: 18, zIndex: 120, width: "min(340px, calc(100vw - 36px))", maxHeight: "55vh", overflow: "auto", padding: 12, background: "#101b20", color: "#e1e4d5", border: "1px solid #627374", borderRadius: 4, font: "12px/1.6 monospace" }}
      onKeyDownCapture={(e) => { if (e.target instanceof HTMLElement && e.target.matches("input, textarea, select")) e.stopPropagation(); }}>
      <summary style={{ cursor: "pointer" }} onClick={(e) => { e.preventDefault(); setExpanded(!expanded); }}>Expeditions & field annotations</summary>
      <div><label><input type="checkbox" checked={currentRoute} onChange={(e) => setCurrentRoute(e.target.checked)} /> Current route</label></div>
      {caseRecords.map((r) => <div key={r.id}><label><input type="checkbox" checked={history.includes(r.id)} onChange={(e) => setHistory(e.target.checked ? [...history, r.id] : history.filter((id) => id !== r.id))} /> Expedition {r.number} · {r.startedAt.slice(0, 10)}</label></div>)}
      <div><label><input type="checkbox" checked={showIncidents} onChange={(e) => setShowIncidents(e.target.checked)} /> Incident markers</label> <label><input type="checkbox" checked={showNotes} onChange={(e) => setShowNotes(e.target.checked)} /> Notes</label></div>
      <label>Recorded elevation <select aria-label="Recorded elevation" value={chosenFloor} onChange={(e) => setFloor(e.target.value)}><option value="">Sheet floors (routes separated)</option>{elevations.map((y) => <option key={y} value={y}>{y.toFixed(1)} m</option>)}</select></label>
      <p>Green: start · Gold: end/latest · Triangle: incident · Square: note</p>
      {selectedIncident && <div><strong>{selectedIncident.incident.summary}</strong><p>Expedition {selectedIncident.record.number} · {selectedIncident.incident.classification}<br />{positionLabel(selectedIncident.incident)}</p><button type="button" onClick={() => window.dispatchEvent(new CustomEvent("vp:open-expedition-record", { detail: selectedIncident.record }))}>Open expedition report</button></div>}
      {selectedNote && <div><strong>{selectedNote.title}</strong><p>{selectedNote.note}</p><p>{positionLabel(selectedNote)}</p><button type="button" onClick={() => beginEdit(selectedNote)}>Edit note</button> <button type="button" onClick={() => { useExpeditionStore.getState().removeAnnotation(selectedNote.id); setSelected(null); setEditing(null); }}>Delete note</button></div>}
      <button type="button" disabled={!pose} onClick={() => beginEdit()}>Annotate current position</button>
      {!pose && <p>Current field position unavailable; existing records remain accessible.</p>}
      {editing && <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <label>Category <select value={kind} onChange={(e) => setKind(e.target.value as FieldAnnotation["kind"])}>{Object.entries(ANNOTATION_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label style={{ display: "block" }}>Title (optional)<input aria-label="Annotation title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} style={{ width: "100%" }} /></label>
        <label>Text (optional)<textarea aria-label="Annotation text" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} style={{ width: "100%" }} /></label>
        <button type="submit">Save note</button> <button type="button" onClick={() => setEditing(null)}>Cancel</button>
      </form>}
      <details><summary>Field note inventory ({notes.length})</summary>{notes.map((a) => <div key={a.id}><button type="button" onClick={() => selectMarker(a.id)}>{a.title} · {a.y.toFixed(1)} m</button></div>)}</details>
    </details>
  </>, document.body);
  return { layer, controls, positionVisible: (p: PlayerPose) => inSurveySlice({ x: p.x, y: p.feetY, z: p.z }, viewSlice) };
}

function formatPosition(p: SurveyPosition) {
  return `X ${p.x.toFixed(1)} · Y ${p.y.toFixed(1)} m · Z ${p.z.toFixed(1)}${p.floor ? ` · ${p.floor}` : ""}`;
}
