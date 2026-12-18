"use client";

import { useCallback, useEffect } from "react";

import dynamic from "next/dynamic";
import BootSequence from "@/components/boot/BootSequence";
import type { BootExit } from "@/components/boot/LoadingScreen";
import SceneTransition from "@/components/shell/SceneTransition";
import InputSystemOverlay from "@/components/shared/InputSystemOverlay";
import FieldCameraOverlay from "@/components/shared/FieldCameraOverlay";
import InvestigatorPauseMenu from "@/components/shared/InvestigatorPauseMenu";
import ExpeditionOverlay from "@/components/shared/ExpeditionOverlay";
import TabletOverlayHost from "@/components/shared/survey/tablet/TabletOverlayHost";
import EquipmentSwitchingHost from "@/components/shared/equipment/EquipmentSwitchingHost";
import {
  beginExpedition,
  installExpeditionRuntime,
  resetForArchiveReturn,
} from "@/lib/expedition/manager";
import { useGameStore } from "@/stores/gameStore";
import { caseRoute } from "@/lib/caseRoutes";

const ArchiveShell = dynamic(() => import("@/components/archive/ArchiveShell"), {
  ssr: false,
});

const StElmoShell = dynamic(() => import("@/components/case01/StElmoShell"), {
  ssr: false,
});

const BorovskoShell = dynamic(() => import("@/components/case03/BorovskoShell"), {
  ssr: false,
});

const FalkenruhShell = dynamic(() => import("@/components/case02/FalkenruhShell"), {
  ssr: false,
});
const WittenoomShell = dynamic(() => import("@/components/case04/WittenoomShell"), { ssr: false });
const SedlecShell = dynamic(() => import("@/components/case05/SedlecShell"), { ssr: false });
const CanfrancShell = dynamic(() => import("@/components/case06/CanfrancShell"), { ssr: false });
const GediShell = dynamic(() => import("@/components/case07/GediShell"), { ssr: false });
const VallencourtShell = dynamic(() => import("@/components/case08/VallencourtShell"), { ssr: false });
const HashimaShell = dynamic(() => import("@/components/case09/HashimaShell"), { ssr: false });
const GoliOtokShell = dynamic(() => import("@/components/case10/GoliOtokShell"), { ssr: false });
const VillaEpecuenShell = dynamic(() => import("@/components/case11/VillaEpecuenShell"), {
  ssr: false,
});
const KamenShell = dynamic(() => import("@/components/case12/KamenShell"), { ssr: false });
const VeyrskShell = dynamic(() => import("@/components/case13/VeyrskShell"), { ssr: false });
const VoronShell = dynamic(() => import("@/components/case14/VoronShell"), { ssr: false });
const StKildaShell = dynamic(() => import("@/components/case15/StKildaShell"), { ssr: false });

export default function GameShell() {
  const phase = useGameStore((state) => state.session.phase);
  const currentCaseId = useGameStore((state) => state.session.currentCaseId);
  const setPhase = useGameStore((state) => state.setPhase);

  const handleBootComplete = useCallback(
    (exit: BootExit) => {
      // Investigation progress is already restored by the persisted store.
      // The active scene is not persisted, so both Enter and Continue enter the Archive.
      void exit;
      setPhase("archive");
    },
    [setPhase],
  );

  useEffect(() => {
    (window as unknown as { __gameStore: typeof useGameStore }).__gameStore = useGameStore;
  }, []);

  // One expedition per departure from the Archive. The lifecycle is owned here,
  // never by a case controller.
  useEffect(() => {
    installExpeditionRuntime();
  }, []);

  useEffect(() => {
    if (phase === "case" && currentCaseId) {
      beginExpedition(currentCaseId);
    } else if (phase === "archive") {
      resetForArchiveReturn();
    }
  }, [phase, currentCaseId]);

  if (phase === "boot") {
    return <BootSequence onComplete={handleBootComplete} />;
  }

  // Authoritative active scene identifier
  const activeSceneKey = phase === "archive" ? "archive" : caseRoute(currentCaseId)?.scene ?? "archive";

  return (
    <>
    <SceneTransition activeSceneKey={activeSceneKey}>
      {(sceneKey, onReady) => {
        if (sceneKey === "archive") {
          return <ArchiveShell onReady={onReady} />;
        }
        if (sceneKey === "case-03-arrival") {
          return <BorovskoShell onReady={onReady} />;
        }
        if (sceneKey === "case-04-arrival") return <WittenoomShell onReady={onReady} />;
        if (sceneKey === "case-05-arrival") return <SedlecShell onReady={onReady} />;
        if (sceneKey === "case-06-arrival") return <CanfrancShell onReady={onReady} />;
        if (sceneKey === "case-07-arrival") return <GediShell onReady={onReady} />;
        if (sceneKey === "case-08-arrival") return <VallencourtShell onReady={onReady} />;
        if (sceneKey === "case-09-arrival") return <HashimaShell onReady={onReady} />;
        if (sceneKey === "case-10-arrival") return <GoliOtokShell onReady={onReady} />;
        if (sceneKey === "case-11-arrival") return <VillaEpecuenShell onReady={onReady} />;
        if (sceneKey === "case-12-arrival") return <KamenShell onReady={onReady} />;
        if (sceneKey === "case-13-arrival") return <VeyrskShell onReady={onReady} />;
        if (sceneKey === "case-14-arrival") return <VoronShell onReady={onReady} />;
        if (sceneKey === "case-15-arrival") return <StKildaShell onReady={onReady} />;
        if (sceneKey === "case-02-arrival") {
          return <FalkenruhShell onReady={onReady} />;
        }
        if (sceneKey === "case-01-arrival") {
          return <StElmoShell onReady={onReady} />;
        }
        return null;
      }}
    </SceneTransition>
    <FieldCameraOverlay />
    <EquipmentSwitchingHost />
    <InputSystemOverlay />
    <InvestigatorPauseMenu />
    <ExpeditionOverlay />
    <TabletOverlayHost />
    </>
  );
}
