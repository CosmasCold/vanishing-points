"use client";

import React, { useState } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { VoronMaterials } from "./voronMaterials";
import { VORON_LAMP_POSITION } from "./voronLayout";

export interface VoronAnchor {
  id: string;
  label: string;
  subtitle: string;
  description: string;
  position: [number, number, number];
  type?: "portal" | "evidence" | "inspectable";
  cyrillicTitle?: string;
  documentExcerpt?: string;
}

export const VORON_ANCHORS: VoronAnchor[] = [
  {
    id: "anchor-return-lamp",
    label: "Victorian Return Lamp",
    subtitle: "Checkpoint approach · VORON-2",
    description:
      "The recurring Victorian lamp stands beside the checkpoint barrier, burning against the wet autumn dusk. Its light is the only warm thing on the approach road. Return to the Institutional Repository.",
    position: [VORON_LAMP_POSITION[0], 3.9, VORON_LAMP_POSITION[2]],
    type: "portal",
  },
  {
    id: "anchor-gate-log",
    label: "Checkpoint Duty Register",
    subtitle: "G-0 · Checkpoint & Gatehouse",
    cyrillicTitle: "ЖУРНАЛ ПРОПУСКНОГО РЕЖИМА · КПП «ВОРОН-2» (1989)",
    description:
      "The pass ledger ends on 4 October 1989. The last column records an inbound vehicle at 02:40 — a GAZ-66 with no unit marking — and lists its cargo as 'аппаратура, 1 ящ.' The barrier was never raised again. The receiving installation had already been ordered silent in August.",
    documentExcerpt:
      "04.10.1989 · 02:40 — въезд, а/м ГАЗ-66, без опознавательных знаков. Груз: аппаратура, 1 ящ. Сопровождающий: майор ГРИНЁВ А.С. Отметка о выезде отсутствует. С 05.10.1989 пропускной режим приостановлен распоряжением № 17.",
    position: [13.2, 1.15, 214],
    type: "evidence",
  },
  {
    id: "anchor-receiver-log",
    label: "Receiver Shift Log",
    subtitle: "R-1 · Main Receiver Hall",
    cyrillicTitle: "ВАХТЕННЫЙ ЖУРНАЛ ПРИЁМНОГО КОРПУСА Р-1",
    description:
      "The receiver hall log is water-stained but legible. On 12 September 1989 the watch officer records a coherent returning echo on the 7.4 MHz channel — with the transmitter complex at Liubech already shut down and the antenna feeder isolators earthed. A marginal note orders the record withheld from the monthly summary.",
    documentExcerpt:
      "12.09.1989, 23:17 — на канале 7,4 МГц устойчивый эхо-сигнал, структура повторяется с периодом 11,3 с. Передатчик Лиубеч обесточен с 28.08. Фидерные разъединители заземлены. В месячную сводку не включать. (подпись неразборчива)",
    position: [-6.5, 1.2, -88],
    type: "evidence",
  },
  {
    id: "anchor-ops-log",
    label: "Operations Plot Log",
    subtitle: "K-1 · Operations Room",
    cyrillicTitle: "ЖУРНАЛ ОПЕРАТИВНОЙ ОБСТАНОВКИ · К-1",
    description:
      "The wall plot still carries a hand-drawn bearing corridor running north-west beyond the map frame. The duty officer's log for the final night records six successive fixes on a target that does not move, does not fade, and does not correspond to any scheduled launch or satellite pass.",
    documentExcerpt:
      "02:10 — пеленг 312°, устойчиво. 02:40 — пеленг 312°, без изменений. 03:10 — то же. Цель неподвижна. По формуляру цели не соответствует. Доложить в Москву по каналу «Азимут». Ответа нет.",
    position: [80, 1.2, -80],
    type: "evidence",
  },
  {
    id: "anchor-comms-tape",
    label: "Unlabelled Tape Reel",
    subtitle: "K-1 · Communications Switching Room",
    cyrillicTitle: "МАГНИТОФОН МЭЗ-28 · КАНАЛ «АЗИМУТ»",
    description:
      "A single reel sits on the switching room transport, its leader threaded but the machine unpowered. The paper band around the hub is marked in pencil: 12.09.89, 23:11–23:19. The archive's copy of the recording is nine seconds longer than this reel could physically hold.",
    documentExcerpt:
      "МЭЗ-28 · катушка № 4. Лента 6,25 мм. Маркировка карандашом: 12.09.89 23:11–23:19. При сверке с архивной копией: расхождение 9 с (копия длиннее). Причина не установлена.",
    position: [50, 1.2, -86],
    type: "evidence",
  },
  {
    id: "anchor-mess-roster",
    label: "Final Mess Roster",
    subtitle: "H-3 · Garrison Mess Hall",
    cyrillicTitle: "РАСКЛАДКА ЛИЧНОГО СОСТАВА · СТОЛОВАЯ ГАРНИЗОНА",
    description:
      "The mess roster for 5 October 1989 lists 212 personnel for the evening meal. The garrison establishment returns for that month record 168. The tables in the hall are laid for a meal, and the kitchen stores were drawn down to feed exactly that many.",
    documentExcerpt:
      "05.10.1989 — ужин, 18:00. Личный состав: 212 чел. По штатному расписанию на 01.10.1989: 168 чел. Дополнительно 44 чел. в списке не значатся, довольствие получено по факту.",
    position: [-92, 1.2, 110],
    type: "evidence",
  },
  {
    id: "anchor-barracks-effects",
    label: "Abandoned Kit Layout",
    subtitle: "H-5 · Barracks Block A · Squad Bay 1",
    cyrillicTitle: "ЛИЧНЫЕ ВЕЩИ · КАЗАРМА А, КУБРИК 1",
    description:
      "Forty-four bunks in this block are made up with folded blankets and a kit layout on each locker, as if inspected and left. None of the forty-four names appears on the garrison roll, the evacuation register, or the cemetery ledger. The locker tags carry a formation number that does not exist in the district archive.",
    documentExcerpt:
      "Кубрик 1: 44 койки, постели заправлены, форма уложена по уставу. Бирки: в/ч 44121, 3-я отдельная радиотехническая рота. В перечне частей соединения такая рота отсутствует. Личные медальоны изъяты.",
    position: [-160, 4.05, 60],
    type: "evidence",
  },
  {
    id: "anchor-club-reel",
    label: "Projection Booth Note",
    subtitle: "H-7 · Garrison Recreation Club",
    cyrillicTitle: "ЗАПИСКА КИНОМЕХАНИКА · КЛУБ ГАРНИЗОНА",
    description:
      "Pinned inside the projection booth: a note from the club projectionist dated 6 October, complaining that the power had been cut to the whole compound and that he had been ordered to keep the hall dark. He asks when the generator will be restored. There is no reply in the file.",
    documentExcerpt:
      "6.10.89. Товарищ капитан! Электричества в городке нет третьи сутки. Кинозал держу закрытым, как приказано. Когда включат дизель? Люди приходят, спрашивают про кино. Механик САВЧУК.",
    position: [-90, 1.2, 50],
    type: "evidence",
  },
  {
    id: "anchor-archive-dossier",
    label: "Sealed Archive Dossier",
    subtitle: "B3 · Restricted Archive · Sealed Document Store",
    cyrillicTitle: "СОВЕРШЕННО СЕКРЕТНО · ДЕЛО «МЁРТВАЯ ЧАСТОТА»",
    description:
      "A card folder stamped for destruction but never destroyed. It sets out the only surviving technical hypothesis: the receiving curtain continued to register a returning signal after the transmitter was earthed because something beyond the horizon was answering on the same frequency. The final page has been removed.",
    documentExcerpt:
      "ДЕЛО «МЁРТВАЯ ЧАСТОТА». Вывод комиссии: приёмная антенна фиксировала сигнал, идентичный зондирующему, при отключённом передатчике. Единственное объяснение — наличие источника на той же частоте за пределами прямой видимости. Лист 14 изъят. Дело уничтожению не подлежит.",
    position: [-33, -12.35, -114],
    type: "evidence",
  },
  {
    id: "anchor-transmission-record",
    label: "Final Transmission Record",
    subtitle: "B3 · Long-Term Recording Vault",
    cyrillicTitle: "ФОНОТЕКА · ЗАПИСЬ № 1989/14",
    description:
      "The archive's own copy of the final transmission, on a tape spooled nine seconds longer than the switching-room reel. The extra nine seconds contain a slow carrier sweep and a single unmodulated tone that matches the installation's own calibration signal exactly. The recording is dated twelve days after the garrison's last entry.",
    documentExcerpt:
      "Запись № 1989/14, 17.10.1989 (дата позднее последней записи гарнизона на 12 суток). 23:11–23:19 плюс 9 с: медленная развёртка несущей, затем калибровочный тон 1000 Гц. Источник сигнала не установлен.",
    position: [-10, -12.3, -114],
    type: "evidence",
  },
  {
    id: "anchor-investigation-table",
    label: "Investigator's Table",
    subtitle: "B3 · Archive Reading Lobby",
    description:
      "A table has been set up in the sealed archive with a tape transport, a lamp and a wall of pinned printouts — the work of someone who came back after the garrison left. The Archive's own field docket lies open beside the machine, its last page blank.",
    position: [-9, -11.4, -84],
    type: "inspectable",
  },
  {
    id: "anchor-substation-control",
    label: "110 kV Substation Control Building",
    subtitle: "P-1 · Switchyard Control",
    cyrillicTitle: "КВАРТА ВЫСОКОВОЛЬТНОГО ПРЕОБРАЗОВАНИЯ П-1 · ЗАЛ УПРАВЛЕНИЯ",
    description:
      "The control room still carries the mimic diagram of the 110 kV incoming bay on the north wall. The 6 kV distribution switchgear on the south side is drained and tagged out, the battery room has been scavenged for lead, and one incoming oil circuit breaker sits open with its insulating oil siphoned into the bund. Power reached Voron-2 through this yard; as of the last entry it did not.",
    documentExcerpt:
      "П-1 · 14.10.1989 — 110 кВ ввод деэнергирован, разъединители заземлены. Подстанция отключена по распоряжению связей с линией. 6 кВ распределительные щиты в длительном режиме ожидания. Аккумуляторы разобраны. Охрана: одна.",
    position: [160, 1.4, -144],
    type: "evidence",
  },
];

