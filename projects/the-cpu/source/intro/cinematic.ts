import * as THREE from 'three';
import type { DieSystem } from '../cpu/die';
import { DIE } from '../theme';
import type { CameraRig } from '../scene/camera';

export type IntroPhase =
  | 'black'
  | 'outline'
  | 'approach'
  | 'illuminate'
  | 'awaken'
  | 'done';

export interface IntroController {
  readonly active: boolean;
  readonly phase: IntroPhase;
  skip: () => void;
  update: (dt: number) => void;
  onComplete: (cb: () => void) => void;
}

interface Beat {
  phase: IntroPhase;
  duration: number;
}

const BEATS: Beat[] = [
  { phase: 'black', duration: 0.55 },
  { phase: 'outline', duration: 1.1 },
  { phase: 'approach', duration: 2.4 },
  { phase: 'illuminate', duration: 1.8 },
  { phase: 'awaken', duration: 1.6 }
];

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Short cinematic: near-black → outline → approach → circuits on →
 * regions alive → hand off to idle. Skippable at any time.
 */
export function createIntro(options: {
  die: DieSystem;
  rig: CameraRig;
  veil: HTMLElement;
  reducedMotion: boolean;
}): IntroController {
  const { die, rig, veil, reducedMotion } = options;
  let active = true;
  let phase: IntroPhase = 'black';
  let beatIndex = 0;
  let elapsed = 0;
  let completeCbs: Array<() => void> = [];
  // Wall-clock beats so slow GPUs still finish the intro on time.
  let beatStartedAt = performance.now();

  // camera path: distant silhouette → hero product shot (scaled for denser dies)
  const frame = Math.max(die.dieWidth, die.dieDepth) / DIE.width;
  const from = { radius: 24 * frame, phi: 1.18, theta: -0.2 };
  const to = { radius: 16.8 * frame, phi: 0.98, theta: 0.52 };

  const coreOrder = [
    ...die.arch.cores.slice(0, 8).map((c) => c.id),
    'fabric',
    'l3-n',
    'l3-s',
    'l3-w',
    'l3-e',
    'mem-n',
    'mem-s',
    'io-w',
    'io-e'
  ];

  function finish(): void {
    if (!active && phase === 'done') return;
    active = false;
    phase = 'done';
    veil.style.opacity = '0';
    die.setOutline(0.15);
    die.circuits.setBrightness(0.55);
    die.setAllRegionsAlive(1);
    rig.setFromSpherical(to.radius, to.phi, to.theta);
    rig.setEnabled(true);
    for (const cb of completeCbs) cb();
    completeCbs = [];
  }

  if (reducedMotion) {
    // jump to the settled hero frame
    queueMicrotask(() => finish());
  }

  return {
    get active() {
      return active;
    },
    get phase() {
      return phase;
    },
    skip() {
      if (!active) return;
      finish();
    },
    onComplete(cb) {
      if (!active) cb();
      else completeCbs.push(cb);
    },
    update(_dt: number) {
      if (!active || reducedMotion) return;

      const beat = BEATS[beatIndex];
      if (!beat) {
        finish();
        return;
      }

      phase = beat.phase;
      elapsed = (performance.now() - beatStartedAt) / 1000;
      const u = Math.min(1, elapsed / beat.duration);
      const e = easeInOut(u);

      switch (beat.phase) {
        case 'black': {
          veil.style.opacity = String(1 - e * 0.15);
          die.setOutline(0);
          die.circuits.setBrightness(0);
          die.setAllRegionsAlive(0);
          rig.setFromSpherical(from.radius, from.phi, from.theta);
          break;
        }
        case 'outline': {
          veil.style.opacity = String(0.85 - e * 0.55);
          die.setOutline(easeOut(u));
          die.circuits.setBrightness(0);
          rig.setFromSpherical(from.radius, from.phi, from.theta + e * 0.15);
          break;
        }
        case 'approach': {
          veil.style.opacity = String(0.3 * (1 - e));
          die.setOutline(1 - e * 0.7);
          const radius = THREE.MathUtils.lerp(from.radius, to.radius, e);
          const phi = THREE.MathUtils.lerp(from.phi, to.phi, e);
          const theta = THREE.MathUtils.lerp(from.theta + 0.15, to.theta, e);
          rig.setFromSpherical(radius, phi, theta);
          die.circuits.setBrightness(e * 0.12);
          break;
        }
        case 'illuminate': {
          veil.style.opacity = '0';
          die.setOutline(0.25 - e * 0.1);
          die.circuits.setBrightness(0.12 + e * 0.43);
          rig.setFromSpherical(to.radius, to.phi, to.theta + (1 - e) * 0.04);
          break;
        }
        case 'awaken': {
          die.circuits.setBrightness(0.55);
          die.setOutline(0.15);
          const n = coreOrder.length;
          for (let i = 0; i < n; i++) {
            const local = THREE.MathUtils.clamp((u * n - i) / 1.1, 0, 1);
            die.setRegionAlive(coreOrder[i], easeOut(local));
          }
          break;
        }
      }

      if (u >= 1) {
        beatIndex += 1;
        elapsed = 0;
        beatStartedAt = performance.now();
        if (beatIndex >= BEATS.length) finish();
      }
    }
  };
}
