import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { shortLabelFor } from '../arch/model';
import type { CpuArchitecture } from '../arch/types';
import type { ViewStyle } from '../theme';
import { DIE } from '../theme';
import type { RegionSpec } from './layout';

export type LabelLevel = 1 | 2 | 3;

export interface LabelSystem {
  group: THREE.Group;
  renderer: CSS2DRenderer;
  setViewStyle: (style: ViewStyle) => void;
  /** Drive LOD from orthographic zoom (1 = fit-to-die). */
  setZoom: (zoom: number) => void;
  setActivity: (nodeActivity: Record<string, number>) => void;
  setSelection: (nodeId: string | null) => void;
  render: (scene: THREE.Scene, camera: THREE.Camera) => void;
  setSize: (w: number, h: number) => void;
  dispose: () => void;
}

function makeLabel(text: string, level: LabelLevel, kind: string): CSS2DObject {
  const el = document.createElement('div');
  el.className = `fp-label fp-label-l${level} fp-kind-${kind}`;
  el.textContent = text;
  const obj = new CSS2DObject(el);
  obj.userData.level = level;
  obj.userData.kind = kind;
  return obj;
}

/**
 * Three-level floorplan labels:
 * L1 — die regions (cores, L3, MEM, I/O, fabric)
 * L2 — per-core units (ALU, L1D, …) when zoomed or on small dies
 * L3 — live activity ticks on hot blocks
 */
export function createLabels(options: {
  arch: CpuArchitecture;
  regions: RegionSpec[];
  container: HTMLElement;
  showDetail: boolean;
}): LabelSystem {
  const { arch, regions, container, showDetail } = options;
  const group = new THREE.Group();
  group.name = 'floorplan-labels';

  const renderer = new CSS2DRenderer();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.domElement.className = 'fp-label-layer';
  renderer.domElement.style.position = 'absolute';
  renderer.domElement.style.inset = '0';
  renderer.domElement.style.pointerEvents = 'none';
  renderer.domElement.style.zIndex = '1';
  container.appendChild(renderer.domElement);

  const regionLabels = new Map<string, CSS2DObject>();
  const componentLabels = new Map<string, CSS2DObject>();
  const activityDots = new Map<string, CSS2DObject>();

  const subH = DIE.floorplanSubstrate;
  const tileH = DIE.floorplanTile;

  for (const region of regions) {
    const label = makeLabel(region.shortLabel, 1, region.kind);
    label.position.set(region.x, subH + region.height * 0.35 + 0.08, region.z - region.d * 0.38);
    group.add(label);
    regionLabels.set(region.id, label);

    if (region.kind === 'core') {
      // Core index sits top-left of the tile
      const coreTag = makeLabel(region.label, 1, 'core-title');
      coreTag.position.set(
        region.x - region.w * 0.38,
        subH + tileH + 0.12,
        region.z - region.d * 0.42
      );
      group.add(coreTag);
      regionLabels.set(`${region.id}-title`, coreTag);
    }
  }

  if (showDetail) {
    for (const node of arch.nodes.values()) {
      if (!node.parentId) continue;
      const region = regions.find((r) => r.id === node.regionId);
      if (!region) continue;
      const short = shortLabelFor(node);
      const label = makeLabel(short, 2, node.role);
      label.position.set(
        region.x + node.local.x,
        subH + tileH + node.local.h + 0.06,
        region.z + node.local.z
      );
      group.add(label);
      componentLabels.set(node.id, label);

      const dot = makeLabel('', 3, 'activity');
      dot.element.classList.add('fp-activity');
      dot.position.set(
        region.x + node.local.x + node.local.w * 0.32,
        subH + tileH + node.local.h + 0.08,
        region.z + node.local.z - node.local.d * 0.32
      );
      group.add(dot);
      activityDots.set(node.id, dot);
    }
  }

  let viewStyle: ViewStyle = 'floorplan';
  let zoom = 1;
  let selected: string | null = null;

  function applyLod(): void {
    const showL1 = true;
    const showL2 = showDetail && (zoom >= 1.15 || regions.filter((r) => r.kind === 'core').length <= 8);
    const showL3 = showDetail && zoom >= 1.55;

    for (const [id, obj] of regionLabels) {
      const hideTitleDup = id.endsWith('-title') && zoom >= 1.5 && showL2;
      obj.visible = viewStyle === 'floorplan' && showL1 && !hideTitleDup;
      obj.element.classList.toggle('dim', Boolean(selected) && !id.startsWith(selected ?? '') && selected !== id.replace(/-title$/, ''));
    }
    for (const [id, obj] of componentLabels) {
      obj.visible = viewStyle === 'floorplan' && showL2;
      obj.element.classList.toggle('selected', id === selected || id.startsWith(`${selected}-`));
      obj.element.classList.toggle('dim', Boolean(selected) && id !== selected && !id.startsWith(`${selected}-`) && !(selected && id.startsWith(selected)));
    }
    for (const obj of activityDots.values()) {
      obj.visible = viewStyle === 'floorplan' && showL3;
    }
  }

  applyLod();

  return {
    group,
    renderer,
    setViewStyle(style) {
      viewStyle = style;
      renderer.domElement.style.display = style === 'floorplan' ? 'block' : 'none';
      applyLod();
    },
    setZoom(z) {
      zoom = z;
      applyLod();
    },
    setActivity(nodeActivity) {
      for (const [id, obj] of activityDots) {
        const a = nodeActivity[id] ?? 0;
        obj.element.style.opacity = String(0.15 + Math.min(1, a) * 0.85);
        obj.element.classList.toggle('hot', a > 0.45);
      }
      for (const [id, obj] of componentLabels) {
        const a = nodeActivity[id] ?? 0;
        obj.element.classList.toggle('live', a > 0.35);
      }
      for (const region of regions) {
        const a = nodeActivity[region.id] ?? 0;
        const obj = regionLabels.get(region.id);
        if (obj) obj.element.classList.toggle('live', a > 0.4);
      }
    },
    setSelection(nodeId) {
      selected = nodeId;
      applyLod();
    },
    render(scene, camera) {
      if (viewStyle !== 'floorplan') return;
      renderer.render(scene, camera);
    },
    setSize(w, h) {
      renderer.setSize(w, h);
    },
    dispose() {
      renderer.domElement.remove();
      group.clear();
    }
  };
}
