import * as THREE from 'three';
import { buildArchitecture } from '../arch/model';
import { createPathways, type PathwaySystem } from '../arch/pathways';
import type { CpuArchitecture } from '../arch/types';
import type { VizMode } from '../modes/viz-mode';
import type { SimSignal } from '../sim';
import { COLORS, DIE } from '../theme';
import { createSignalViz, type SignalViz } from '../viz/signals';
import { createCircuits, type CircuitSystem } from './circuits';
import { buildRegions, dieMetrics, getActiveCoreCount, type CoreCount, type RegionSpec } from './layout';
import { metalPadMaterial, siliconMaterial } from './materials';

export interface DieSystem {
  group: THREE.Group;
  coreCount: CoreCount;
  dieWidth: number;
  dieDepth: number;
  regions: RegionSpec[];
  regionMeshes: Map<string, THREE.Mesh>;
  componentMeshes: Map<string, THREE.Mesh>;
  arch: CpuArchitecture;
  circuits: CircuitSystem;
  pathways: PathwaySystem;
  signals: SignalViz;
  vizMode: VizMode;
  setOutline: (amount: number) => void;
  setRegionAlive: (id: string, amount: number) => void;
  setAllRegionsAlive: (amount: number) => void;
  setSelection: (nodeId: string | null, hoveredId: string | null) => void;
  /** Drive emissive activity from simulation nodeActivity map. */
  applySimActivity: (nodeActivity: Record<string, number>) => void;
  applySignals: (signals: SimSignal[]) => void;
  setVizMode: (mode: VizMode) => void;
  dispose: () => void;
}

