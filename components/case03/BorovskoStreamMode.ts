/**
 * Borovsko streaming mode from the URL query string.
 *
 * - default: streamed (terrain tiles + vegetation cells around the player)
 * - `?noStream`: original one-piece terrain and full vegetation, unchanged
 * - `?streamAll`: every section forced loaded (diagnostic parity mode,
 *   same idea as Wittenoom's `?streamAll`)
 *
 * Kept as a tiny standalone module so both the shell and the runtime hook
 * can share it without a circular import.
 */

export type BorovskoStreamMode = "off" | "all" | "stream";

export function borovskoStreamMode(
  search: string = typeof location !== "undefined" ? location.search : "",
): BorovskoStreamMode {
  const params = new URLSearchParams(search);
  if (params.has("noStream")) return "off";
  if (params.has("streamAll")) return "all";
  return "stream";
}
