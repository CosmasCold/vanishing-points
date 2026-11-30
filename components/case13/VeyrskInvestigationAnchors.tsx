"use client";

import React, { useState } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { VeyrskMaterials } from "./veyrskMaterials";

export interface VeyrskAnchor {
  id: string;
  label: string;
  subtitle: string;
  description: string;
  position: [number, number, number];
  type?: "portal" | "evidence" | "inspectable";
  cyrillicTitle?: string;
  documentExcerpt?: string;
}

export const VEYRSK_ANCHORS: VeyrskAnchor[] = [
  {
    id: "anchor-arrival-lamp",
    label: "Victorian Return Lamp",
    subtitle: "Coastal Pier Approach",
    description: "The recurring Victorian street lamp standing on the Arctic pier approach. Its warm filament flickers against the freezing mist. Return to the Institutional Repository.",
    position: [-12.0, 1.2, 122.0],
    type: "portal",
  },
  {
    id: "anchor-shipping-register",
    label: "Arrival Shipping Register",
    subtitle: "Morskoy Sklad · Harbor Pier",
    cyrillicTitle: "ЖУРНАЛ УЧЕТА ГРУЗОВ И ПАССАЖИРОВ — МОРСКОЙ ПОРТ ВЕЙРСК (1998)",
    description: "Veyrsk Coastal Freight Log. The manifest records the departure of the transport vessel 'Mikhail Somov' with 412 residents. A final cargo annotation dated three days after the official evacuation records an unlisted delivery of 28 reinforced archival crates.",
    documentExcerpt: "28.10.1998 — Т/Х 'Михаил Сомов'. Эвакуация гражданского населения завершена. 412 чел. Дополнительно принято к перевозке: спецгруз 'Объект-14' (28 опломбированных ящиков). Назначение засекречено.",
    position: [-22.0, 1.45, 133.0],
    type: "evidence",
  },
  {
    id: "anchor-closure-notice",
    label: "Administrative Closure Notice",
    subtitle: "Gorispolkom · Town Council Chamber",
    cyrillicTitle: "РЕШЕНИЕ № 44 ИСПОЛКОМА ПОСЕЛКОВОГО СОВЕТА НАРОДНЫХ ДЕПУТАТОВ",
    description: "Settlement Administration Council Chamber. Official directive ordering the immediate mothballing of Veyrsk due to uneconomic coal extraction. A handwritten marginal note in red ink reads: 'Archive sealed under Protocol 14. Surface access to be concealed.'",
    documentExcerpt: "В связи с нерентабельностью добычи угля на руднике Вейрск прекратить производственную деятельность к 1 ноября 1998 года. [Приписка красными чернилами: 'Архив законсервирован по Протоколу 14. Штольню закрыть.']",
    position: [-32.0, 1.6, 54.0],
    type: "evidence",
  },
  {
    id: "anchor-cultural-logbook",
    label: "Cultural Center Logbook",
    subtitle: "Dom Kultury · Director's Desk",
    cyrillicTitle: "ВАХТЕННЫЙ ЖУРНАЛ ДВОРЦА КУЛЬТУРЫ 'ПОЛЯРНИК' (1998)",
    description: "Director's Office, Dom Kultury. Final entry dated 24 October 1998 notes the cancellation of the winter concert season and records that three members of the geological survey team refused evacuation and remained behind in the lower workings.",
    documentExcerpt: "24 октября 1998 г. Все репетиции отменены. Зрительный зал опечатан. Инженер геологической партии В. И. Морозов и двое буровиков отказались подняться на борт теплохода, заявив, что работы на горизонте -140м не завершены.",
    position: [-16.0, 2.25, -1.0],
    type: "evidence",
  },
  {
    id: "anchor-apartment-correspondence",
    label: "Abandoned Correspondence",
    subtitle: "Block 4 'Polar Star' · Apt 102",
    cyrillicTitle: "НЕОТПРАВЛЕННОЕ ПИСЬМО (АВИАПОЧТА СССР / РФ)",
    description: "Block 4, Apartment 102 bedroom desk. An unsent aerogram to Leningrad describing strange subterranean seismic tremors unrelated to blasting, and the arrival of a special scientific delegation from Murmansk in unmarked parkas.",
    documentExcerpt: "Милая Анна! Земля под поселком снова гудит. Это не взрывные работы — взрывы прекратились еще в августе. Вчера прилетел спецрейс из Мурманска, привезли людей в штатском, оцепили нижнюю штольню...",
    position: [-55.5, 2.35, 87.5],
    type: "evidence",
  },
  {
    id: "anchor-maintenance-records",
    label: "Thermal Plant Records",
    subtitle: "Central Heating Plant · TETs Office",
    cyrillicTitle: "РЕЖИМНАЯ КАРТА КОТЕЛЬНОЙ №1 ТЭЦ 'ВЕЙРСК'",
    description: "Central Heating Plant Supervisor's Desk. Records show that Boiler No. 2 was kept fired at low pressure for six weeks following the declared civilian departure date, consuming 180 tonnes of coal with all residential radiator lines throttled shut.",
    documentExcerpt: "Ноябрь 1998. Котел №2 на дежурном давлении 6 атм. Городская магистраль перекрыта задвижками З-1 и З-2. Вся тепловая мощность направлена по технологическому рукаву в ствол шахты.",
    position: [42.0, 1.35, -26.0],
    type: "evidence",
  },
  {
    id: "anchor-operations-ledger",
    label: "Mine Shift Roster",
    subtitle: "Mine Lamp Room · Lampovaya",
    cyrillicTitle: "КНИГА НАРЯДОВ И ВЫДАЧИ АККУМУЛЯТОРНЫХ СВЕТИЛЬНИКОВ",
    description: "Mine Administration Lamp Room. The roster for the final shift of October 1998 contains 14 names assigned to 'Special Gallery 14', none of whom appear on the harbour boarding manifests.",
    documentExcerpt: "Смена №3, 26.10.1998. Бригада шахтопроходки: 14 чел. Наряд: крепление забоя штрека №14. Светильники выданы. Отметка о возвращении на поверхность отсутствует.",
    position: [-6.5, 3.25, -57.0],
    type: "evidence",
  },
  {
    id: "anchor-sealed-record",
    label: "Sealed Archival Dossier",
    subtitle: "Subterranean Vault · Spetsarkhiv",
    cyrillicTitle: "СОВЕРШЕННО СЕКРЕТНО — ЭКСПЕДИЦИЯ 'ПОСЛЕДНЯЯ ЗИМА'",
    description: "Subterranean Archival Vault (Spetsarkhiv). Stamped 'Top Secret / State Security'. Confirms that the closure of Veyrsk was not economic exhaustion, but the containment of an anomalous deep geological fracture encountered at seam level -140m.",
    documentExcerpt: "ОТЧЕТ ПО ПРОЕКТУ 'ПОСЛЕДНЯЯ ЗИМА'. На горизонте -140м вскрыта неотектоническая полость с нехарактерными геомагнитными возмущениями. Эвакуация населения признана единственным способом сохранения секретности объекта.",
    position: [0.0, -7.35, -128.0],
    type: "evidence",
  },
];

