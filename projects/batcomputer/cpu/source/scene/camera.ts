import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ViewStyle } from '../theme';

export interface CameraRig {
  camera: THREE.Camera;
  perspective: THREE.PerspectiveCamera;
  orthographic: THREE.OrthographicCamera;
  controls: OrbitControls;
  viewStyle: ViewStyle;
  setViewStyle: (style: ViewStyle) => void;
  /** Fit orthographic frustum so the die fills ~fill of the shorter viewport axis. */
  fitToDie: (dieWidth: number, dieDepth: number, fill?: number) => void;
  reset: () => void;
  setEnabled: (enabled: boolean) => void;
  setFromSpherical: (radius: number, phi: number, theta: number, target?: THREE.Vector3) => void;
  /** Orthographic follow: center on a world point while keeping top-down. */
  lookAtFloor: (x: number, z: number, zoom?: number) => void;
  dispose: () => void;
}

const DEFAULT_TARGET = new THREE.Vector3(0, 0.02, 0);
const DEFAULT_RADIUS = 16.8;
const DEFAULT_PHI = 0.98;
const DEFAULT_THETA = 0.52;
const ORTHO_HEIGHT = 40;

export interface CameraRigOptions {
  frameScale?: number;
  viewStyle?: ViewStyle;
  dieWidth?: number;
  dieDepth?: number;
}

