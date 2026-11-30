import * as THREE from 'three';

export const archiveEase = (value: number) => {
  const t = THREE.MathUtils.clamp(value, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** Body-weight transfer, then seat contact/extension. Every offset vanishes at
 * both endpoints; approved chair coordinates remain authoritative. */
export function archiveChairMotion(progress: number, standing: boolean, reduced = false) {
  const t = THREE.MathUtils.clamp(progress, 0, 1), pulse = Math.sin(Math.PI * t) ** 4;
  return {
    horizontal: archiveEase(t / (standing ? 1 : .82)),
    vertical: archiveEase((t - (standing ? 0 : .12)) / (standing ? 1 : .88)),
    orientation: archiveEase(t),
    lean: reduced ? 0 : pulse * (standing ? .065 : .045),
    nod: reduced ? 0 : -pulse * (standing ? .075 : .05),
    roll: reduced ? 0 : Math.sin(2 * Math.PI * t) * pulse * .006,
  };
}

export interface ArchiveTerminalFocus { center: number[]; normal: number[]; width: number; height: number }

export function archiveTerminalPose(camera: THREE.PerspectiveCamera, focus: ArchiveTerminalFocus) {
  const center = new THREE.Vector3().fromArray(focus.center);
  const normal = new THREE.Vector3().fromArray(focus.normal).normalize();
  const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const distance = Math.max(focus.height / (2 * tangent * .78), focus.width / (2 * tangent * camera.aspect * .78), .34);
  const position = center.clone().addScaledVector(normal, distance);
  const rotation = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(position, center, new THREE.Vector3(0,1,0)));
  return {position, rotation};
}

/** One camera owner; reversible from any point during approach. No FOV zoom. */
export class ArchiveTerminalCamera {
  phase: 'idle'|'enter'|'focused'|'exit' = 'idle';
  progress = 0;
  reduced = false;
  private savedPosition = new THREE.Vector3();
  private savedRotation = new THREE.Quaternion();
  private startPosition = new THREE.Vector3();
  private startRotation = new THREE.Quaternion();
  private targetPosition = new THREE.Vector3();
  private targetRotation = new THREE.Quaternion();
  private savedShift = 0;
  private startShift = 0;

  begin(camera: THREE.PerspectiveCamera, focus: ArchiveTerminalFocus, reduced = false) {
    if (this.phase !== 'idle') return;
    this.reduced = reduced;
    this.savedPosition.copy(camera.position);this.savedRotation.copy(camera.quaternion);
    this.savedShift = camera.projectionMatrix.elements[9];
    this.startPosition.copy(camera.position);this.startRotation.copy(camera.quaternion);this.startShift = this.savedShift;
    const pose = archiveTerminalPose(camera, focus);
    this.targetPosition.copy(pose.position);this.targetRotation.copy(pose.rotation);
    this.phase = 'enter';this.progress = 0;
  }
  leave(camera: THREE.PerspectiveCamera) {
    if (this.phase === 'idle' || this.phase === 'exit') return;
    this.startPosition.copy(camera.position);this.startRotation.copy(camera.quaternion);
    this.startShift = camera.projectionMatrix.elements[9];
    this.phase = 'exit';this.progress = 0;
  }
  update(camera: THREE.PerspectiveCamera, delta: number): 'idle'|'holding'|'closed' {
    if (this.phase === 'idle') return 'idle';
    const exiting = this.phase === 'exit';
    // This samples a bounded path, not a physics integrator. Use elapsed time
    // so a slow/background frame cannot turn a short dolly into a long crawl.
    this.progress = Math.min(1, this.progress + Math.max(delta, 0) / (this.reduced ? .28 : exiting ? .95 : 1.35));
    const ease = archiveEase(this.progress);
    camera.position.lerpVectors(this.startPosition, exiting ? this.savedPosition : this.targetPosition, ease);
    camera.quaternion.slerpQuaternions(this.startRotation, exiting ? this.savedRotation : this.targetRotation, ease);
    camera.projectionMatrix.elements[9] = THREE.MathUtils.lerp(this.startShift, exiting ? this.savedShift : 0, ease);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld(true);
    if (this.progress === 1) {
      this.phase = exiting ? 'idle' : 'focused';
      if (exiting) return 'closed';
    }
    return 'holding';
  }
}
