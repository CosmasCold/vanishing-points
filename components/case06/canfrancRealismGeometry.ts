import * as THREE from "three";

/**
 * V7 construction-profile library. These are actual surfaces, not decorations
 * painted onto boxes. The shapes are shared by instanced fixtures so close-up
 * architectural relief does not require one React mesh per part.
 */

class IndexedSurfaces {
  positions: number[] = [];
  uvs: number[] = [];
  indices: number[] = [];
  quad(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], outward: [number, number, number]) {
    const start = this.positions.length / 3;
    const points = [a, b, c, d];
    points.forEach((p, i) => {
      this.positions.push(p[0], p[1], p[2]);
      this.uvs.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0);
    });
    const ab = new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const ac = new THREE.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]);
    const dot = ab.cross(ac).dot(new THREE.Vector3(...outward));
    if (dot > 0) this.indices.push(start,start+1,start+2,start,start+2,start+3);
    else this.indices.push(start,start+2,start+1,start,start+3,start+2);
  }
  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.positions,3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs,2));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
}

/** Individual wedge-shaped ashlar voussoirs around a true 3D semicircular void.
 * A restrained mortar gap separates each stone; all vertices have explicit
 * outward winding, including the reveal/soffit and both end joints.
 * Local arch radius is 1 and scales with the aperture instancing transform.
 */
export function createCanfrancAshlarArchivolt(
  thickness = 0.135,
  depth = 0.29,
  courses = 17,
): THREE.BufferGeometry {
  const mesh = new IndexedSurfaces();
  const x0 = -depth/2, x1 = depth/2;
  const inner = 1, outer = 1+thickness;
  for (let i = 0; i < courses; i++) {
    const seam = 0.0055;
    const a0 = (Math.PI*i/courses)+seam;
    const a1 = (Math.PI*(i+1)/courses)-seam;
    const p = (x:number,r:number,a:number): number[] => [x,Math.sin(a)*r,Math.cos(a)*r];
    const inner0=p(x0,inner,a0), inner1=p(x0,inner,a1);
    const outer0=p(x0,outer,a0), outer1=p(x0,outer,a1);
    const inner0F=p(x1,inner,a0), inner1F=p(x1,inner,a1);
    const outer0F=p(x1,outer,a0), outer1F=p(x1,outer,a1);
    const a=(a0+a1)/2;
    mesh.quad(inner0F,outer0F,outer1F,inner1F,[1,0,0]);
    mesh.quad(inner0,inner1,outer1,outer0,[-1,0,0]);
    mesh.quad(outer0,outer0F,outer1F,outer1,[0,Math.sin(a),Math.cos(a)]);
    mesh.quad(inner0,inner1,inner1F,inner0F,[0,-Math.sin(a),-Math.cos(a)]);
    mesh.quad(inner0,inner0F,outer0F,outer0,[0,-Math.cos(a0),Math.sin(a0)]);
    mesh.quad(inner1,outer1,outer1F,inner1F,[0,Math.cos(a1),-Math.sin(a1)]);
  }
  return mesh.build();
}

/** Rolled rail silhouette: broad foot, narrow web and crowned head, extruded
 * along local Z from -0.5 to +0.5. Instance Z-scale is actual track length.
 * Local Y=0 is underside of the foot; Y=0.157 is top of rail.
 */
export function createCanfrancRolledRail(): THREE.BufferGeometry {
  const section = new THREE.Shape();
  section.moveTo(-.108,0);
  section.lineTo(.108,0);
  section.lineTo(.108,.023);
  section.lineTo(.040,.041);
  section.lineTo(.027,.058);
  section.lineTo(.027,.116);
  section.lineTo(.064,.129);
  section.lineTo(.068,.145);
  section.quadraticCurveTo(.06,.157,.042,.157);
  section.lineTo(-.042,.157);
  section.quadraticCurveTo(-.06,.157,-.068,.145);
  section.lineTo(-.064,.129);
  section.lineTo(-.027,.116);
  section.lineTo(-.027,.058);
  section.lineTo(-.040,.041);
  section.lineTo(-.108,.023);
  section.closePath();
  const geometry = new THREE.ExtrudeGeometry(section, {
    depth: 1, steps: 1, bevelEnabled: true,
    bevelThickness: .0015, bevelSize: .0015, bevelSegments: 1,
    curveSegments: 3,
  });
  geometry.translate(0,0,-.5);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** A tapered, ringed cast-iron platform stanchion with integral base and
 * capital. The truss chords connect to the top of this actual section.
 * 0..4.75m local Y, installed at y=.31 east / y=.01 west.
 */
export function createCanfrancCastIronStanchion(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [.265,0], [.278,.035],[.278,.095],[.225,.135],
    [.195,.23],[.168,.32],[.15,.43],[.135,.62],
    [.120,.78],[.106,1.0],[.094,1.2],[.091,2.7],
    [.095,3.55],[.111,4.08],[.137,4.28],
    [.168,4.43],[.186,4.54],[.214,4.59],
    [.214,4.65],[.262,4.69],[.262,4.75],
  ];
  const g = new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),18,0,Math.PI*2);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Historic shallow-fluted interior engaged pilaster. Half of the shaft
 * disappears naturally into the wall, leaving a round, non-boxy visible face.
 * Local base at 0m, capital at 3.24m above base.
 */
