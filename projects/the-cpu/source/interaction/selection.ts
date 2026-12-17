import * as THREE from 'three';
import type { CpuArchitecture } from '../arch/types';
import { linksAmong, linksForNode } from '../arch/pathways';

export interface SelectionState {
  nodeId: string | null;
  regionId: string | null;
  hoveredId: string | null;
}

export interface SelectionController {
  state: SelectionState;
  pick: (clientX: number, clientY: number) => string | null;
  select: (nodeId: string | null) => void;
  hover: (nodeId: string | null) => void;
  relatedLinkIds: () => string[];
  dispose: () => void;
}

/**
 * Raycast against selectable meshes. Mesh userData.archNodeId must be set.
 */
export function createSelection(options: {
  camera: THREE.Camera;
  canvas: HTMLCanvasElement;
  root: THREE.Object3D;
  arch: CpuArchitecture;
  onChange: (state: SelectionState) => void;
}): SelectionController {
  const { camera, canvas, root, arch, onChange } = options;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const state: SelectionState = { nodeId: null, regionId: null, hoveredId: null };

  const selectable: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (obj.userData?.archNodeId && obj instanceof THREE.Mesh) {
      selectable.push(obj);
    }
  });

  function refreshSelectable(): void {
    selectable.length = 0;
    root.traverse((obj) => {
      if (obj.userData?.archNodeId && obj instanceof THREE.Mesh) {
        selectable.push(obj);
      }
    });
  }

  // Allow late mesh registration
  queueMicrotask(refreshSelectable);

  function pick(clientX: number, clientY: number): string | null {
    refreshSelectable();
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(selectable, false);
    if (!hits.length) return null;
    return (hits[0].object.userData.archNodeId as string) ?? null;
  }

  function select(nodeId: string | null): void {
    state.nodeId = nodeId;
    state.regionId = nodeId ? (arch.nodes.get(nodeId)?.regionId ?? null) : null;
    onChange({ ...state });
  }

  function hover(nodeId: string | null): void {
    if (state.hoveredId === nodeId) return;
    state.hoveredId = nodeId;
    onChange({ ...state });
  }

  function relatedLinkIds(): string[] {
    if (!state.nodeId) return [];
    const node = arch.nodes.get(state.nodeId);
    if (!node) return [];
    // Selecting a core highlights its internal graph + fabric/L3 edges
    if (node.role === 'core') {
      const kids = arch.byRegion.get(node.regionId) ?? [];
      return [...linksAmong(arch, kids), ...linksForNode(arch, node.id)];
    }
    return linksForNode(arch, state.nodeId);
  }

  return {
    state,
    pick,
    select,
    hover,
    relatedLinkIds,
    dispose() {
      selectable.length = 0;
    }
  };
}
