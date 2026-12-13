"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SurveyCompassRose, SurveyScaleBar } from "../SurveyWidgets";
import { playSurveyInstrumentCue } from "../surveyInstrumentAudio";
import {
  IconArrowUpRight,
  IconBattery,
  IconClose,
  IconDossier,
  IconFit,
  IconInfo,
  IconLayers,
  IconMap,
  IconMinus,
  IconNotes,
  IconPlus,
  IconPower,
  IconRecenter,
  IconSignal,
} from "./SurveyTabletIcons";
import type { SurveyTabletShellProps, SurveyTone } from "./surveyTabletTypes";
import { SurveyTabletModel, type SurveyTabletModelHandle } from "./SurveyTabletModel";
import styles from "./SurveyTablet.module.css";

type Mode = "map" | "dossier" | "notes";

const MODES: { id: Mode; label: string; icon: typeof IconMap }[] = [
  { id: "map", label: "Plan", icon: IconMap },
  { id: "dossier", label: "Dossier", icon: IconDossier },
  { id: "notes", label: "Notes", icon: IconNotes },
];

function toneClass(tone?: SurveyTone) {
  if (tone === "ok") return styles.badgeOk;
  if (tone === "danger") return styles.badgeWarn;
  if (tone === "accent") return styles.badgeAccent;
  return "";
}

function levelCode(elevation: number) {
  if (Math.abs(elevation) < 0.05) return "0";
  const storeys = Math.round(Math.abs(elevation) / 3.2);
  return elevation > 0 ? `+${storeys}` : `−${storeys}`;
}

function datumLabel(elevation: number) {
  if (Math.abs(elevation) < 0.05) return "±0.0";
  return `${elevation > 0 ? "+" : "−"}${Math.abs(elevation).toFixed(1)}`;
}

