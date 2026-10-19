"use client";

import { useEffect, useRef, useState } from "react";
import { useGameStore } from "@/stores/gameStore";
import type { InvestigationEvent } from "@/types/investigation";

export default function Case01ArchiveInitiation() {
  const [stage, setStage] = useState<"idle" | "folder" | "log" | "map" | "travel">("idle");
  const [observed, setObserved] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(false);
  const modalRef = useRef<HTMLElement>(null);

  const openCase = useGameStore((s) => s.openCase);
  const setEvidenceState = useGameStore((s) => s.setEvidenceState);
  const selectLocation = useGameStore((s) => s.selectLocation);
  const initiateTravel = useGameStore((s) => s.initiateTravel);
  const evidence = useGameStore((s) => s.evidence);
  const caseProgress = useGameStore((s) => s.caseProgress);

  const isRecordObserved = observed || evidence["E-01"]?.epistemicState === "OBSERVED";
  const isLocationSelected = selectedLocation || (caseProgress["case-01"]?.locationSelected ?? false);

  useEffect(() => {
    const onEvent = (event: Event) => {
      const detail = (event as CustomEvent<InvestigationEvent>).detail;
      if (!detail || detail.type !== "PHYSICAL_INTERACTION") return;

      if (detail.targetId === "case-01-folder") {
        openCase("case-01");
        setStage("folder");
      }

      if (detail.targetId === "archive-map" && isRecordObserved) {
        setStage("map");
      }
    };

    window.addEventListener("vp:investigation-event", onEvent);
    return () => window.removeEventListener("vp:investigation-event", onEvent);
  }, [openCase, isRecordObserved]);

  const modalOpen = stage !== "idle";

  const closeModal = () => {
    setStage("idle");
  };

  useEffect(() => {
    if (!modalOpen) return;

    document.exitPointerLock?.();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const stopWorldInput = (event: Event) => {
      const target = event.target as Node | null;
      if (target && modalRef.current?.contains(target)) return;

      if (event.type === "keydown") {
        const keyboardEvent = event as KeyboardEvent;
        if (keyboardEvent.key === "Escape" || keyboardEvent.key === "Tab") return;
      }

      event.preventDefault();
      event.stopPropagation();
    };

    document.addEventListener("keydown", stopWorldInput, true);
    document.addEventListener("mousedown", stopWorldInput, true);
    document.addEventListener("mouseup", stopWorldInput, true);
    document.addEventListener("mousemove", stopWorldInput, true);
    document.addEventListener("pointerdown", stopWorldInput, true);
    document.addEventListener("pointermove", stopWorldInput, true);
    document.addEventListener("wheel", stopWorldInput, { capture: true, passive: false });

    requestAnimationFrame(() => modalRef.current?.focus());

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", stopWorldInput, true);
      document.removeEventListener("mousedown", stopWorldInput, true);
      document.removeEventListener("mouseup", stopWorldInput, true);
      document.removeEventListener("mousemove", stopWorldInput, true);
      document.removeEventListener("pointerdown", stopWorldInput, true);
      document.removeEventListener("pointermove", stopWorldInput, true);
      document.removeEventListener("wheel", stopWorldInput, true);
    };
  }, [modalOpen]);

  useEffect(() => {
    if (!modalOpen) return;

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
      }
    };

    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [modalOpen]);

  if (!modalOpen) return null;

  const observeRecord = () => {
    setObserved(true);
    setEvidenceState("E-01", "OBSERVED");
    setStage("log");
  };

  const chooseStElmo = () => {
    setSelectedLocation(true);
    selectLocation("case-01", "st-elmo-lighthouse");
  };

  const travel = () => {
    initiateTravel("case-01", "st-elmo-lighthouse");
    setStage("travel");
  };

  return (
    <div className="archiveInspectionRoot" aria-hidden={false}>
      <div className="archiveInspectionBackdrop" />
      <section
        ref={modalRef}
        className="archiveInspectionModal"
        onPointerDown={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="case01-title"
        tabIndex={-1}
      >
        <button
          className="archiveInspectionClose"
          type="button"
          aria-label="Close document"
          onClick={(event) => {
            event.stopPropagation();
            closeModal();
          }}
        >
          <span aria-hidden="true">×</span>
        </button>

        <header className="archiveInspectionHeader">
          <div>
            <div className="archiveEyebrow">THE ARCHIVE · CARREL 7-B</div>
            <div className="archiveRule" />
          </div>
          <div className="archiveRecordMark">RECORD / 01</div>
        </header>

        {stage === "folder" && (
          <div className="archiveDocumentLayout">
            <article className="archivePaper dossierPaper">
              <div className="paperKicker">FIELD CASE</div>
              <h1 id="case01-title">ST. ELMO LIGHTHOUSE</h1>
              <div className="paperDate">14 MARCH 1942</div>
              <div className="paperRule" />
              <p>
                A field record concerning the St. Elmo Lighthouse and its keeper,
                Edward Vance, has been placed in the active case file.
              </p>
              <p>
                Vance maintained the lighthouse for forty years. The surviving
                keeper&apos;s record contains an account concerning the condition of
                the lighthouse lamp on the morning of 14 March 1942.
              </p>
              <p>
                The account is retained as a primary historical source. Its claim
                has not yet been independently verified by physical examination.
              </p>
              <div className="paperStamp">FIELD REVIEW</div>
            </article>

            <aside className="archiveRecordPanel">
              <div className="panelLabel">CASE INTAKE</div>
              <dl>
                <div><dt>CASE</dt><dd>01</dd></div>
                <div><dt>SUBJECT</dt><dd>St. Elmo Lighthouse</dd></div>
                <div><dt>KEEPER</dt><dd>Edward Vance</dd></div>
                <div><dt>PRIMARY RECORD</dt><dd>Keeper&apos;s Log</dd></div>
                <div><dt>RECORD DATE</dt><dd>14 March 1942</dd></div>
                <div><dt>SOURCE STATUS</dt><dd className="statusPending">REQUIRES VERIFICATION</dd></div>
              </dl>
              <p className="panelNote">
                The Archive records the existence of a claim. It does not yet
                establish the truth of that claim.
              </p>
              <button className="archiveAction" type="button" onClick={(event) => {
                    event.stopPropagation();
                    setStage("log");
                  }}>
                <span>OPEN PRIMARY RECORD</span><span>→</span>
              </button>
            </aside>
          </div>
        )}

        {stage === "log" && !isRecordObserved && (
          <div className="archiveDocumentLayout logLayout">
            <article className="archivePaper keeperLog">
              <div className="paperKicker">PRIMARY HISTORICAL ACCOUNT</div>
              <h1 id="case01-title">KEEPER&apos;S LOG</h1>
              <div className="paperMetaLine">
                <span>ST. ELMO LIGHTHOUSE</span>
                <span>14 MARCH 1942</span>
              </div>
              <div className="paperRule" />
              <p className="logLead">Edward Vance, Keeper</p>
              <p>
                Vance had served as keeper of St. Elmo Lighthouse for forty years.
                In the entry dated 14 March 1942, he records an unusual observation
                concerning the lighthouse lamp.
              </p>
              <p>
                He reports waking to find the lamp already lit. The observation is
                recorded in the keeper&apos;s own account and forms the principal claim
                preserved in this file.
              </p>
              <p>
                No determination is made here as to cause. At this stage, the record
                establishes only that Vance made the observation and that the account
                has survived as part of the historical record.
              </p>
              <div className="signatureBlock">
                <span>EDWARD VANCE</span>
                <small>KEEPER · ST. ELMO LIGHTHOUSE</small>
              </div>
            </article>

            <aside className="archiveRecordPanel sourcePanel">
              <div className="panelLabel">PROVENANCE</div>
              <dl>
                <div><dt>SOURCE TYPE</dt><dd>Primary historical account</dd></div>
                <div><dt>AUTHOR</dt><dd>Edward Vance</dd></div>
                <div><dt>DATE</dt><dd>14 March 1942</dd></div>
                <div><dt>CLAIM STATUS</dt><dd>RECORDED</dd></div>
                <div><dt>AUTHENTICITY</dt><dd className="statusPending">NOT YET VERIFIED</dd></div>
              </dl>
              <p className="panelNote">
                Authenticity and truth are separate questions. Verification concerns
                the source, not the explanation of what it describes.
              </p>
              <button className="archiveAction" type="button" onClick={observeRecord}>
                <span>RECORD EXAMINED</span><span>→</span>
              </button>
            </aside>
          </div>
        )}

        {stage === "log" && isRecordObserved && (
          <div className="archiveSingleStage">
            <div className="verificationSheet">
              <div className="paperKicker">PRIMARY RECORD EXAMINED</div>
              <h1 id="case01-title">RECORD OBSERVED</h1>
              <p>
                The keeper&apos;s account has been examined and the claim noted.
                Physical verification of the lighthouse has not yet been conducted.
              </p>
              <p className="mutedCopy">
                Primary record examined. Consult the archival wall map to plot the field review.
              </p>
              <div className="verificationMeta">
                <span>KEEPER&apos;S LOG</span>
                <span>14 MARCH 1942</span>
                <span>OBSERVED</span>
              </div>
              <button className="archiveAction centeredAction" type="button" onClick={closeModal}>
                <span>CLOSE RECORD</span><span>→</span>
              </button>
            </div>
          </div>
        )}

        {stage === "map" && !isLocationSelected && (
          <div className="archiveSingleStage">
            <div className="verificationSheet mapSheet">
              <div className="paperKicker">FIELD LOCATIONS</div>
              <h1 id="case01-title">ST. ELMO LIGHTHOUSE</h1>
              <p>
                The examined primary record identifies St. Elmo Lighthouse as the
                field location requiring physical review.
              </p>
              <div className="routeCard">
                <span className="routeDot" />
                <div><strong>FIELD REVIEW PENDING</strong><small>Primary record: Keeper&apos;s Log · 14 March 1942</small></div>
              </div>
              <button className="archiveAction centeredAction" type="button" onClick={chooseStElmo}>
                <span>SELECT ST. ELMO</span><span>→</span>
              </button>
            </div>
          </div>
        )}

        {stage === "map" && isLocationSelected && (
          <div className="archiveSingleStage">
            <div className="verificationSheet mapSheet">
              <div className="paperKicker">FIELD DESTINATION</div>
              <h1 id="case01-title">ST. ELMO LIGHTHOUSE</h1>
              <p>
                Destination recorded. The field visit is intended to test the
                account against the physical condition of the lighthouse.
              </p>
              <div className="routeCard selectedRoute">
                <span className="routeDot" />
                <div><strong>FIELD REVIEW SELECTED</strong><small>No interpretation has been entered.</small></div>
              </div>
              <button className="archiveAction centeredAction" type="button" onClick={travel}>
                <span>BEGIN FIELD VISIT</span><span>→</span>
              </button>
            </div>
          </div>
        )}

        {stage === "travel" && (
          <div className="archiveSingleStage">
            <div className="verificationSheet travelSheet">
              <div className="paperKicker">FIELD TRANSIT</div>
              <h1 id="case01-title">ST. ELMO LIGHTHOUSE</h1>
              <div className="travelLine" />
              <p>Field destination recorded.</p>
              <p className="mutedCopy">The Archive is handing the investigation to the field environment.</p>
            </div>
          </div>
        )}
      </section>

      <style jsx>{`
        .archiveInspectionRoot {
          position: fixed;
          inset: 0;
          z-index: 200;
          display: grid;
          place-items: center;
          padding: 42px;
          color: #e9dfc9;
          isolation: isolate;
        }

        .archiveInspectionBackdrop {
          position: absolute;
          inset: 0;
          background: rgba(7, 6, 5, 0.54);
          backdrop-filter: blur(11px) saturate(0.78);
          -webkit-backdrop-filter: blur(11px) saturate(0.78);
        }

        .archiveInspectionModal {
          position: relative;
          width: min(1060px, calc(100vw - 84px));
          max-height: min(790px, calc(100vh - 84px));
          overflow: auto;
          outline: none;
          background:
            linear-gradient(rgba(31, 27, 21, 0.985), rgba(17, 15, 12, 0.99));
          border: 1px solid rgba(201, 178, 130, 0.28);
          box-shadow:
            0 32px 100px rgba(0, 0, 0, 0.72),
            inset 0 1px rgba(255, 245, 215, 0.05);
          scrollbar-width: thin;
        }

        .archiveInspectionModal::before {
          content: "";
          position: absolute;
          inset: 8px;
          border: 1px solid rgba(201, 178, 130, 0.08);
          pointer-events: none;
        }

        .archiveInspectionClose {
          position: absolute;
          top: 17px;
          right: 18px;
          z-index: 3;
          width: 34px;
          height: 34px;
          border: 1px solid rgba(211, 192, 151, 0.24);
          background: rgba(7, 6, 5, 0.48);
          color: rgba(235, 224, 201, 0.86);
          font: 300 25px/1 Georgia, serif;
          cursor: pointer;
        }

        .archiveInspectionClose:hover {
          background: rgba(211, 192, 151, 0.1);
          border-color: rgba(211, 192, 151, 0.46);
          color: #f3ead8;
        }

        .archiveInspectionHeader {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          padding: 25px 68px 17px 30px;
          border-bottom: 1px solid rgba(201, 178, 130, 0.14);
        }

        .archiveEyebrow,
        .recordMark,
        .paperKicker,
        .panelLabel {
          font: 600 9px/1.4 Arial, sans-serif;
          letter-spacing: 0.22em;
          text-transform: uppercase;
        }

        .archiveEyebrow { color: rgba(220, 201, 164, 0.66); }
        .archiveRecordMark { color: rgba(220, 201, 164, 0.34); font: 9px/1.4 Arial, sans-serif; letter-spacing: .18em; }
        .archiveRule { width: 100%; height: 1px; margin-top: 11px; background: linear-gradient(90deg, rgba(201,178,130,.35), transparent); }

        .archiveDocumentLayout {
          display: grid;
          grid-template-columns: minmax(0, 1.65fr) minmax(250px, .75fr);
          gap: 26px;
          padding: 30px;
        }

        .archivePaper {
          position: relative;
          min-height: 480px;
          padding: 48px 54px 52px;
          color: #272017;
          text-shadow: 0 0.3px 0.6px rgba(78, 48, 22, 0.16);
          background:
            radial-gradient(circle at 17% 13%, rgba(130, 102, 59, .09), transparent 25%),
            radial-gradient(circle at 82% 74%, rgba(120, 92, 52, .06), transparent 28%),
            linear-gradient(135deg, rgba(234, 224, 203, 0.95), rgba(214, 200, 172, 0.98)),
            #d4c6a9;
          box-shadow: 0 20px 48px rgba(0,0,0,.38), inset 0 0 0 1px rgba(80,60,33,.14);
          transform: rotate(-0.18deg);
        }

        .archivePaper::after {
          content: "";
          position: absolute;
          inset: 13px;
          border: 1px solid rgba(77, 57, 31, .15);
          pointer-events: none;
        }

        .paperKicker { color: rgba(67, 53, 34, .56); }
        .archivePaper h1, .verificationSheet h1 { margin: 12px 0 5px; font: 500 clamp(27px, 3.1vw, 42px)/1.05 Georgia, serif; letter-spacing: .015em; color: #1e1912; }
        .paperDate { font: 600 10px/1.5 Arial, sans-serif; letter-spacing: .19em; color: rgba(67,53,34,.62); }
        .paperRule { height: 1px; margin: 23px 0 27px; background: rgba(67,53,34,.22); }
        .archivePaper p { max-width: 690px; margin: 0 0 18px; font: 16px/1.75 Georgia, serif; }
        .paperStamp {
          position: absolute;
          right: 38px;
          bottom: 35px;
          padding: 6px 12px;
          border: 1.5px dashed rgba(138, 42, 32, 0.52);
          color: rgba(138, 42, 32, 0.58);
          font: 700 9px/1 Arial, sans-serif;
          letter-spacing: 0.18em;
          transform: rotate(-5.5deg);
          box-shadow: inset 0 0 0 1px rgba(138, 42, 32, 0.14);
          text-shadow: 0.4px 0.2px 0 rgba(138, 42, 32, 0.28);
          user-select: none;
        }

        .archiveRecordPanel {
          align-self: stretch;
          padding: 26px 24px;
          border: 1px solid rgba(201,178,130,.14);
          background: rgba(7,6,5,.27);
        }

        .panelLabel { color: rgba(220,201,164,.5); padding-bottom: 16px; border-bottom: 1px solid rgba(201,178,130,.12); }
        .archiveRecordPanel dl { margin: 0; }
        .archiveRecordPanel dl > div { padding: 14px 0; border-bottom: 1px solid rgba(201,178,130,.08); }
        .archiveRecordPanel dt { margin-bottom: 5px; color: rgba(220,201,164,.38); font: 700 8px Arial, sans-serif; letter-spacing: .15em; }
        .archiveRecordPanel dd { margin: 0; color: rgba(235,225,205,.84); font: 13px/1.45 Georgia, serif; }
        .statusPending { color: #b8a16f !important; font: 700 9px/1.45 Arial, sans-serif !important; letter-spacing: .1em; }
        .panelNote { margin: 22px 0 0; color: rgba(235,225,205,.48); font: 12px/1.65 Georgia, serif; }

        .archiveAction {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 25px;
          padding: 13px 14px;
          border: 1px solid rgba(201,178,130,.27);
          background: rgba(201,178,130,.065);
          color: rgba(239,229,207,.88);
          font: 700 9px/1.3 Arial, sans-serif;
          letter-spacing: .15em;
          cursor: pointer;
        }

        .archiveAction:hover { background: rgba(201,178,130,.12); border-color: rgba(201,178,130,.46); }

        .logLead { font-style: italic !important; color: rgba(48,42,32,.7); }
        .paperMetaLine { display: flex; justify-content: space-between; gap: 20px; color: rgba(67,53,34,.55); font: 700 9px Arial, sans-serif; letter-spacing: .12em; }
        .signatureBlock { margin-top: 35px; display: grid; gap: 5px; font: 600 13px Georgia, serif; }
        .signatureBlock small { font: 8px Arial, sans-serif; letter-spacing: .12em; color: rgba(48,42,32,.55); }

        .archiveSingleStage { padding: 58px 30px 62px; display: grid; place-items: center; }
        .verificationSheet { width: min(670px, 100%); text-align: center; padding: 50px 58px; border: 1px solid rgba(201,178,130,.15); background: rgba(8,7,5,.24); }
        .verificationSheet .paperKicker { color: rgba(220,201,164,.52); }
        .verificationSheet h1 { color: #e9dfc9; }
        .verificationSheet p { max-width: 560px; margin: 18px auto 0; color: rgba(235,225,205,.75); font: 16px/1.75 Georgia, serif; }
        .mutedCopy { color: rgba(235,225,205,.43) !important; font-size: 13px !important; }
        .verifiedMark { margin: 0 auto 20px; width: 44px; height: 44px; display: grid; place-items: center; border: 1px solid rgba(188,167,116,.52); border-radius: 50%; color: #d6c28e; font: 20px Georgia, serif; }
        .verificationMeta { display: flex; justify-content: center; gap: 18px; margin-top: 28px; color: rgba(220,201,164,.52); font: 700 8px Arial, sans-serif; letter-spacing: .13em; }
        .centeredAction { width: min(430px, 100%); margin-left: auto; margin-right: auto; }
        .routeCard { display: flex; gap: 14px; align-items: center; margin: 30px auto 0; max-width: 520px; padding: 16px; text-align: left; border: 1px solid rgba(201,178,130,.15); background: rgba(201,178,130,.045); }
        .routeDot { width: 8px; height: 8px; flex: 0 0 auto; border: 1px solid #c9b17d; border-radius: 50%; box-shadow: 0 0 0 4px rgba(201,178,130,.06); }
        .routeCard div { display: grid; gap: 5px; }
        .routeCard strong { font: 700 9px Arial, sans-serif; letter-spacing: .14em; color: rgba(235,225,205,.78); }
        .routeCard small { font: 12px Georgia, serif; color: rgba(235,225,205,.42); }
        .selectedRoute { border-color: rgba(201,178,130,.28); }
        .travelLine { width: 70%; height: 1px; margin: 30px auto; background: linear-gradient(90deg, transparent, rgba(201,178,130,.55), transparent); }

        @media (max-width: 760px) {
          .archiveInspectionRoot { padding: 15px; }
          .archiveInspectionModal { width: calc(100vw - 30px); max-height: calc(100vh - 30px); }
          .archiveDocumentLayout { grid-template-columns: 1fr; padding: 18px; }
          .archivePaper { padding: 36px 28px; min-height: 420px; }
          .archiveInspectionHeader { padding-left: 20px; }
          .archiveSingleStage { padding: 32px 18px 38px; }
          .verificationSheet { padding: 38px 25px; }
          .paperMetaLine { display: grid; }
          .verificationMeta { flex-direction: column; }
        }
      `}</style>
    </div>
  );
}