export default function VoronInvestigationAnchors({
  onSelectAnchor,
  materials: m,
}: {
  onSelectAnchor: (anchor: VoronAnchor) => void;
  materials: VoronMaterials;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <group name="voron-investigation-anchors">
      {VORON_ANCHORS.map((anchor) => {
        const isPortal = anchor.type === "portal";
        const isHovered = hovered === anchor.id;
        return (
          <group key={anchor.id} position={anchor.position}>
            <mesh
              onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(anchor.id);
              }}
              onPointerOut={(e) => {
                e.stopPropagation();
                setHovered(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectAnchor(anchor);
              }}
            >
              <sphereGeometry args={[isPortal ? 0.2 : 0.15, 12, 10]} />
              <meshStandardMaterial
                color={isPortal ? "#ffb15c" : isHovered ? "#a8d8cc" : "#5c8f86"}
                emissive={isPortal ? "#ff8a1e" : isHovered ? "#68c8b4" : "#1f5a52"}
                emissiveIntensity={isHovered ? 2.0 : 1.0}
                roughness={0.3}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]}>
              <ringGeometry args={[0.18, isHovered ? 0.4 : 0.3, 20]} />
              <meshBasicMaterial
                color={isPortal ? "#ffb15c" : "#6fbfae"}
                transparent
                opacity={isHovered ? 0.85 : 0.35}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Evidence propped on the surface beneath the marker. */}
            {!isPortal && (
              <mesh position={[0.2, -0.16, 0.1]} rotation={[-Math.PI / 2, 0, 0.3]}>
                <planeGeometry args={[0.32, 0.24]} />
                <primitive object={m.paper} attach="material" />
              </mesh>
            )}
            <Html
              position={[0, isPortal ? 0.5 : 0.36, 0]}
              center
              distanceFactor={16}
              style={{ pointerEvents: "none", userSelect: "none", whiteSpace: "nowrap" }}
            >
              <div
                style={{
                  background: isHovered ? "rgba(12,22,20,0.94)" : "rgba(14,20,19,0.78)",
                  border: isHovered
                    ? "1px solid rgba(140,210,190,0.85)"
                    : isPortal
                      ? "1px solid rgba(255,177,92,0.65)"
                      : "1px solid rgba(150,170,160,0.32)",
                  padding: "3px 7px",
                  borderRadius: "2px",
                  color: isHovered ? "#f2fbf7" : "#cfdbd4",
                  fontFamily: "monospace",
                  fontSize: "11px",
                  letterSpacing: "0.05em",
                }}
              >
                <div style={{ fontWeight: 600, color: isPortal ? "#ffb15c" : "#9ad6c7" }}>
                  {isPortal ? "⟵ RETURN TO ARCHIVE" : `[E] ${anchor.label}`}
                </div>
                <div style={{ fontSize: "9px", opacity: 0.72 }}>{anchor.subtitle}</div>
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}
