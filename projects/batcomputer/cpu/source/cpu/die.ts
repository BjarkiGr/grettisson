import * as THREE from 'three';
import { buildArchitecture } from '../arch/model';
import { createPathways, type PathwaySystem } from '../arch/pathways';
import type { CpuArchitecture } from '../arch/types';
import type { VizMode } from '../modes/viz-mode';
import type { SimSignal } from '../sim';
import { COLORS, DIE, type ViewStyle } from '../theme';
import { createSignalViz, type SignalViz } from '../viz/signals';
import { createCircuits, type CircuitSystem } from './circuits';
import { createLabels, type LabelSystem } from './labels';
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
  labels: LabelSystem | null;
  vizMode: VizMode;
  viewStyle: ViewStyle;
  setOutline: (amount: number) => void;
  setRegionAlive: (id: string, amount: number) => void;
  setAllRegionsAlive: (amount: number) => void;
  setSelection: (nodeId: string | null, hoveredId: string | null) => void;
  applySimActivity: (nodeActivity: Record<string, number>) => void;
  applyPayloads: (nodePayload: Record<string, string>) => void;
  applySignals: (signals: SimSignal[], focusCore?: number | null) => void;
  setLabelZoom: (zoom: number) => void;
  setVizMode: (mode: VizMode) => void;
  setViewStyle: (style: ViewStyle) => void;
  dispose: () => void;
}

function roleFill(role: string): number {
  switch (role) {
    case 'l1i':
    case 'l1d':
    case 'tlb':
      return COLORS.fillCache;
    case 'alu':
    case 'agu':
    case 'fpu':
      return COLORS.fillExec;
    case 'frontend':
    case 'decode':
    case 'branch':
      return COLORS.fillFrontend;
    case 'rename':
    case 'scheduler':
    case 'rob':
      return COLORS.fillCore;
    default:
      return COLORS.fillCore;
  }
}

function regionFill(kind: RegionSpec['kind']): number {
  switch (kind) {
    case 'core': return COLORS.fillCore;
    case 'cache': return COLORS.fillCache;
    case 'uncore': return COLORS.fillMemory;
    case 'io': return COLORS.fillIo;
    case 'fabric': return COLORS.fillFabric;
    default: return COLORS.fillUncore;
  }
}