export function SurveyTablet({
  config,
  floors,
  activeFloorId,
  onFloorChange,
  onClose,
  onRecenter,
  onFit,
  onZoomIn,
  onZoomOut,
  zoom,
  pose,
  currentRoomLabel,
  selectedRoom,
  dossierTitle = "Location dossier",
  dossierEmptyText = "Select a location on the plan to inspect its survey record.",
  railExtra,
  dossierExtra,
  layersContent,
  routeContent,
  notesContent,
  headerExtra,
  footerLeft,
  footerRight,
  map,
  mapOverlay,
  compassLabel = "NORTH",
  scaleMeters = 5,
  className,
  closing,
  collapseSelection,
}: SurveyTabletShellProps) {
  const [mode, setMode] = useState<Mode>("map");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cardOpen, setCardOpen] = useState(true);
  const [plateIndex, setPlateIndex] = useState(0);
  const [clock, setClock] = useState("--:--");
  const [modelMounted, setModelMounted] = useState(false);
  const tabletModelRef = useRef<SurveyTabletModelHandle>(null);
  const opened = useRef(false);

  const activeFloor = floors.find((f) => f.id === activeFloorId) ?? floors[0];
  const activeIndex = floors.findIndex((f) => f.id === activeFloor?.id);
  const heading = pose ? Math.round((((-pose.yaw * 180) / Math.PI) % 360 + 360) % 360) : null;

  const roomPlates = selectedRoom?.media ?? [];
  const galleryPlates = [...roomPlates, ...(config.plates ?? [])].filter(
    (plate, index, all) => all.findIndex((item) => item.src === plate.src) === index,
  );
  const coverPlate = config.hero ?? galleryPlates[0];
  const dossierPlates = selectedRoom || roomPlates.length
    ? galleryPlates
    : coverPlate
      ? [coverPlate, ...galleryPlates.filter((plate) => plate.src !== coverPlate.src)]
      : galleryPlates;
  const activePlate = dossierPlates[plateIndex] ?? dossierPlates[0];
  const selectionPlate = selectedRoom?.media?.[0];

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    playSurveyInstrumentCue("handle");
    const power = window.setTimeout(() => playSurveyInstrumentCue("power"), 320);
    return () => window.clearTimeout(power);
  }, []);

  useEffect(() => {
    if (closing) playSurveyInstrumentCue("handle", 0.85);
  }, [closing]);

  useEffect(() => {
    setPlateIndex(0);
  }, [selectedRoom?.id]);

  useEffect(() => {
    setCardOpen(true);
  }, [selectedRoom?.id]);

  useEffect(() => {
    if (collapseSelection) setCardOpen(false);
  }, [collapseSelection]);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setClock(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
    };
    tick();
    const timer = window.setInterval(tick, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const changeMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setDrawerOpen(false);
    playSurveyInstrumentCue("mode");
  };

  const selectFloor = (id: string) => {
    if (id === activeFloorId) return;
    onFloorChange(id);
    playSurveyInstrumentCue("floor");
  };

  const stepFloor = (direction: -1 | 1) => {
    tabletModelRef.current?.press(direction > 0 ? "Button_NavDown" : "Button_NavUp");
    if (activeIndex < 0) return;
    const next = floors[activeIndex + direction];
    if (next) selectFloor(next.id);
  };

  const close = () => {
    tabletModelRef.current?.press("Button_Power");
    if (!onClose) return;
    playSurveyInstrumentCue("button");
    onClose();
  };

  const themeVars: CSSProperties = {
    ...(config.theme?.accent ? { ["--st-accent" as string]: config.theme.accent } : null),
    ...(config.theme?.warm ? { ["--st-warm" as string]: config.theme.warm } : null),
    ...(config.theme?.danger ? { ["--st-danger" as string]: config.theme.danger } : null),
    ...(config.theme?.bg ? { ["--st-bg" as string]: config.theme.bg } : null),
  };

  const floorLegend = activeFloor ? datumLabel(activeFloor.elevation) : "—";
  const recordDetails = selectedRoom?.details ?? [
    { label: "Sheet", value: activeFloor?.label ?? "No drawing" },
    { label: "Datum", value: `${floorLegend} m` },
    { label: "Recorded levels", value: `${floors.length} sheets` },
    { label: "Classification", value: config.classification ?? "Field survey" },
  ];

  const dossierCaption = activePlate?.caption
    ?? (selectedRoom ? `${selectedRoom.title} · survey reference plate` : `${config.caseName} · archival plate`);

  return (
    <section
      className={`${styles.overlay} ${className ?? ""} ${closing ? styles.closing : ""}`}
      style={themeVars}
      aria-label={`${config.caseName} field survey instrument`}
      data-testid="survey-tablet"
      data-mode={mode}
    >
      <div className={styles.veil} aria-hidden="true" />

      <div className={`${styles.device} ${modelMounted ? styles.modelMounted : ""}`}>
        <div className={styles.shadow} aria-hidden="true" />
        <SurveyTabletModel
          ref={tabletModelRef}
          className={styles.modelCanvas}
          onLoad={() => setModelMounted(true)}
          onError={() => setModelMounted(false)}
        />
        <div className={styles.chassis}>
          <div className={styles.housingSheen} aria-hidden="true" />
          <div className={styles.handlingWear} aria-hidden="true" />
          <div className={styles.chamfer} aria-hidden="true" />
          <div className={styles.corners} aria-hidden="true">
            <span data-corner="tl" />
            <span data-corner="tr" />
            <span data-corner="bl" />
            <span data-corner="br" />
          </div>

          <button
            type="button"
            className={styles.powerButton}
            onClick={close}
            aria-label="Close field survey instrument"
            title="Power · close instrument"
          >
            <IconPower size={13} />
          </button>
          <span className={styles.powerLed} aria-hidden="true" title="Power indicator" />

          <div className={styles.rockers} aria-hidden={floors.length < 2}>
            <button
              type="button"
              className={`${styles.rocker} ${styles.rockerUp}`}
              onClick={() => stepFloor(-1)}
              aria-label="Previous survey level"
              disabled={activeIndex <= 0}
            >
              <IconChevronUpGlyph />
            </button>
            <button
              type="button"
              className={`${styles.rocker} ${styles.rockerDown}`}
              onClick={() => stepFloor(1)}
              aria-label="Next survey level"
              disabled={activeIndex < 0 || activeIndex >= floors.length - 1}
            >
              <IconChevronDownGlyph />
            </button>
          </div>

          <button
            type="button"
            className={styles.actionButton}
            onClick={() => {
              tabletModelRef.current?.press("Button_Home");
              onRecenter?.();
            }}
            aria-label="Recentre survey on investigator"
            title="Recentre survey"
            disabled={!onRecenter}
          >
            <IconRecenter size={14} />
          </button>

          <div className={styles.screenWell}>
            <div className={styles.screen}>
              <div className={styles.boot} aria-hidden="true" />
              <div className={styles.bootLine} aria-hidden="true" />

              <div className={styles.os}>
                <header className={styles.osHeader}>
                  <div className={styles.osBrand}>
                    <span className={styles.osMark}>VP</span>
                    <span className={styles.osBrandText}>
                      <span className={styles.osBrandName}>Field Survey Instrument</span>
                      <span className={styles.osBrandMeta}>Mark II · {config.designation ? config.designation.replace(/^Survey Tablet\s*·?\s*/i, "") : "built 1968"}</span>
                    </span>
                  </div>

                  <div className={styles.caseHead}>
                    <p className={styles.caseKicker}>{config.caseNumber} · {config.classification ?? "Field survey"}</p>
                    <h1 className={styles.caseTitle}>{config.caseName}</h1>
                    <p className={styles.casePlace}>{config.location}</p>
                  </div>

                  <div className={styles.osStatus}>
                    <span className={styles.liveChip}><span className={styles.liveDot} />{config.status ?? "Live survey"}</span>
                    <span className={styles.statusMeta}><IconSignal size={11} /> <IconBattery size={13} /> 98%</span>
                    <span className={styles.clock}>{clock}</span>
                    {headerExtra}
                    {onClose && (
                      <button type="button" className={styles.closeBtn} onClick={close} aria-label="Close survey">
                        <IconClose size={13} />
                      </button>
                    )}
                  </div>
                </header>

                <div className={styles.workspace}>
                  <nav className={styles.modeRail} aria-label="Instrument modes">
                    {MODES.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        className={`${styles.modeBtn} ${mode === id ? styles.modeBtnActive : ""}`}
                        onClick={() => changeMode(id)}
                        aria-pressed={mode === id}
                        data-testid={`survey-mode-${id}`}
                      >
                        <Icon size={18} />
                        <span>{label}</span>
                      </button>
                    ))}
                    <span className={styles.railSpacer} />
                    <button
                      type="button"
                      className={`${styles.modeBtn} ${drawerOpen ? styles.modeBtnActive : ""}`}
                      onClick={() => {
                        setDrawerOpen((value) => !value);
                        playSurveyInstrumentCue("button");
                      }}
                      aria-expanded={drawerOpen}
                      aria-controls="survey-layers-drawer"
                    >
                      <IconLayers size={18} />
                      <span>Layers</span>
                    </button>
                    <span className={styles.railLed} aria-hidden="true" />
                  </nav>

                  <div className={styles.surface} key={mode}>
                    {mode === "map" && (
                      <div className={styles.mapSurface}>
                        <div className={styles.mapCanvas}>{map}</div>

                        <div className={styles.plate}>
                          <p className={styles.plateKicker}>
                            Sheet {String(Math.max(1, activeIndex + 1)).padStart(2, "0")} · {activeFloor?.subtitle ?? "Level plan"}
                          </p>
                          <h2 className={styles.plateTitle}>{activeFloor?.label ?? "Survey sheet"}</h2>
                          <p className={styles.plateMeta}>
                            Datum {floorLegend} m<span>·</span>Survey scale 1:200
                          </p>
                        </div>

                        <div className={styles.floorDeck} role="tablist" aria-label="Survey floors">
                          <span className={styles.deckCap} aria-hidden="true">LVL</span>
                          {floors.map((floor) => {
                            const active = floor.id === activeFloorId;
                            return (
                              <button
                                key={floor.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                className={`${styles.floorKey} ${active ? styles.floorKeyActive : ""}`}
                                onClick={() => selectFloor(floor.id)}
                                title={`${floor.label} · ${datumLabel(floor.elevation)} m`}
                                data-testid={`survey-floor-${floor.id}`}
                              >
                                <span className={styles.floorCode}>{levelCode(floor.elevation)}</span>
                                <span className={styles.floorTick} aria-hidden="true" />
                              </button>
                            );
                          })}
                        </div>

                        <div className={styles.readout}>
                          <SurveyCompassRose label={compassLabel} size={44} />
                          <div className={styles.readoutText}>
                            <span className={styles.readoutLine}>
                              <b>{heading === null ? "—" : `${String(heading).padStart(3, "0")}°`}</b> heading
                            </span>
                            <span className={styles.readoutLine}>
                              {pose ? `X ${pose.x.toFixed(1)} · Z ${pose.z.toFixed(1)}` : "Position unavailable"}
                            </span>
                            <span className={styles.readoutLineDim}>
                              {currentRoomLabel ?? "Uncharted sector"}
                            </span>
                          </div>
                        </div>

                        <div className={styles.scaleWrap}>
                          <SurveyScaleBar meters={scaleMeters} />
                        </div>

                        <div className={styles.mapTools} role="toolbar" aria-label="Map tools">
                          {onZoomOut && (
                            <button type="button" onClick={onZoomOut} aria-label="Zoom out" title="Zoom out">
                              <IconMinus size={14} />
                            </button>
                          )}
                          <span className={styles.zoomValue}>{Math.round(zoom * 100)}%</span>
                          {onZoomIn && (
                            <button type="button" onClick={onZoomIn} aria-label="Zoom in" title="Zoom in">
                              <IconPlus size={14} />
                            </button>
                          )}
                          {onFit && (
                            <button type="button" onClick={onFit} aria-label="Fit drawing" title="Fit drawing">
                              <IconFit size={14} />
                            </button>
                          )}
                          {onRecenter && (
                            <button type="button" onClick={onRecenter} aria-label="Recenter on investigator" title="Recenter">
                              <IconRecenter size={14} />
                            </button>
                          )}
                          {selectedRoom && !cardOpen && (
                            <button
                              type="button"
                              onClick={() => setCardOpen(true)}
                              aria-label="Show selected location"
                              title={selectedRoom.title}
                            >
                              <IconInfo size={14} />
                            </button>
                          )}
                        </div>

                        {selectedRoom && cardOpen && (
                          <aside className={styles.selection} data-testid="survey-dossier-selected">
                            {selectionPlate && (
                              <div className={styles.selectionPlate}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={selectionPlate.src} alt={selectionPlate.alt} loading="lazy" decoding="async" />
                                <span className={styles.plateTag}>{selectionPlate.plate ?? "Reference plate"}</span>
                              </div>
                            )}
                            <button
                              type="button"
                              className={styles.selectionClose}
                              onClick={() => setCardOpen(false)}
                              aria-label="Dismiss selected location"
                            >
                              <IconClose size={11} />
                            </button>
                            <div className={styles.selectionBody}>
                              <p className={styles.kicker}>{selectedRoom.subtitle ?? "Selected location"}</p>
                              <div className={styles.selectionTitleRow}>
                                <h2>{selectedRoom.title}</h2>
                                {selectedRoom.status && (
                                  <span className={`${styles.badge} ${toneClass(selectedRoom.statusTone)}`}>{selectedRoom.status}</span>
                                )}
                              </div>
                              {selectedRoom.description && <p className={styles.selectionCopy}>{selectedRoom.description}</p>}
                              <dl className={styles.selectionDetails}>
                                {recordDetails.slice(0, 3).map((detail) => (
                                  <div key={detail.label}>
                                    <dt>{detail.label}</dt>
                                    <dd>{detail.value}</dd>
                                  </div>
                                ))}
                              </dl>
                              {selectedRoom.tags && selectedRoom.tags.length > 0 && (
                                <div className={styles.selectionTags}>
                                  {selectedRoom.tags.map((tag) => <span key={tag}>{tag}</span>)}
                                </div>
                              )}
                              <div className={styles.selectionActions}>
                                <button type="button" className={styles.primaryBtn} onClick={() => changeMode("dossier")}>
                                  Open dossier <IconArrowUpRight size={12} />
                                </button>
                                <button type="button" className={styles.ghostBtn} onClick={() => setCardOpen(false)}>
                                  Dismiss
                                </button>
                              </div>
                            </div>
                          </aside>
                        )}

                        {drawerOpen && (
                          <div className={styles.drawer} id="survey-layers-drawer" role="dialog" aria-label="Drawing layers">
                            <header className={styles.drawerHead}>
                              <h2>Drawing layers</h2>
                              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close layers">
                                <IconClose size={12} />
                              </button>
                            </header>
                            <div className={styles.drawerBody}>
                              {layersContent ?? railExtra}
                              {config.legend && config.legend.length > 0 && (
                                <div className={styles.drawerLegend}>
                                  <h3>Legend</h3>
                                  {config.legend.map((item) => (
                                    <div key={item.label} className={styles.legendRow}>
                                      <LegendSwatch color={item.color} shape={item.shape} dashed={item.dashed} />
                                      <span>{item.label}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {mapOverlay}
                      </div>
                    )}

                    {mode === "dossier" && (
                      <div className={styles.dossierGrid}>
                        <aside className={styles.dossierRecord}>
                          <p className={styles.kicker}>{dossierTitle}</p>
                          <h2 className={styles.dossierTitle}>{selectedRoom?.title ?? config.caseName}</h2>
                          <p className={styles.dossierSub}>
                            {selectedRoom?.subtitle ?? `${activeFloor?.label ?? "Survey sheet"} · ${floorLegend} m datum`}
                          </p>

                          {selectedRoom?.status && (
                            <span className={`${styles.badge} ${styles.badgeLarge} ${toneClass(selectedRoom.statusTone)}`}>
                              {selectedRoom.status}
                            </span>
                          )}

                          <p className={styles.dossierCopy}>
                            {selectedRoom?.description
                              ?? (selectedRoom ? dossierEmptyText : `${config.location}. ${config.classification ?? "Institutional survey file"}. Photographic and drawn records are held on this instrument for the duration of the expedition.`)}
                          </p>

                          <dl className={styles.recordTable}>
                            {recordDetails.map((detail) => (
                              <div key={detail.label}>
                                <dt>{detail.label}</dt>
                                <dd>{detail.value}</dd>
                              </div>
                            ))}
                          </dl>

                          {selectedRoom?.tags && selectedRoom.tags.length > 0 && (
                            <div className={styles.selectionTags}>
                              {selectedRoom.tags.map((tag) => <span key={tag}>{tag}</span>)}
                            </div>
                          )}

                          {(routeContent ?? dossierExtra) && (
                            <div className={styles.recordSection}>
                              <h3>Route &amp; field position</h3>
                              {routeContent ?? dossierExtra}
                            </div>
                          )}

                          <p className={styles.plateCredit}>
                            {activePlate?.credit ?? "Archive survey reference plates · restricted circulation"}
                          </p>
                        </aside>

                        <figure className={styles.dossierStage}>
                          {activePlate ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={activePlate.src} alt={activePlate.alt} decoding="async" />
                              <div className={styles.imageScrim} aria-hidden="true" />
                              <figcaption className={styles.stageCaption}>
                                <span className={styles.plateTag}>{activePlate.plate ?? "Survey plate"}</span>
                                <span>{dossierCaption}</span>
                              </figcaption>
                            </>
                          ) : (
                            <div className={styles.emptyPlate}>
                              <span className={styles.emptyMonogram}>VP</span>
                              <p>No photographic plate is held for this record.</p>
                            </div>
                          )}

                          {dossierPlates.length > 1 && (
                            <div className={styles.filmstrip} aria-label="Survey plates">
                              {dossierPlates.map((plate, index) => (
                                <button
                                  key={plate.src}
                                  type="button"
                                  className={index === plateIndex ? styles.frameActive : styles.frame}
                                  onClick={() => {
                                    setPlateIndex(index);
                                    playSurveyInstrumentCue("button");
                                  }}
                                  aria-label={plate.alt}
                                  aria-pressed={index === plateIndex}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={plate.src} alt="" loading="lazy" decoding="async" />
                                  <span>{plate.plate ?? String(index + 1).padStart(2, "0")}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </figure>
                      </div>
                    )}

                    {mode === "notes" && (
                      <div className={styles.notesGrid}>
                        <section className={styles.notesMain} aria-label="Field notes and expeditions">
                          <p className={styles.kicker}>Field log</p>
                          <h2 className={styles.notesTitle}>Notes &amp; expedition records</h2>
                          <div className={styles.notesBody}>
                            {notesContent ?? dossierExtra ?? (
                              <p className={styles.notesEmpty}>No annotations are held for this investigation yet.</p>
                            )}
                          </div>
                        </section>
                        <aside className={styles.notesAside}>
                          <div className={styles.noteBlock}>
                            <h3>Current position</h3>
                            <p className={styles.noteCurrent}>{currentRoomLabel ?? "Uncharted position"}</p>
                            <p className={styles.noteMeta}>
                              {activeFloor?.label ?? "Unknown level"} · {floorLegend} m
                              {pose ? ` · ${pose.x.toFixed(1)} / ${pose.z.toFixed(1)}` : ""}
                            </p>
                          </div>
                          <div className={styles.noteBlock}>
                            <h3>Survey legend</h3>
                            {config.legend?.length ? (
                              <ul className={styles.noteLegend}>
                                {config.legend.slice(0, 7).map((item) => (
                                  <li key={item.label}>
                                    <span
                                      className={styles.noteLegendMark}
                                      data-shape={item.shape ?? "dot"}
                                      data-dashed={item.dashed ? "true" : undefined}
                                      style={{ color: item.color, borderColor: item.color }}
                                    />
                                    {item.label}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className={styles.noteMeta}>No legend is published for this sheet.</p>
                            )}
                          </div>
                        </aside>
                      </div>
                    )}
                  </div>
                </div>

                <footer className={styles.osFooter}>
                  <div className={styles.footerLeft}>
                    {footerLeft ?? <span>{config.caseNumber} · {config.caseName}</span>}
                  </div>
                  <div className={styles.footerRight}>
                    {footerRight ?? <span>{activeFloor?.label ?? "No drawing"} · {Math.round(zoom * 100)}%</span>}
                    <span className={styles.footerHint}>M · close</span>
                  </div>
                </footer>
              </div>

              <div className={styles.glass} aria-hidden="true" />
              <div className={styles.screenWear} aria-hidden="true" />
              <div className={styles.screenEdge} aria-hidden="true" />
            </div>
          </div>

          <div className={styles.bottomPlate} aria-hidden="true">
            <span className={styles.speaker}><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></span>
            <span className={styles.engraving}>VP Field Survey Instrument · Mk II</span>
            <span className={styles.engravingSerial}>VP-FSI-2 / 0147-C</span>
            <span className={styles.leds}>
              <i data-led="power" /><i data-led="storage" /><i data-led="link" />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function LegendSwatch({ color, shape = "square", dashed }: { color: string; shape?: "square" | "line" | "dot" | "diamond"; dashed?: boolean }) {
  const s = { width: 12, height: 12, flex: "0 0 auto" } as const;
  if (shape === "line") return <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden style={{ flex: "0 0 auto" }}><line x1="0" y1="6" x2="14" y2="6" stroke={color} strokeWidth="2" strokeDasharray={dashed ? "3 2" : undefined} /></svg>;
  if (shape === "dot") return <svg {...s} viewBox="0 0 12 12" aria-hidden><circle cx="6" cy="6" r="3.5" fill={color} /></svg>;
  if (shape === "diamond") return <svg {...s} viewBox="0 0 12 12" aria-hidden><path d="M6 1.5 10.5 6 6 10.5 1.5 6Z" fill={color} /></svg>;
  return <svg {...s} viewBox="0 0 12 12" aria-hidden><rect x="1.5" y="1.5" width="9" height="9" fill={color} opacity="0.85" /></svg>;
}

function IconChevronUpGlyph() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>;
}

function IconChevronDownGlyph() {
  return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>;
}
