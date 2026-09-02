"use client";

/*
 * ArchiveObjectLayer
 *
 * The camera and archival tray are no longer part of the Carrel 7-B room
 * composition. They were previously rendered in this screen-space object
 * layer, which caused them to appear as fixed overlays rather than as
 * physical room objects.
 *
 * Keep the component/export intact so existing callers do not need to change.
 * The room itself is responsible for its physical desk dressing.
 */

export default function ArchiveObjectLayer() {
  return null;
}
