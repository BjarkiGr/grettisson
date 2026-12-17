import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface CameraRig {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  reset: () => void;
  setEnabled: (enabled: boolean) => void;
  setFromSpherical: (radius: number, phi: number, theta: number, target?: THREE.Vector3) => void;
  dispose: () => void;
}

const DEFAULT_TARGET = new THREE.Vector3(0, 0.12, 0);
const DEFAULT_RADIUS = 16.8;
const DEFAULT_PHI = 0.98; // from y-axis
const DEFAULT_THETA = 0.52;

export interface CameraRigOptions {
  /** Scale framing for larger dies (1 = 4-core footprint). */
  frameScale?: number;
}

export function createCameraRig(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  options: CameraRigOptions = {}
): CameraRig {
  const frame = Math.max(1, options.frameScale ?? 1);
  const defaultRadius = DEFAULT_RADIUS * frame;
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 200 * frame);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = true;
  controls.panSpeed = 0.55;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 4.5 * Math.min(frame, 1.4);
  controls.maxDistance = 32 * frame;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minPolarAngle = 0.25;
  controls.target.copy(DEFAULT_TARGET);
  controls.enabled = false;

  const spherical = new THREE.Spherical(defaultRadius, DEFAULT_PHI, DEFAULT_THETA);

  function applySpherical(target: THREE.Vector3 = DEFAULT_TARGET): void {
    camera.position.setFromSpherical(spherical).add(target);
    camera.lookAt(target);
    controls.target.copy(target);
    controls.update();
  }

  applySpherical();

  return {
    camera,
    controls,
    reset() {
      spherical.set(defaultRadius, DEFAULT_PHI, DEFAULT_THETA);
      controls.target.copy(DEFAULT_TARGET);
      applySpherical();
    },
    setEnabled(enabled: boolean) {
      controls.enabled = enabled;
    },
    setFromSpherical(radius, phi, theta, target = DEFAULT_TARGET) {
      spherical.set(radius, phi, theta);
      applySpherical(target);
    },
    dispose() {
      controls.dispose();
    }
  };
}
