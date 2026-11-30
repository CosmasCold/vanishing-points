/**
 * Case 08 — Vallencourt Estate: master plan (public surface).
 *
 * The plan is split into three modules so that the reference frame, the room schedule and the
 * circulation can be read and validated independently:
 *
 *   vallencourtReference.ts   — world frame, Biltmore reference figures, datums, footprints,
 *                               estate terrain
 *   vallencourtSchedule.ts    — the Biltmore-derived room schedule for every level
 *   vallencourtCirculation.ts — voids, flights, thresholds, concealed routes, colonnades
 *
 * Everything else (walls, windows, slabs, colliders) is derived from these three, so the
 * exterior shell and the interior spaces cannot drift apart.
 */

export * from "./vallencourtReference.ts";
export * from "./vallencourtSchedule.ts";
export * from "./vallencourtCirculation.ts";
