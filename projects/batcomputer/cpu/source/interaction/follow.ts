import * as THREE from 'three';
import type { CpuArchitecture } from '../arch/types';
import { buildRegions } from '../cpu/layout';
import type { CameraRig } from '../scene/camera';
import type { InFlightOp } from '../sim';
import { DIE, type ViewStyle } from '../theme';

export interface FollowController {
  enabled: boolean;
  coreId: number | null;
  opId: number | null;
  setEnabled: (on: boolean) => void;
  setCore: (coreId: number | null) => void;
  setViewStyle: (style: ViewStyle) => void;
  track: (ops: InFlightOp[], coreId: number) => void;
  update: (dt: number) => void;
}

function stageNodeId(coreId: number, stage: string): string {
  const p = `core-${coreId}`;
  switch (stage) {
    case 'fetch': return `${p}-frontend`;
    case 'decode': return `${p}-decode`;
    case 'execute': return `${p}-alu`;
    case 'memory': return `${p}-l1d`;
    case 'writeback':
    case 'retire': return `${p}-rob`;
    default: return p;
  }
}

function nodePos(arch: CpuArchitecture, nodeId: string, floorplan: boolean): THREE.Vector3 {
  const node = arch.nodes.get(nodeId);
  const regions = buildRegions();
  const region = regions.find((r) => r.id === (node?.regionId ?? nodeId));
  if (!region) return new THREE.Vector3(0, 0.4, 0);
  const y = floorplan
    ? DIE.floorplanSubstrate + DIE.floorplanTile + 0.1
    : DIE.substrateHeight + region.height + 0.2;
  if (!node || node.role === 'core') {
    return new THREE.Vector3(region.x, y, region.z);
  }
  return new THREE.Vector3(
    region.x + node.local.x,
    floorplan ? y : DIE.substrateHeight + region.height + node.local.h + 0.15,
    region.z + node.local.z
  );
}

/** Smooth camera follow of an in-flight instruction through pipeline stages. */
export function createFollow(options: {
  arch: CpuArchitecture;
  rig: CameraRig;
  viewStyle?: ViewStyle;
}): FollowController {
  const { arch, rig } = options;
  let viewStyle: ViewStyle = options.viewStyle ?? 'floorplan';
  const target = new THREE.Vector3();
  const desired = new THREE.Vector3();
  let enabled = false;
  let coreId: number | null = null;
  let opId: number | null = null;
  let currentStage = 'fetch';

  return {
    get enabled() {
      return enabled;
    },
    set enabled(v: boolean) {
      enabled = v;
    },
    get coreId() {
      return coreId;
    },
    set coreId(v: number | null) {
      coreId = v;
    },
    get opId() {
      return opId;
    },
    set opId(v: number | null) {
      opId = v;
    },
    setEnabled(on: boolean) {
      enabled = on;
      if (!on) {
        opId = null;
        rig.setEnabled(true);
      }
    },
    setCore(id: number | null) {
      coreId = id;
      opId = null;
    },
    setViewStyle(style: ViewStyle) {
      viewStyle = style;
    },
    track(ops: InFlightOp[], id: number) {
      if (!enabled) return;
      coreId = id;
      let op = opId !== null ? ops.find((o) => o.id === opId) : undefined;
      if (!op) op = ops[0];
      if (!op) return;
      opId = op.id;
      currentStage = op.stage;
      desired.copy(nodePos(arch, stageNodeId(id, op.stage), viewStyle === 'floorplan'));
    },
    update(dt: number) {
      if (!enabled || coreId === null) return;
      target.lerp(desired, 1 - Math.exp(-4 * dt));
      if (viewStyle === 'floorplan') {
        const cam = rig.orthographic;
        const nextZoom = THREE.MathUtils.lerp(cam.zoom, 2.4, 1 - Math.exp(-2 * dt));
        rig.lookAtFloor(
          THREE.MathUtils.lerp(cam.position.x, target.x, 1 - Math.exp(-3 * dt)),
          THREE.MathUtils.lerp(cam.position.z, target.z, 1 - Math.exp(-3 * dt)),
          nextZoom
        );
      } else {
        const spherical = new THREE.Spherical(7.5, 0.85, 0.4 + coreId * 0.15);
        const eye = new THREE.Vector3().setFromSpherical(spherical).add(target);
        rig.perspective.position.lerp(eye, 1 - Math.exp(-3 * dt));
        rig.controls.target.lerp(target, 1 - Math.exp(-3 * dt));
        rig.controls.update();
      }
      void currentStage;
    }
  };
}