export function createCameraRig(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  options: CameraRigOptions = {}
): CameraRig {
  const frame = Math.max(1, options.frameScale ?? 1);
  const defaultRadius = DEFAULT_RADIUS * frame;
  let viewStyle: ViewStyle = options.viewStyle ?? 'floorplan';
  let dieW = options.dieWidth ?? 10.2;
  let dieD = options.dieDepth ?? 10.2;
  let orthoZoom = 1;
  let fillFactor = 0.9;

  const perspective = new THREE.PerspectiveCamera(38, width / height, 0.1, 200 * frame);
  const aspect = width / Math.max(height, 1);
  const frustum = 8;
  const orthographic = new THREE.OrthographicCamera(
    (-frustum * aspect) / 2,
    (frustum * aspect) / 2,
    frustum / 2,
    -frustum / 2,
    0.1,
    200 * frame
  );

  const controls = new OrbitControls(perspective, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = true;
  controls.panSpeed = 1.1;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 1.15;
  controls.minDistance = 4.5 * Math.min(frame, 1.4);
  controls.maxDistance = 32 * frame;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minPolarAngle = 0.25;
  controls.target.copy(DEFAULT_TARGET);
  controls.enabled = false;
  controls.screenSpacePanning = true;

  const spherical = new THREE.Spherical(defaultRadius, DEFAULT_PHI, DEFAULT_THETA);

  function applySpherical(target: THREE.Vector3 = DEFAULT_TARGET): void {
    perspective.position.setFromSpherical(spherical).add(target);
    perspective.lookAt(target);
    controls.target.copy(target);
    controls.update();
  }

  function applyOrthoPose(targetX = 0, targetZ = 0): void {
    orthographic.position.set(targetX, ORTHO_HEIGHT, targetZ);
    orthographic.up.set(0, 0, -1);
    orthographic.lookAt(targetX, 0, targetZ);
    controls.target.set(targetX, 0, targetZ);
    controls.update();
  }

  function updateOrthoFrustum(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspectNow = w / Math.max(h, 1);
    const halfSpan = Math.max(dieW / fillFactor, dieD / fillFactor) / 2;
    if (aspectNow >= 1) {
      orthographic.left = -halfSpan * aspectNow;
      orthographic.right = halfSpan * aspectNow;
      orthographic.top = halfSpan;
      orthographic.bottom = -halfSpan;
    } else {
      orthographic.left = -halfSpan;
      orthographic.right = halfSpan;
      orthographic.top = halfSpan / aspectNow;
      orthographic.bottom = -halfSpan / aspectNow;
    }
    orthographic.zoom = orthoZoom;
    orthographic.updateProjectionMatrix();
  }

  function bindControlsTo(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera): void {
    // OrbitControls supports OrthographicCamera at runtime; typings lag behind.
    (controls as OrbitControls & { object: THREE.Camera }).object = camera;
    controls.update();
  }

  function applyViewStyle(style: ViewStyle): void {
    viewStyle = style;
    if (style === 'floorplan') {
      bindControlsTo(orthographic);
      controls.enableRotate = false;
      controls.enableZoom = false; // custom wheel zoom-to-cursor
      controls.enablePan = true;
      controls.minPolarAngle = 0;
      controls.maxPolarAngle = 0;
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN
      };
      controls.touches = {
        ONE: THREE.TOUCH.PAN,
        TWO: THREE.TOUCH.DOLLY_PAN
      };
      orthographic.zoom = orthoZoom;
      orthographic.updateProjectionMatrix();
      applyOrthoPose(controls.target.x, controls.target.z);
      updateOrthoFrustum();
    } else {
      bindControlsTo(perspective);
      controls.enableRotate = true;
      controls.enableZoom = true;
      controls.enablePan = true;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.minDistance = 4.5 * Math.min(frame, 1.4);
      controls.maxDistance = 32 * frame;
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN
      };
      controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN
      };
      applySpherical(controls.target.clone().setY(DEFAULT_TARGET.y));
    }
  }

  /** Orthographic zoom toward the pointer (screen → world under cursor). */
  function onWheel(event: WheelEvent): void {
    if (viewStyle !== 'floorplan' || !controls.enabled) return;
    event.preventDefault();

    const rect = canvas.getBoundingClientRect();
    const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -(((event.clientY - rect.top) / rect.height) * 2 - 1);

    // World point under cursor before zoom
    const before = new THREE.Vector3(ndcX, ndcY, 0).unproject(orthographic);

    const direction = Math.sign(event.deltaY);
    const factor = direction > 0 ? 0.9 : 1.12;
    orthoZoom = THREE.MathUtils.clamp(orthoZoom * factor, 0.55, 6);
    orthographic.zoom = orthoZoom;
    orthographic.updateProjectionMatrix();

    // World point under cursor after zoom
    const after = new THREE.Vector3(ndcX, ndcY, 0).unproject(orthographic);
    const dx = before.x - after.x;
    const dz = before.z - after.z;
    applyOrthoPose(orthographic.position.x + dx, orthographic.position.z + dz);
  }

  canvas.addEventListener('wheel', onWheel, { passive: false });

  applySpherical();
  applyViewStyle(viewStyle);
  if (viewStyle === 'floorplan') {
    updateOrthoFrustum();
    applyOrthoPose();
  }

  controls.addEventListener('change', () => {
    if (viewStyle === 'floorplan') {
      // Keep camera locked top-down above the pan target
      orthographic.position.x = controls.target.x;
      orthographic.position.z = controls.target.z;
      orthographic.position.y = ORTHO_HEIGHT;
      orthographic.up.set(0, 0, -1);
      orthographic.lookAt(controls.target.x, 0, controls.target.z);
    }
  });

  return {
    get camera() {
      return viewStyle === 'floorplan' ? orthographic : perspective;
    },
    perspective,
    orthographic,
    controls,
    get viewStyle() {
      return viewStyle;
    },
    setViewStyle(style: ViewStyle) {
      if (style === viewStyle) return;
      applyViewStyle(style);
    },
    fitToDie(dieWidth: number, dieDepth: number, fill = 0.9) {
      dieW = dieWidth;
      dieD = dieDepth;
      fillFactor = fill;
      orthoZoom = 1;
      orthographic.zoom = 1;
      updateOrthoFrustum();
      applyOrthoPose(0, 0);
    },
    reset() {
      if (viewStyle === 'floorplan') {
        orthoZoom = 1;
        orthographic.zoom = 1;
        updateOrthoFrustum();
        applyOrthoPose(0, 0);
      } else {
        spherical.set(defaultRadius, DEFAULT_PHI, DEFAULT_THETA);
        controls.target.copy(DEFAULT_TARGET);
        applySpherical();
      }
    },
    setEnabled(enabled: boolean) {
      controls.enabled = enabled;
    },
    setFromSpherical(radius, phi, theta, target = DEFAULT_TARGET) {
      if (viewStyle === 'floorplan') {
        applyOrthoPose(target.x, target.z);
        return;
      }
      spherical.set(radius, phi, theta);
      applySpherical(target);
    },
    lookAtFloor(x: number, z: number, zoom?: number) {
      if (zoom !== undefined) {
        orthoZoom = zoom;
        orthographic.zoom = zoom;
        orthographic.updateProjectionMatrix();
      }
      applyOrthoPose(x, z);
    },
    dispose() {
      canvas.removeEventListener('wheel', onWheel);
      controls.dispose();
    }
  };
}