function flatBox(w: number, h: number, d: number, material: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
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

export function createDie(
  coreCount: CoreCount = getActiveCoreCount(),
  options: {
    densityScale?: number;
    labelContainer?: HTMLElement;
    viewStyle?: ViewStyle;
  } = {}
): DieSystem {
  const group = new THREE.Group();
  group.name = 'die';

  const metrics = dieMetrics(coreCount);
  const regions = buildRegions(coreCount);
  const arch = buildArchitecture(coreCount);
  const regionMeshes = new Map<string, THREE.Mesh>();
  const componentMeshes = new Map<string, THREE.Mesh>();
  const cinematicMeshes = new Map<string, THREE.Mesh>();
  const materials: THREE.Material[] = [];
  const selectionMats = new Map<string, THREE.MeshPhysicalMaterial>();
  const showCoreDetail = metrics.detail;
  let viewStyle: ViewStyle = options.viewStyle ?? 'floorplan';

  const substrateMat = siliconMaterial(COLORS.silicon, { metalness: 0.72, roughness: 0.42, clearcoat: 0.35 });
  materials.push(substrateMat);

  const cinematicSubstrate = roundedBox(metrics.width, DIE.substrateHeight, metrics.depth, 0.2, substrateMat);
  cinematicSubstrate.position.y = DIE.substrateHeight / 2;
  cinematicSubstrate.castShadow = true;
  cinematicSubstrate.receiveShadow = true;
  cinematicSubstrate.name = 'substrate-cinematic';

  const floorSubstrate = flatBox(metrics.width, DIE.floorplanSubstrate, metrics.depth, substrateMat);
  floorSubstrate.position.y = DIE.floorplanSubstrate / 2;
  floorSubstrate.receiveShadow = true;
  floorSubstrate.name = 'substrate-floorplan';

  const substrateGroup = new THREE.Group();
  substrateGroup.add(cinematicSubstrate, floorSubstrate);
  group.add(substrateGroup);

  const frameMat = siliconMaterial(COLORS.edge, { metalness: 0.85, roughness: 0.28, clearcoat: 0.5 });
  materials.push(frameMat);
  const cinematicFrame = new THREE.Mesh(
    new THREE.BoxGeometry(metrics.width + 0.28, DIE.substrateHeight * 0.5, metrics.depth + 0.28),
    frameMat
  );
  cinematicFrame.position.y = DIE.substrateHeight * 0.2;
  cinematicFrame.name = 'frame-cinematic';

  const floorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(metrics.width + 0.12, DIE.floorplanSubstrate * 0.85, metrics.depth + 0.12),
    frameMat
  );
  floorFrame.position.y = DIE.floorplanSubstrate * 0.35;
  floorFrame.name = 'frame-floorplan';
  group.add(cinematicFrame, floorFrame);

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
  pads.name = 'pads';
  group.add(pads);

  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x8a909a,
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });
  materials.push(edgeMat);

  function addRegionOutline(mesh: THREE.Mesh, opacity = 0.45): void {
    const eg = new THREE.EdgesGeometry(mesh.geometry, 12);
    const ol = new THREE.LineSegments(eg, edgeMat.clone());
    materials.push(ol.material as THREE.Material);
    (ol.material as THREE.LineBasicMaterial).opacity = opacity;
    ol.position.copy(mesh.position);
    ol.scale.copy(mesh.scale);
    ol.renderOrder = 4;
    ol.userData.floorplanOutline = true;
    group.add(ol);
  }

  for (const region of regions) {
    const mat = siliconMaterial(regionFill(region.kind), {
      metalness: region.kind === 'cache' ? 0.68 : 0.78,
      roughness: region.kind === 'cache' ? 0.38 : 0.3,
      clearcoat: 0.4
    });
    materials.push(mat);
    selectionMats.set(region.id, mat);

    const cineH = region.height;
    const floorH = DIE.floorplanTile * (region.kind === 'core' ? 1.15 : region.kind === 'fabric' ? 0.7 : 1);

    const cineMesh = roundedBox(region.w, cineH, region.d, 0.08, mat);
    cineMesh.position.set(region.x, DIE.substrateHeight + cineH / 2, region.z);
    cineMesh.castShadow = true;
    cineMesh.receiveShadow = true;
    cineMesh.name = `${region.id}-cine`;
    cineMesh.userData.region = region;
    cineMesh.userData.archNodeId = region.id;
    cineMesh.userData.presentation = 'cinematic';

    const floorMesh = flatBox(region.w, floorH, region.d, mat);
    floorMesh.position.set(region.x, DIE.floorplanSubstrate + floorH / 2, region.z);
    floorMesh.receiveShadow = true;
    floorMesh.name = region.id;
    floorMesh.userData.region = region;
    floorMesh.userData.archNodeId = region.id;
    floorMesh.userData.presentation = 'floorplan';

    mat.emissive = new THREE.Color(0x000000);
    mat.emissiveIntensity = 0;
    regionMeshes.set(region.id, floorMesh);
    componentMeshes.set(region.id, floorMesh);
    cinematicMeshes.set(region.id, cineMesh);
    group.add(cineMesh, floorMesh);
    addRegionOutline(floorMesh, region.kind === 'core' ? 0.65 : 0.4);
    cineMesh.userData.twinId = region.id;
  }

  // Named per-core component blocks
  if (showCoreDetail) {
    for (const node of arch.nodes.values()) {
      if (node.role === 'core') continue;
      if (!node.parentId && node.role !== 'frontend') {
        if (['slice', 'controller', 'fabric', 'io'].includes(node.role)) continue;
      }
      if (!node.parentId) continue;

      const region = regions.find((r) => r.id === node.regionId);
      if (!region) continue;

      const mat = siliconMaterial(roleFill(node.role), { metalness: 0.8, roughness: 0.26, clearcoat: 0.45 });
      materials.push(mat);
      selectionMats.set(node.id, mat);
      mat.emissive = new THREE.Color(0x000000);
      mat.emissiveIntensity = 0;

      const cineMesh = roundedBox(node.local.w, node.local.h, node.local.d, 0.035, mat);
      cineMesh.position.set(
        region.x + node.local.x,
        DIE.substrateHeight + region.height + node.local.h / 2 + 0.01,
        region.z + node.local.z
      );
      cineMesh.castShadow = true;
      cineMesh.name = `${node.id}-cine`;
      cineMesh.userData.archNodeId = node.id;
      cineMesh.userData.region = region;
      cineMesh.userData.presentation = 'cinematic';

      const floorH = DIE.floorplanTile * 0.85;
      const floorMesh = flatBox(node.local.w * 0.96, floorH, node.local.d * 0.96, mat);
      floorMesh.position.set(
        region.x + node.local.x,
        DIE.floorplanSubstrate + DIE.floorplanTile + floorH / 2 + 0.002,
        region.z + node.local.z
      );
      floorMesh.name = node.id;
      floorMesh.userData.archNodeId = node.id;
      floorMesh.userData.region = region;
      floorMesh.userData.presentation = 'floorplan';

      componentMeshes.set(node.id, floorMesh);
      cinematicMeshes.set(node.id, cineMesh);
      group.add(cineMesh, floorMesh);
      addRegionOutline(floorMesh, 0.35);
    }
  }

  const edgesGeo = new THREE.EdgesGeometry(cinematicSubstrate.geometry, 20);
  const outlineMat = new THREE.LineBasicMaterial({
    color: COLORS.circuit,
    transparent: true,
    opacity: 0,
    depthTest: true
  });
  materials.push(outlineMat);
  const outline = new THREE.LineSegments(edgesGeo, outlineMat);
  outline.position.copy(cinematicSubstrate.position);
  outline.scale.set(1.001, 1.05, 1.001);
  outline.name = 'outline';
  outline.renderOrder = 4;
  group.add(outline);

  const floorOutlineGeo = new THREE.EdgesGeometry(floorSubstrate.geometry, 15);
  const floorOutline = new THREE.LineSegments(floorOutlineGeo, outlineMat);
  floorOutline.position.copy(floorSubstrate.position);
  floorOutline.scale.set(1.002, 1.2, 1.002);
  floorOutline.name = 'outline-floor';
  floorOutline.renderOrder = 4;
  group.add(floorOutline);

  const circuits = createCircuits(regions, {
    coreCount,
    densityScale: options.densityScale ?? 1,
    floorplan: true
  });
  group.add(circuits.group);

  const pathways = createPathways(arch);
  group.add(pathways.group);

  const signals = createSignalViz(arch, options.labelContainer);
  group.add(signals.group);

  const labels = options.labelContainer
    ? createLabels({
        arch,
        regions,
        container: options.labelContainer,
        showDetail: showCoreDetail
      })
    : null;
  if (labels) group.add(labels.group);

  function applySelectStyle(id: string, mode: 'idle' | 'hover' | 'selected'): void {
    const mat = selectionMats.get(id);
    if (!mat) return;
    if (mode === 'selected') {
      mat.emissive.setHex(0xd8dde8);
      mat.emissiveIntensity = viewStyle === 'floorplan' ? 0.22 : 0.12;
      mat.envMapIntensity = 1.35;
    } else if (mode === 'hover') {
      mat.emissive.setHex(0xa8b0bc);
      mat.emissiveIntensity = viewStyle === 'floorplan' ? 0.12 : 0.06;
      mat.envMapIntensity = 1.2;
    } else {
      mat.emissiveIntensity = Math.min(mat.emissiveIntensity, 0.04);
    }
  }

  const restPositions = new Map<string, THREE.Vector3>();
  const cineRestPositions = new Map<string, THREE.Vector3>();
  const baseColors = new Map<string, number>();
  for (const [id, mesh] of componentMeshes) {
    restPositions.set(id, mesh.position.clone());
    const mat = mesh.material as THREE.MeshPhysicalMaterial;
    baseColors.set(id, mat.color.getHex());
  }
  for (const [id, mesh] of cinematicMeshes) {
    cineRestPositions.set(id, mesh.position.clone());
  }

  let vizMode: VizMode = 'die';
  let lastActivity: Record<string, number> = {};

  function heatColor(a: number): number {
    if (a < 0.33) return 0x3a4a5c;
    if (a < 0.66) return 0xb8895a;
    return 0xe8dcc8;
  }

  function applyExploded(amount: number): void {
    // Exploded only meaningful in cinematic; floorplan keeps flat
    const liftAmount = viewStyle === 'floorplan' ? 0 : amount;
    for (const region of regions) {
      const floor = regionMeshes.get(region.id);
      const cine = cinematicMeshes.get(region.id);
      const floorRest = restPositions.get(region.id);
      const cineRest = cineRestPositions.get(region.id);
      let lift = 0;
      if (region.kind === 'core') lift = 1.15;
      else if (region.kind === 'cache') lift = 0.55;
      else if (region.kind === 'fabric') lift = 1.6;
      else lift = 0.25;
      if (floor && floorRest) floor.position.y = floorRest.y;
      if (cine && cineRest) cine.position.y = cineRest.y + lift * liftAmount;
    }
    for (const [id, mesh] of cinematicMeshes) {
      if (regionMeshes.has(id)) continue;
      const rest = cineRestPositions.get(id);
      const node = arch.nodes.get(id);
      if (!rest || !node) continue;
      const parentLift = node.regionId.startsWith('core-') ? 1.15 : 0.55;
      mesh.position.y = rest.y + parentLift * liftAmount;
    }
    circuits.group.position.y = 0.35 * liftAmount;
    pathways.group.position.y = 0.55 * liftAmount;
    signals.group.position.y = 0.65 * liftAmount;
  }

  function applyModePresentation(): void {
    const signalEmphasis = vizMode === 'signals';
    pathways.setVisible(true);
    circuits.group.visible = vizMode !== 'signals';
    for (const mat of selectionMats.values()) {
      mat.opacity = signalEmphasis ? 0.35 : 1;
      mat.transparent = signalEmphasis;
    }
    substrateMat.opacity = signalEmphasis ? 0.4 : 1;
    substrateMat.transparent = signalEmphasis;
    applyExploded(vizMode === 'exploded' ? 1 : 0);
  }

  function applyViewPresentation(): void {
    const floor = viewStyle === 'floorplan';
    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) && !(obj instanceof THREE.LineSegments) && !(obj instanceof THREE.InstancedMesh)) {
        return;
      }
      const pres = obj.userData.presentation as string | undefined;
      if (pres === 'floorplan') obj.visible = floor;
      else if (pres === 'cinematic') obj.visible = !floor;
      if (obj.name === 'pads') obj.visible = !floor;
      if (obj.name === 'frame-cinematic') obj.visible = !floor;
      if (obj.name === 'frame-floorplan') obj.visible = floor;
      if (obj.name === 'substrate-cinematic') obj.visible = !floor;
      if (obj.name === 'substrate-floorplan') obj.visible = floor;
      if (obj.name === 'outline') obj.visible = !floor;
      if (obj.name === 'outline-floor') obj.visible = floor;
      if (obj.userData.floorplanOutline) obj.visible = floor;
    });

    // Floorplan circuit height sits just above flat tiles
    circuits.setFloorplanHeight(floor);
    pathways.setFloorplanHeight(floor);
    signals.setFloorplanHeight(floor);
    signals.setViewStyle(viewStyle);
    labels?.setViewStyle(viewStyle);
    applyModePresentation();
  }

  applyViewPresentation();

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
    labels,
    get vizMode() {
      return vizMode;
    },
    get viewStyle() {
      return viewStyle;
    },
    setOutline(amount: number) {
      const a = THREE.MathUtils.clamp(amount, 0, 1);
      outlineMat.opacity = a * 0.9;
    },
    setRegionAlive(id: string, amount: number) {
      const mesh = regionMeshes.get(id);
      if (!mesh) return;
      const mat = mesh.material as THREE.MeshPhysicalMaterial;
      const a = THREE.MathUtils.clamp(amount, 0, 1);
      if (mat.emissiveIntensity > 0.08) return;
      mat.emissive.setHex(0xb8c0cc);
      mat.emissiveIntensity = a * (viewStyle === 'floorplan' ? 0.08 : 0.035);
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
      labels?.setSelection(nodeId);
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
        mat.emissiveIntensity = a * (vizMode === 'signals' ? 0.05 : viewStyle === 'floorplan' ? 0.18 : 0.11);
        mat.envMapIntensity = THREE.MathUtils.lerp(0.75, 1.25, a);
      }
      labels?.setActivity(nodeActivity);
    },
    applyPayloads(nodePayload: Record<string, string>) {
      labels?.setPayloads(nodePayload);
    },
    applySignals(list: SimSignal[], focusCore: number | null = null) {
      signals.update(list, focusCore);
    },
    setLabelZoom(zoom: number) {
      labels?.setZoom(zoom);
      signals.setZoom(zoom);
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
    setViewStyle(style: ViewStyle) {
      viewStyle = style;
      applyViewPresentation();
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
      labels?.dispose();
    }
  };
}
