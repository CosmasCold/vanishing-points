import * as THREE from "three";

/** Unit prism with a small cast-concrete chamfer along its long edges.
 * Scale only thin horizontal members with this geometry; the bevel follows
 * their thickness and never expands the original box footprint. */
export function createHashimaConcreteEdgeGeometry() {
  const c = 0.16;
  const outline = new THREE.Shape();
  outline.moveTo(-0.5 + c, -0.5);
  outline.lineTo(0.5 - c, -0.5);
  outline.lineTo(0.5, -0.5 + c);
  outline.lineTo(0.5, 0.5 - c);
  outline.lineTo(0.5 - c, 0.5);
  outline.lineTo(-0.5 + c, 0.5);
  outline.lineTo(-0.5, 0.5 - c);
  outline.lineTo(-0.5, -0.5 + c);
  outline.closePath();
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: 1,
    bevelEnabled: false,
    steps: 1,
    curveSegments: 1,
  });
  geometry.translate(0, 0, -0.5);
  geometry.rotateY(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}
