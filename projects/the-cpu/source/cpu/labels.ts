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
  setPayloads: (nodePayload: Record<string, string>) => void;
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
  obj.userData.base = text;
  return obj;
}

function setShown(obj: CSS2DObject, shown: boolean): void {
  obj.visible = shown;
  obj.element.style.display = shown ? '' : 'none';
}

/**
 * Three-level floorplan labels:
 * L1 — die regions (Core 0, L3 North, DRAM, I/O, Fabric)
 * L2 — per-core units (ALU, L1 Data, …) when zoomed or on small dies
 * L3 — live payload from the simulation snapshot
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
  const payloadTags = new Map<string, CSS2DObject>();

  const subH = DIE.floorplanSubstrate;
  const tileH = DIE.floorplanTile;

  for (const region of regions) {
    const label = makeLabel(region.shortLabel, 1, region.kind);
    const y = subH + region.height * 0.35 + 0.08;
    const vertical = region.id.endsWith('-w') || region.id.endsWith('-e');
    if (vertical) label.element.classList.add('fp-vertical');

    if (region.kind === 'core') {
      label.position.set(region.x, subH + tileH + 0.12, region.z - region.d * 0.4);
    } else if (region.id === 'l3-n' || region.id === 'mem-n') {
      label.position.set(region.x, y, region.z - region.d * 0.15);
    } else if (region.id === 'l3-s') {
      label.position.set(region.x, y, region.z - region.d * 0.72);
    } else if (region.id === 'mem-s') {
      label.position.set(region.x, y, region.z - region.d * 0.42);
    } else if (region.id === 'io-w') {
      label.position.set(region.x - region.w * 0.15, y, region.z);
    } else if (region.id === 'io-e') {
      label.position.set(region.x + region.w * 0.15, y, region.z);
    } else {
      label.position.set(region.x, y, region.z);
    }
    group.add(label);
    regionLabels.set(region.id, label);

    const payload = makeLabel('', 3, 'payload');
    payload.element.classList.add('fp-payload');
    payload.position.set(
      region.x,
      subH + tileH + 0.14,
      region.kind === 'core' ? region.z - region.d * 0.22 : region.z + (region.kind === 'cache' ? 0 : region.d * 0.22)
    );
    group.add(payload);
    payloadTags.set(region.id, payload);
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

      const tag = makeLabel('', 3, 'payload');
      tag.element.classList.add('fp-payload');
      tag.position.set(
        region.x + node.local.x,
        subH + tileH + node.local.h + 0.1,
        region.z + node.local.z + node.local.d * 0.32
      );
      group.add(tag);
      payloadTags.set(node.id, tag);
    }
  }

  let viewStyle: ViewStyle = 'floorplan';
  let zoom = 1;
  let selected: string | null = null;
  let activity: Record<string, number> = {};

  function applyLod(): void {
    const coreCount = regions.filter((r) => r.kind === 'core').length;
    const showL2 = showDetail && (zoom >= 1.4 || coreCount <= 8);
    const showUnitPayload = showDetail && (zoom >= 1.55 || coreCount <= 4);
    const selectedCore = selected?.match(/^core-\d+/)?.[0] ?? null;

    for (const [id, obj] of regionLabels) {
      setShown(obj, viewStyle === 'floorplan');
      obj.element.classList.toggle(
        'dim',
        Boolean(selected) && selected !== id && !id.startsWith(`${selected}-`) && !(selected ?? '').startsWith(id)
      );
    }
    for (const [id, obj] of componentLabels) {
      setShown(obj, viewStyle === 'floorplan' && showL2);
      obj.element.classList.toggle('selected', id === selected || Boolean(selected && id.startsWith(`${selected}-`)));
      obj.element.classList.toggle(
        'dim',
        Boolean(selected) && id !== selected && !id.startsWith(`${selected}-`) && !(selected && selected.startsWith(id))
      );
    }
    for (const [id, obj] of payloadTags) {
      const region = regions.find((r) => r.id === id);
      const hasText = Boolean(obj.element.textContent);
      let shown = viewStyle === 'floorplan' && hasText;
      if (region?.kind === 'core') shown = shown && true;
      else if (!region) {
        const live = (activity[id] ?? 0) > 0.45 || id === selected;
        const onSelectedCore = Boolean(selectedCore && id.startsWith(`${selectedCore}-`));
        shown = shown && showUnitPayload && live && onSelectedCore;
      }
      setShown(obj, shown);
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
      activity = nodeActivity;
      for (const [id, obj] of componentLabels) {
        const a = nodeActivity[id] ?? 0;
        obj.element.classList.toggle('live', a > 0.35);
      }
      for (const region of regions) {
        const a = nodeActivity[region.id] ?? 0;
        const obj = regionLabels.get(region.id);
        if (obj) obj.element.classList.toggle('live', a > 0.4);
      }
      applyLod();
    },
    setPayloads(nodePayload) {
      for (const [id, obj] of payloadTags) {
        const text = nodePayload[id] ?? '';
        if (obj.element.textContent !== text) obj.element.textContent = text;
        obj.element.classList.toggle('hot', Boolean(text));
      }
      applyLod();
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
