import {SEDLEC_SITE} from './sedlecSurveyData';

/** Exterior: registered cadastral footprint. Interior ratios: published lower-chapel plan.
 * The plan has no survey scale: registration establishes proportions, not centimetre accuracy.
 * Sources and unresolved heights are recorded in docs/environments/case05/evidence-register.md.
 */
const outline=SEDLEC_SITE.churchOutline;
const outerWidth=(Math.abs(outline[1][0]-outline[2][0])+Math.abs(outline[0][0]-outline[7][0]))/2;
const outerDepth=Math.abs(outline[1][1]-outline[0][1]);
export const SEDLEC_PLAN={
  outerWidth,outerDepth,
  // Trace coordinates on the published plan: outer 1260 px, inner 1100 px.
  half:outerWidth*(1100/1260)/2,
  halfZ:outerDepth*(1140/1292)/2,
  vestibuleWest:Math.min(...outline.map(p=>p[0])),
  vestibuleHalfWidth:(outline[3][1]-outline[6][1])/2,
  upperExteriorSource:'ČÚZK DMP 1G roof surface and pre-2014 exterior photographs',
} as const;
export const SEDLEC_BAY=SEDLEC_PLAN.half*2/3;
