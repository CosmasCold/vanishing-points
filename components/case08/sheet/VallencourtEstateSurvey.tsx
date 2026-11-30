"use client";

import { useExpeditionSurvey } from "../../shared/survey/useExpeditionSurvey";

import React, { useMemo, useState } from "react";
import {
  levelAtFeetY,
  LEVELS,
  SECRET_INTERACTABLES,
  VALLENCOURT_ROOMS,
  VALLENCOURT_STAIRS,
  type FloorLevelId,
  type HistoricalPhase,
  type RoomDefinition,
  type VallencourtSecretId,
} from "../vallencourtLayout";
import { VALLENCOURT_ANCHORS } from "../VallencourtPropsAndAnchors";
import { SurveyCompassRose, SurveyPlayerMarker, SurveyScaleBar } from "../../shared/survey/SurveyWidgets";
import styles from "./VallencourtEstateSurvey.module.css";

export interface VallencourtEstateSurveyProps {
  onClose: () => void;
  playerPose: { x: number; y: number; z: number; feetY: number; yaw: number };
  openSecrets: ReadonlySet<VallencourtSecretId>;
  discoveredRooms: ReadonlySet<string>;
  discoveredAnchors: ReadonlySet<string>;
}

const LEVEL_TABS: { id: FloorLevelId; label: string }[] = [
  { id: "grounds", label: "EXT · Grounds & Outbuildings" },
  { id: "ground", label: "L0 · State Rooms, 6.2 m" },
  { id: "f2", label: "L1 · Family Floor, 4.1 m" },
  { id: "f3", label: "L2 · Guest Floor, 3.4 m" },
  { id: "f4", label: "L3 · Servants' Floor, 2.9 m" },
  { id: "attic", label: "L4 · Attic & Roof" },
  { id: "b1", label: "B1 · Pool, Bowling & Boilers" },
  { id: "b2", label: "B2 · Crypt, Archive & Tunnels" },
];

const PHASE_COLOR: Record<HistoricalPhase, string> = {
  "phase1-foundation": "#8c6d46",
  "phase2-shell": "#5b7c99",
  "phase3-finish": "#587a68",
  "phase4-sealed": "#9c5652",
};

const PHASE_LABEL: Record<HistoricalPhase | "all", string> = {
  all: "All Construction Phases",
  "phase1-foundation": "Phase I · 1889–92 Foundations, Cellars & Crypt",
  "phase2-shell": "Phase II · 1892–94 Limestone Shell & Roof",
  "phase3-finish": "Phase III · 1895 State Finishing Campaign",
  "phase4-sealed": "Phase IV · 1931 Sealed Apartments & Concealed Works",
};