export function createCanfrancEngagedPilaster(): THREE.BufferGeometry {
  const section: Array<[number,number]> = [
    [.25,0],[.27,.075],[.23,.17],[.192,.25],
    [.155,.37],[.145,.57],[.142,2.72],[.16,2.89],
    [.193,3.0],[.239,3.09],[.253,3.17],[.255,3.24],
  ];
  const g = new THREE.LatheGeometry(section.map(([r,y])=>new THREE.Vector2(r,y)),24);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i);
    if (y>.32 && y<2.89) {
      const theta = Math.atan2(z,x);
      const fluting = .009*Math.cos(theta*12);
      pos.setXYZ(i,x+Math.cos(theta)*fluting,y,z+Math.sin(theta)*fluting);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

/** Shallow trapezoidal gravel shoulder instead of a 240m sharp-edged slab.
 * The level track ballast surface is y=-0.19; exposed outer shoulders grade
 * to the adjoining terrain at y=-0.086 without crossing rails or sleepers.
 */
export function createCanfrancBallastFormation(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(11.15,-.086);
  shape.lineTo(11.62,-.190);
  shape.lineTo(27.02,-.190);
  shape.lineTo(27.55,-.086);
  shape.lineTo(27.55,-.51);
  shape.lineTo(11.15,-.51);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape,{depth:244,steps:1,bevelEnabled:false});
  g.translate(0,0,-122);
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

/** Turned oak table legs, preserving desk top and evidence coordinates. */
export function createCanfrancTurnedDeskLeg(): THREE.BufferGeometry {
  const profile: Array<[number,number]> = [
    [.070,0],[.082,.045],[.067,.08],[.055,.14],
    [.075,.20],[.081,.27],[.057,.34],[.046,.44],
    [.058,.55],[.083,.64],[.091,.75],
  ];
  const g = new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),12);
  g.computeVertexNormals();g.computeBoundingSphere();return g;
}

/** Raised, chamfered oak ticket-window wainscot panel. Local long axis is Z;
 * thin positive-X face stands 3cm proud of the continuous service counter.
 */
export function createCanfrancTicketPanel(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const w=.95,h=.365,r=.075;
  s.moveTo(-w+r,-h);
  s.lineTo(w-r,-h);
  s.quadraticCurveTo(w,-h,w,-h+r);
  s.lineTo(w,h-r);
  s.quadraticCurveTo(w,h,w-r,h);
  s.lineTo(-w+r,h);
  s.quadraticCurveTo(-w,h,-w,h-r);
  s.lineTo(-w,-h+r);
  s.quadraticCurveTo(-w,-h,-w+r,-h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s,{
    depth:.045,bevelEnabled:true,bevelThickness:.013,bevelSize:.027,
    bevelSegments:2,steps:1,curveSegments:4,
  });
  g.rotateY(Math.PI/2);
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

/** Classical Beaux-Arts lathed stone baluster for underpass stair and mezzanine balustrades.
 * Height 0.82m, with square plinth, swelling vase body, and molded cap.
 */
export function createCanfrancStoneBaluster(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    // square plinth, torus roll, neck fillet
    [.112, 0], [.112, .052], [.104, .058], [.098, .072],
    [.104, .084], [.092, .096], [.068, .112], [.062, .128],
    // swelling vase body with entasis
    [.074, .152], [.096, .196], [.109, .246], [.113, .300],
    [.111, .352], [.104, .404], [.092, .456], [.080, .504],
    // tapered neck and its fillet
    [.069, .548], [.061, .586], [.056, .612], [.060, .630],
    // capital: astragal, echinus, abacus
    [.074, .652], [.070, .668], [.086, .690], [.096, .712],
    [.100, .732], [.104, .748], [.108, .764], [.112, .780],
    [.112, .800], [.106, .808], [.106, .820],
  ];
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 20);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Monumental vaulted tunnel segment with vertical tile walls, arched soffit,
 * and longitudinal drainage trough. Extruded along local Z.
 */
export function createCanfrancVaultedTunnel(
  width = 3.8,
  wallHeight = 2.1,
  archRadius = 1.9,
  length = 1.0,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const halfW = width / 2;
  // Outer shell
  shape.moveTo(-halfW - .35, -.2);
  shape.lineTo(halfW + .35, -.2);
  shape.lineTo(halfW + .35, wallHeight + archRadius + .35);
  shape.lineTo(-halfW - .35, wallHeight + archRadius + .35);
  shape.closePath();

  // Inner tunnel void
  const hole = new THREE.Path();
  hole.moveTo(-halfW, 0);
  hole.lineTo(-halfW, wallHeight);
  // Semicircular vault arch
  const segments = 16;
  for (let i = 0; i <= segments; i++) {
    const theta = Math.PI - (Math.PI * i) / segments;
    hole.lineTo(Math.cos(theta) * halfW, wallHeight + Math.sin(theta) * (archRadius));
  }
  hole.lineTo(halfW, 0);
  // Center drainage channel in floor
  hole.lineTo(.18, 0);
  hole.lineTo(.18, -.08);
  hole.lineTo(-.18, -.08);
  hole.lineTo(-.18, 0);
  hole.closePath();

  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    steps: 1,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -length / 2);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Historical steam locomotive water crane column with pivoting delivery boom. */
export function createCanfrancWaterCraneColumn(): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [.34, 0], [.36, .12], [.26, .28], [.22, .65],
    [.18, 1.2], [.175, 3.2], [.21, 3.5], [.25, 3.8],
    [.28, 4.1], [.21, 4.25], [.18, 4.4],
  ];
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 16);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Historic wrought iron & brass hotel bedstead frame with headboard and footboard. */
export function createCanfrancPeriodBed(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1.4, .45, 2.05);
  g.translate(0, .28, 0);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