export default function VeyrskInvestigationAnchors({
  onSelectAnchor,
  materials: m,
}: {
  onSelectAnchor: (anchor: VeyrskAnchor) => void;
  materials: VeyrskMaterials;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <group name="veyrsk-investigation-anchors">
      {VEYRSK_ANCHORS.map((anchor) => {
        const isHovered = hoveredId === anchor.id;
        const isPortal = anchor.type === "portal";

        return (
          <group key={anchor.id} position={anchor.position}>
            {/* Generous invisible hit volume; the old visible orb read as a
                floating cartoon marble, especially at the return lamp. */}
            <mesh
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredId(anchor.id);
              }}
              onPointerOut={(e) => {
                e.stopPropagation();
                setHoveredId(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectAnchor(anchor);
              }}
            >
              <sphereGeometry args={[isPortal ? 0.9 : 0.55, 12, 10]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Small physical marker: a frosted survey stud for evidence, hidden
                for the return-lamp portal (the lamp itself is the landmark). */}
            <mesh visible={!isPortal} position={[0, 0.06, 0]}>
              <sphereGeometry args={[0.075, 12, 10]} />
              <meshStandardMaterial
                color={isHovered ? "#bfe4f2" : "#7f98a6"}
                emissive={isHovered ? "#59c6e6" : "#28454f"}
                emissiveIntensity={isHovered ? 0.9 : 0.35}
                roughness={0.4}
                metalness={0.3}
              />
            </mesh>

            {/* Glowing Pulse Ring */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, isPortal ? 0.03 : -0.12, 0]}>
              <ringGeometry args={[isPortal ? 0.55 : 0.28, isHovered ? 0.85 : 0.62, 32]} />
              <meshBasicMaterial
                color={isPortal ? "#ffb457" : "#79c8de"}
                transparent
                opacity={isHovered ? 0.7 : 0.28}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>

            {/* Floating World-Space Tag */}
            <Html
              position={[0, isPortal ? 0.75 : 0.55, 0]}
              center
              distanceFactor={18}
              style={{
                pointerEvents: "none",
                userSelect: "none",
                whiteSpace: "nowrap",
              }}
            >
              <div
                style={{
                  background: isHovered
                    ? "rgba(10, 24, 34, 0.94)"
                    : "rgba(12, 18, 24, 0.82)",
                  border: isHovered
                    ? "1px solid rgba(88, 200, 232, 0.85)"
                    : isPortal
                      ? "1px solid rgba(255, 170, 56, 0.65)"
                      : "1px solid rgba(140, 160, 180, 0.35)",
                  padding: "4px 8px",
                  borderRadius: "2px",
                  color: isHovered ? "#f0f8ff" : "#d0dce4",
                  fontFamily: "monospace",
                  fontSize: "11px",
                  letterSpacing: "0.06em",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.6)",
                  transform: isHovered ? "scale(1.05)" : "scale(1.0)",
                  transition: "all 0.15s ease-out",
                }}
              >
                <div style={{ fontWeight: 600, color: isPortal ? "#ffaa38" : "#88d0e8" }}>
                  {isPortal ? "⟵ RETURN TO ARCHIVE" : `[EVIDENCE] ${anchor.label}`}
                </div>
                <div style={{ fontSize: "9px", opacity: 0.75 }}>{anchor.subtitle}</div>
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
