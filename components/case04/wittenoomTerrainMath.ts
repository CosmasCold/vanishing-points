/**
 * Wittenoom ground math — single implementation, re-exported.
 *
 * `groundHeight` in wittenoomLayout is the authoritative floor function the
 * shared TerrainLocomotion controller samples. Terrain geometry must sample
 * the exact same function or the visible ground and the walked ground would
 * disagree. This module therefore re-exports it; do not fork the formula here.
 */

export { groundHeight, baseHeight, roadDistance, ROADS } from "./wittenoomLayout";