function roundedBox(
  w: number,
  h: number,
  d: number,
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d, 4, 2, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ax = Math.abs(x);
      const az = Math.abs(z);
      const edgeX = Math.max(0, ax - (w / 2 - radius));
      const edgeZ = Math.max(0, az - (d / 2 - radius));
      const drop = Math.min(radius * 0.45, Math.hypot(edgeX, edgeZ) * 0.55);
      pos.setY(i, y - drop);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

/** Photorealistic-feeling silicon die with named architectural components. */
export function createDie(
  coreCount: CoreCount = getActiveCoreCount(),
  options: { densityScale?: number } = {}
): DieSystem {
  const group = new THREE.Group();
  group.name = 'die';

  const metrics = dieMetrics(coreCount);
  const regions = buildRegions(coreCount);
  const arch = buildArchitecture(coreCount);
  const regionMeshes = new Map<string, THREE.Mesh>();
  const componentMeshes = new Map<string, THREE.Mesh>();
  const materials: THREE.Material[] = [];
  const selectionMats = new Map<string, THREE.MeshPhysicalMaterial>();
  const showCoreDetail = metrics.coreSize >= 1.8;

  const substrateMat = siliconMaterial(COLORS.silicon, { metalness: 0.78, roughness: 0.34, clearcoat: 0.48 });
  materials.push(substrateMat);
  const substrate = roundedBox(metrics.width, DIE.substrateHeight, metrics.depth, 0.2, substrateMat);
  substrate.position.y = DIE.substrateHeight / 2;
  substrate.castShadow = true;
  substrate.receiveShadow = true;
  substrate.name = 'substrate';
  group.add(substrate);

  const frameMat = siliconMaterial(COLORS.edge, { metalness: 0.9, roughness: 0.22, clearcoat: 0.65 });
  materials.push(frameMat);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(metrics.width + 0.28, DIE.substrateHeight * 0.5, metrics.depth + 0.28),
    frameMat
  );
  frame.position.y = DIE.substrateHeight * 0.2;
  frame.receiveShadow = true;
  group.add(frame);

  const padMat = metalPadMaterial();
  materials.push(padMat);
  const padGeo = new THREE.BoxGeometry(0.07, 0.028, 0.13);
  const pads = new THREE.InstancedMesh(padGeo, padMat, 180);
  const dummy = new THREE.Object3D();
  let padIndex = 0;
  const half = metrics.width / 2 + 0.04;
  for (let i = 0; i < 45; i++) {
    const t = (i / 44) * 2 - 1;
    const x = t * (metrics.width / 2 - 0.35);
    for (const [px, pz, rot] of [
      [x, -half, 0],
      [x, half, 0],
      [-half, x, Math.PI / 2],
      [half, x, Math.PI / 2]
    ] as const) {
      if (padIndex >= 180) break;
      dummy.position.set(px, DIE.substrateHeight * 0.55, pz);
      dummy.rotation.set(0, rot, 0);
      dummy.updateMatrix();
      pads.setMatrixAt(padIndex++, dummy.matrix);
    }
  }
  pads.instanceMatrix.needsUpdate = true;
  group.add(pads);

  const coreMat = siliconMaterial(COLORS.raised, { metalness: 0.8, roughness: 0.26, clearcoat: 0.6 });
  const cacheMat = siliconMaterial(0x1c1f25, { metalness: 0.74, roughness: 0.32, clearcoat: 0.45 });
  const uncoreMat = siliconMaterial(0x1a1d22, { metalness: 0.86, roughness: 0.24, clearcoat: 0.55 });
  const detailMatBase = siliconMaterial(0x262a31, { metalness: 0.84, roughness: 0.22, clearcoat: 0.5 });
  materials.push(coreMat, cacheMat, uncoreMat, detailMatBase);

  for (const region of regions) {
    const baseMat =
      region.kind === 'core' ? coreMat :
      region.kind === 'cache' ? cacheMat :
      uncoreMat;
    const mat = baseMat.clone();
    materials.push(mat);
    selectionMats.set(region.id, mat);
    const mesh = roundedBox(region.w, region.height, region.d, 0.08, mat);
    mesh.position.set(region.x, DIE.substrateHeight + region.height / 2, region.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = region.id;
    mesh.userData.region = region;
    mesh.userData.archNodeId = region.id;
    mat.emissive = new THREE.Color(0x000000);
    mat.emissiveIntensity = 0;
    regionMeshes.set(region.id, mesh);
    componentMeshes.set(region.id, mesh);
    group.add(mesh);
  }

  // Named per-core / uncore component blocks (skipped on dense dies for LOD)
  if (showCoreDetail) {
    for (const node of arch.nodes.values()) {
      if (node.role === 'core') continue; // region mesh already represents the core tile
      if (!node.parentId && node.role !== 'frontend') {
        // Region-level nodes (L3, mem, io, fabric) already have region meshes —
        // skip duplicate solids; selection uses the region mesh id.
        if (['slice', 'controller', 'fabric', 'io'].includes(node.role)) continue;
      }
      if (!node.parentId) continue;

      const region = regions.find((r) => r.id === node.regionId);
      if (!region) continue;

      const mat = detailMatBase.clone();
      materials.push(mat);
      selectionMats.set(node.id, mat);
      mat.emissive = new THREE.Color(0x000000);
      mat.emissiveIntensity = 0;

      const mesh = roundedBox(node.local.w, node.local.h, node.local.d, 0.035, mat);
      mesh.position.set(
        region.x + node.local.x,
        DIE.substrateHeight + region.height + node.local.h / 2 + 0.01,
        region.z + node.local.z
      );
      mesh.castShadow = true;
      mesh.name = node.id;
      mesh.userData.archNodeId = node.id;
      mesh.userData.region = region;
      componentMeshes.set(node.id, mesh);
      group.add(mesh);
    }
  }

  const edgesGeo = new THREE.EdgesGeometry(substrate.geometry, 20);
  const outlineMat = new THREE.LineBasicMaterial({
    color: COLORS.circuit,
    transparent: true,
    opacity: 0,
    depthTest: true
  });
  materials.push(outlineMat);
  const outline = new THREE.LineSegments(edgesGeo, outlineMat);
  outline.position.copy(substrate.position);
  outline.scale.set(1.001, 1.05, 1.001);
  outline.name = 'outline';
  outline.renderOrder = 4;
  group.add(outline);

  const regionOutlines: THREE.LineSegments[] = [];
  for (const mesh of regionMeshes.values()) {
    const eg = new THREE.EdgesGeometry(mesh.geometry, 15);
    const om = new THREE.LineBasicMaterial({
      color: 0xc8ccd4,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    materials.push(om);
    const ol = new THREE.LineSegments(eg, om);
    ol.position.copy(mesh.position);
    ol.scale.copy(mesh.scale);
    ol.renderOrder = 4;
    group.add(ol);
    regionOutlines.push(ol);
  }

  const circuits = createCircuits(regions, {
    coreCount,
    densityScale: options.densityScale ?? 1
  });
  group.add(circuits.group);

  const pathways = createPathways(arch);
  group.add(pathways.group);

  const signals = createSignalViz(arch);
  group.add(signals.group);

  function applySelectStyle(id: string, mode: 'idle' | 'hover' | 'selected'): void {
    const mat = selectionMats.get(id);
    if (!mat) return;
    if (mode === 'selected') {
      mat.emissive.setHex(0xd8dde8);
      mat.emissiveIntensity = 0.12;
      mat.envMapIntensity = 1.35;
    } else if (mode === 'hover') {
      mat.emissive.setHex(0xa8b0bc);
      mat.emissiveIntensity = 0.06;
      mat.envMapIntensity = 1.2;
    } else {
      mat.emissiveIntensity = Math.min(mat.emissiveIntensity, 0.04);
    }
  }

  const restPositions = new Map<string, THREE.Vector3>();
  const baseColors = new Map<string, number>();
  for (const [id, mesh] of componentMeshes) {
    restPositions.set(id, mesh.position.clone());
    const mat = mesh.material as THREE.MeshPhysicalMaterial;
    baseColors.set(id, mat.color.getHex());
  }
  restPositions.set('substrate', substrate.position.clone());

  let vizMode: VizMode = 'die';
  let lastActivity: Record<string, number> = {};

  function heatColor(a: number): number {
    // cool slate → amber → near-white (restrained, not neon)
    if (a < 0.33) return 0x3a4a5c;
    if (a < 0.66) return 0xb8895a;
    return 0xe8dcc8;
  }

  function applyExploded(amount: number): void {
    for (const region of regions) {
      const mesh = regionMeshes.get(region.id);
      const rest = restPositions.get(region.id);
      if (!mesh || !rest) continue;
      let lift = 0;
      if (region.kind === 'core') lift = 1.15;
      else if (region.kind === 'cache') lift = 0.55;
      else if (region.kind === 'fabric') lift = 1.6;
      else lift = 0.25;
      mesh.position.y = rest.y + lift * amount;
    }
    for (const [id, mesh] of componentMeshes) {
      if (regionMeshes.has(id)) continue;
      const rest = restPositions.get(id);
      const node = arch.nodes.get(id);
      if (!rest || !node) continue;
      const parentLift = node.regionId.startsWith('core-') ? 1.15 : 0.55;
      mesh.position.y = rest.y + parentLift * amount;
    }
    circuits.group.position.y = 0.35 * amount;
    pathways.group.position.y = 0.55 * amount;
    signals.group.position.y = 0.65 * amount;
  }

  function applyModePresentation(): void {
    const signalEmphasis = vizMode === 'signals';
    pathways.setVisible(true);
    circuits.group.visible = vizMode !== 'signals';
    // dim silicon in signal mode
    for (const mat of selectionMats.values()) {
      mat.opacity = signalEmphasis ? 0.35 : 1;
      mat.transparent = signalEmphasis;
      mat.metalness = signalEmphasis ? 0.4 : mat.metalness;
    }
    substrateMat.opacity = signalEmphasis ? 0.4 : 1;
    substrateMat.transparent = signalEmphasis;
    applyExploded(vizMode === 'exploded' ? 1 : 0);
  }

  return {
    group,
    coreCount,
    dieWidth: metrics.width,
    dieDepth: metrics.depth,
    regions,
    regionMeshes,
    componentMeshes,
    arch,
    circuits,
    pathways,
    signals,
    get vizMode() {
      return vizMode;
    },
    setOutline(amount: number) {
      const a = THREE.MathUtils.clamp(amount, 0, 1);
      outlineMat.opacity = a * 0.9;
      for (const ol of regionOutlines) {
        (ol.material as THREE.LineBasicMaterial).opacity = a * 0.35;
      }
    },
    setRegionAlive(id: string, amount: number) {
      const mesh = regionMeshes.get(id);
      if (!mesh) return;
      const mat = mesh.material as THREE.MeshPhysicalMaterial;
      const a = THREE.MathUtils.clamp(amount, 0, 1);
      // Don't clobber a strong selection highlight
      if (mat.emissiveIntensity > 0.08) return;
      mat.emissive.setHex(0xb8c0cc);
      mat.emissiveIntensity = a * 0.035;
      mat.roughness = THREE.MathUtils.lerp(0.42, 0.26, a);
      mat.envMapIntensity = THREE.MathUtils.lerp(0.7, 1.2, a);
    },
    setAllRegionsAlive(amount: number) {
      for (const id of regionMeshes.keys()) this.setRegionAlive(id, amount);
    },
    setSelection(nodeId, hoveredId) {
      for (const id of selectionMats.keys()) {
        applySelectStyle(id, 'idle');
      }
      if (hoveredId && hoveredId !== nodeId) applySelectStyle(hoveredId, 'hover');
      if (nodeId) {
        applySelectStyle(nodeId, 'selected');
        const node = arch.nodes.get(nodeId);
        if (node?.parentId) applySelectStyle(node.parentId, 'hover');
        else if (node?.role === 'core') {
          for (const childId of arch.byRegion.get(node.regionId) ?? []) {
            if (childId !== nodeId) applySelectStyle(childId, 'hover');
          }
        }
      }
    },
    applySimActivity(nodeActivity: Record<string, number>) {
      lastActivity = nodeActivity;
      for (const [id, mat] of selectionMats) {
        if (mat.emissiveIntensity > 0.08 && vizMode !== 'thermal') continue;
        const a = THREE.MathUtils.clamp(nodeActivity[id] ?? 0, 0, 1);
        if (vizMode === 'thermal') {
          mat.emissive.setHex(heatColor(a));
          mat.emissiveIntensity = 0.08 + a * 0.55;
          mat.color.setHex(heatColor(Math.max(0.15, a * 0.85)));
          mat.envMapIntensity = 0.35;
          continue;
        }
        mat.emissive.setHex(a > 0.55 ? COLORS.dataPulse : 0xb8c0cc);
        mat.emissiveIntensity = a * (vizMode === 'signals' ? 0.05 : 0.11);
        mat.envMapIntensity = THREE.MathUtils.lerp(0.75, 1.25, a);
      }
    },
    applySignals(list: SimSignal[]) {
      signals.update(list);
    },
    setVizMode(mode: VizMode) {
      vizMode = mode;
      if (mode !== 'thermal') {
        for (const [id, mat] of selectionMats) {
          const base = baseColors.get(id);
          if (base !== undefined) mat.color.setHex(base);
        }
      }
      applyModePresentation();
      this.applySimActivity(lastActivity);
    },
    dispose() {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
        }
      });
      for (const m of materials) m.dispose();
      circuits.dispose();
      pathways.dispose();
      signals.dispose();
    }
  };
}