export default function VallencourtEstateSurvey({
  onClose,
  playerPose,
  openSecrets,
  discoveredRooms,
  discoveredAnchors,
}: VallencourtEstateSurveyProps) {
  const initialLevel = levelAtFeetY(playerPose.feetY, playerPose.x, playerPose.z);

  const [level, setLevel] = useState<FloorLevelId>(initialLevel);
  const [phaseFilter, setPhaseFilter] = useState<HistoricalPhase | "all">("all");
  const [query, setQuery] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState<string>("entrance_hall");

  const visibleRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VALLENCOURT_ROOMS.filter((r) => {
      if (r.secret && !discoveredRooms.has(r.id) && !(r.requiresSecret && openSecrets.has(r.requiresSecret))) return false;
      if (r.level !== level) return false;
      if (phaseFilter !== "all" && r.phase !== phaseFilter) return false;
      if (q && !r.name.toLowerCase().includes(q) && !r.frenchName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [level, phaseFilter, query, discoveredRooms, openSecrets]);

  const selectedRoom: RoomDefinition =
    visibleRooms.find((r) => r.id === selectedRoomId) ??
    visibleRooms[0] ??
    VALLENCOURT_ROOMS[0];

  const isRevealed = (r: RoomDefinition) => {
    if (!r.secret) return true;
    if (discoveredRooms.has(r.id)) return true;
    if (r.requiresSecret && openSecrets.has(r.requiresSecret)) return true;
    return false;
  };

  const viewBox =
    level === "grounds"
      ? "-114 -108 236 250"
      : level === "b2"
        ? "-64 -50 150 68"
        : "-64 -32 144 66";

  const levelStairs = useMemo(
    () => VALLENCOURT_STAIRS.filter((s) => s.fromLevel === level || s.toLevel === level),
    [level],
  );

  const poseLevel = levelAtFeetY(playerPose.feetY, playerPose.x, playerPose.z);
  const floorLabelBadge = poseLevel === "grounds" ? "Grounds" : LEVELS[poseLevel].label;

  const expeditionSurvey = useExpeditionSurvey("case-08", playerPose, { contains: (p) => levelAtFeetY(p.y, p.x, p.z) === level, floorLabelAt: (p) => { const l = levelAtFeetY(p.y, p.x, p.z); return l === "grounds" ? "Grounds" : LEVELS[l].label; } }, 1);

  return (
    <div className={styles.backdrop} role="dialog" aria-label="Vallencourt Estate Architectural Survey">
      {expeditionSurvey.controls}
        <header className={styles.header}>
        <div>
          <small>Case 08 · Domaine de Vallencourt · Architectural &amp; Circulation Dossier</small>
          <h2>Vallencourt Estate Survey</h2>
          <p>
            Multi-tier architectural survey plotting historic building phases, concealed service passages, secret rooms, and subterranean masonry tunnels.
          </p>
        </div>
        <button className={styles.closeBtn} onClick={onClose}>
          Close Dossier [M]
        </button>
      </header>

      <div className={styles.body}>
        {/* Left Navigation & Filters */}
        <aside className={styles.leftRail}>
          <div className={styles.statGrid}>
            <div className={styles.statBox}>
              <strong>
                {discoveredRooms.size}/{VALLENCOURT_ROOMS.length}
              </strong>
              <span>Wings Mapped</span>
            </div>
            <div className={styles.statBox}>
              <strong>
                {openSecrets.size}/{SECRET_INTERACTABLES.length}
              </strong>
              <span>Secrets Opened</span>
            </div>
            <div className={styles.statBox}>
              <strong>
                {discoveredAnchors.size}/{VALLENCOURT_ANCHORS.length}
              </strong>
              <span>Records Logged</span>
            </div>
            <div className={styles.statBox}>
              <strong>{playerPose.feetY.toFixed(1)}m</strong>
              <span>Datum Altitude</span>
            </div>
          </div>

          <div className={styles.sectionTitle}>Elevation Sheet</div>
          <div className={styles.tierButtons}>
            {LEVEL_TABS.map((t) => (
              <button key={t.id} aria-pressed={level === t.id} onClick={() => setLevel(t.id)}>
                {t.label}
              </button>
            ))}
          </div>

          <div className={styles.sectionTitle}>Construction Phase</div>
          <select
            className={styles.selectInput}
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value as HistoricalPhase | "all")}
          >
            {(Object.keys(PHASE_LABEL) as (HistoricalPhase | "all")[]).map((k) => (
              <option key={k} value={k}>
                {PHASE_LABEL[k]}
              </option>
            ))}
          </select>

          <div className={styles.sectionTitle}>Filter Chambers</div>
          <input
            className={styles.searchInput}
            placeholder="Search wing or room..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <div className={styles.roomList}>
            {visibleRooms.map((r) => {
              const rev = isRevealed(r);
              if (!rev) return null;
              return (
                <button
                  key={r.id}
                  aria-pressed={selectedRoom.id === r.id}
                  onClick={() => setSelectedRoomId(r.id)}
                >
                  {rev ? r.name : "Unconfirmed Interior Void"}
                  <small>{rev ? r.frenchName : "Concealed Access Required"}</small>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Architectural SVG Plan */}
        <section className={styles.viewport}>
          <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet">
            <rect x="-150" y="-150" width="320" height="340" fill="#171b20" />

            {/* Subtle Grounds Avenue / Château Footprint / Court Underlay */}
            {level === "grounds" && (
              <g opacity={0.9}>
                <rect x="-2" y="6" width="12" height="106" fill="#2c3239" stroke="#535c66" strokeWidth="0.4" />
                <rect x="-48" y="22" width="104" height="38" fill="#282d34" stroke="#535c66" strokeWidth="0.4" />
                <rect x="-57.15" y="-26" width="127.3" height="53" fill="#3b434d" stroke="#768899" strokeWidth="0.5" />
                <rect x="-57.15" y="-18" width="114.3" height="40" fill="#424c57" stroke="#768899" strokeWidth="0.3" />
                <rect x="57.15" y="-6" width="12.85" height="16" fill="#37404a" stroke="#768899" strokeWidth="0.4" />
                <rect x="-92" y="-30" width="22" height="42" fill="#323b42" stroke="#587a68" strokeWidth="0.4" />
                <rect x="70" y="-11" width="22" height="22" fill="#314149" stroke="#587a68" strokeWidth="0.4" />
                <rect x="72" y="-54" width="14" height="18" fill="#323b42" stroke="#587a68" strokeWidth="0.4" />
                <text x="0" y="10" textAnchor="middle" fill="#ced7df" fontSize="2.2" fontFamily="monospace">VALLENCOURT CHÂTEAU</text>
                <circle cx="4" cy="40" r="3.4" fill="#3a454f" stroke="#7d8c99" strokeWidth="0.35" />
                <line x1="-88" y1="62.5" x2="92" y2="62.5" stroke="#6d6456" strokeWidth="1.0" />
              </g>
            )}

            {/* Room Footprint Polygons */}
            {visibleRooms.map((r) => {
              const rev = isRevealed(r);
              const visited = discoveredRooms.has(r.id);
              const active = selectedRoom.id === r.id;
              const x = r.rect[0];
              const y = r.rect[1];
              const w = r.rect[2] - r.rect[0];
              const h = r.rect[3] - r.rect[1];

              return (
                <g key={r.id} onClick={() => setSelectedRoomId(r.id)} style={{ cursor: "pointer" }}>
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    fill={
                      !rev
                        ? "rgba(82, 46, 46, 0.24)"
                        : active
                          ? "rgba(217, 182, 121, 0.34)"
                          : visited
                            ? "rgba(92, 118, 138, 0.32)"
                            : "rgba(44, 52, 62, 0.55)"
                    }
                    stroke={active ? "#f0cf93" : PHASE_COLOR[r.phase]}
                    strokeWidth={active ? 0.65 : 0.35}
                    strokeDasharray={!rev ? "1.1 0.8" : undefined}
                  />
                  <text
                    x={x + w * 0.5}
                    y={y + h * 0.52}
                    textAnchor="middle"
                    fill={rev ? "#e2d6c3" : "#b98984"}
                    fontSize={Math.min(2.2, Math.max(1.05, Math.min(w, h) * 0.19))}
                    fontFamily="monospace"
                  >
                    {rev ? r.name.slice(0, 22) : "Sealed / Concealed"}
                  </text>
                </g>
              );
            })}

            {/* Stairwell Connections */}
            {levelStairs.map((s) => {
              const hiddenLocked = s.gatedBy && !openSecrets.has(s.gatedBy);
              if (hiddenLocked) return null;
              return (
                <rect
                  key={s.id}
                  x={s.rect[0]}
                  y={s.rect[1]}
                  width={s.rect[2] - s.rect[0]}
                  height={s.rect[3] - s.rect[1]}
                  fill="rgba(222, 185, 114, 0.16)"
                  stroke={hiddenLocked ? "#9c5652" : "#d8b46e"}
                  strokeWidth="0.28"
                  strokeDasharray={hiddenLocked ? "0.8 0.6" : undefined}
                />
              );
            })}

            {/* Secret / Interactable Access Nodes */}
            {SECRET_INTERACTABLES.filter((s) => openSecrets.has(s.id)).map((s) => {
              const sLvl = levelAtFeetY(s.position[1], s.position[0], s.position[2]);
              if (sLvl !== level) return null;
              const open = openSecrets.has(s.id);
              return (
                <circle
                  key={s.id}
                  cx={s.position[0]}
                  cy={s.position[2]}
                  r={open ? 0.95 : 0.65}
                  fill={open ? "#67b87d" : "#d46a64"}
                  stroke="#121417"
                  strokeWidth="0.25"
                />
              );
            })}

            {/* Live Player Position + FOV Cone */}
            {expeditionSurvey.positionVisible(playerPose) && <SurveyPlayerMarker pose={{ ...playerPose, currentFloor: floorLabelBadge }} />}
          {expeditionSurvey.layer}
            </svg>

          <div className={styles.compassWrap}>
            <SurveyCompassRose angle={0} label="N · TO WOODS" />
          </div>
          <div className={styles.scaleWrap}>
            <SurveyScaleBar meters={40} />
          </div>
          <div className={styles.legendPill}>
            ■ Phase I Medieval · ■ Phase II Classical · ■ Phase III Service · ■ Phase IV Sealed
          </div>
        </section>

        {/* Right Wing & Chamber Inspector */}
        <aside className={styles.rightRail}>
          <div className={styles.roomCard}>
            <small>{PHASE_LABEL[selectedRoom.phase]}</small>
            <h3>{isRevealed(selectedRoom) ? selectedRoom.name : "Concealed Estate Chamber"}</h3>
            <div className={styles.french}>{isRevealed(selectedRoom) ? selectedRoom.frenchName : "Requires physical discovery"}</div>
            <p>{isRevealed(selectedRoom) ? selectedRoom.note : "Hidden behind period wainscot, bookcases, or masonry partition. Search surrounding galleries and service passages for physical mechanisms."}</p>
          </div>

          <div className={styles.sectionTitle}>Secret &amp; Bypass Registry</div>
          <div className={styles.roomList}>
            {SECRET_INTERACTABLES.filter((s) => openSecrets.has(s.id)).map((s) => {
              const open = openSecrets.has(s.id);
              return (
                <button key={s.id} style={{ cursor: "default" }} aria-pressed={open}>
                  {open ? `✓ ${s.label}` : `? Undiscovered Bypass / Lock`}
                  <small>{open ? s.openedHint : "Examine paneling, hearths, altars, or hatches"}</small>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
