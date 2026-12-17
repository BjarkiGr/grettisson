import * as THREE from 'three';
import { COLORS, DIE } from '../theme';
import { buildRegions, type RegionSpec } from './layout';
import { createCircuits, type CircuitSystem } from './circuits';
import { metalPadMaterial, siliconMaterial } from './materials';

export interface DieSystem {
  group: THREE.Group;
  regions: RegionSpec[];
  regionMeshes: Map<string, THREE.Mesh>;
  circuits: CircuitSystem;
  setOutline: (amount: number) => void;
  setRegionAlive: (id: string, amount: number) => void;
  setAllRegionsAlive: (amount: number) => void;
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

/** Photorealistic-feeling silicon die with architectural tiles and circuits. */
export function createDie(): DieSystem {
  const group = new THREE.Group();
  group.name = 'die';

  const regions = buildRegions();
  const regionMeshes = new Map<string, THREE.Mesh>();
  const materials: THREE.Material[] = [];

  const substrateMat = siliconMaterial(COLORS.silicon, { metalness: 0.78, roughness: 0.34, clearcoat: 0.48 });
  materials.push(substrateMat);
  const substrate = roundedBox(DIE.width, DIE.substrateHeight, DIE.depth, 0.2, substrateMat);
  substrate.position.y = DIE.substrateHeight / 2;
  substrate.castShadow = true;
  substrate.receiveShadow = true;
  substrate.name = 'substrate';
  group.add(substrate);

  const frameMat = siliconMaterial(COLORS.edge, { metalness: 0.9, roughness: 0.22, clearcoat: 0.65 });
  materials.push(frameMat);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(DIE.width + 0.28, DIE.substrateHeight * 0.5, DIE.depth + 0.28),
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
  const half = DIE.width / 2 + 0.04;
  for (let i = 0; i < 45; i++) {
    const t = (i / 44) * 2 - 1;
    const x = t * (DIE.width / 2 - 0.35);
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
  materials.push(coreMat, cacheMat, uncoreMat);

  for (const region of regions) {
    const baseMat =
      region.kind === 'core' ? coreMat :
      region.kind === 'cache' ? cacheMat :
      uncoreMat;
    const mat = baseMat.clone();
    materials.push(mat);
    const mesh = roundedBox(region.w, region.height, region.d, 0.08, mat);
    mesh.position.set(region.x, DIE.substrateHeight + region.height / 2, region.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = region.id;
    mesh.userData.region = region;
    mat.emissive = new THREE.Color(0x000000);
    mat.emissiveIntensity = 0;
    regionMeshes.set(region.id, mesh);
    group.add(mesh);

    if (region.kind === 'core') {
      const detailMat = siliconMaterial(0x262a31, { metalness: 0.84, roughness: 0.22, clearcoat: 0.5 });
      materials.push(detailMat);
      const blocks = [
        { x: -0.7, z: -0.7, w: 1.1, d: 1.1 },
        { x: 0.75, z: -0.55, w: 1.0, d: 0.85 },
        { x: -0.55, z: 0.75, w: 0.95, d: 1.0 },
        { x: 0.7, z: 0.7, w: 1.05, d: 0.95 }
      ];
      for (const b of blocks) {
        const block = roundedBox(b.w, region.height * 0.45, b.d, 0.04, detailMat);
        block.position.set(
          region.x + b.x,
          DIE.substrateHeight + region.height + region.height * 0.2,
          region.z + b.z
        );
        block.castShadow = true;
        group.add(block);
      }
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

  const circuits = createCircuits(regions);
  group.add(circuits.group);

  return {
    group,
    regions,
    regionMeshes,
    circuits,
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
      mat.emissive.setHex(0xb8c0cc);
      mat.emissiveIntensity = a * 0.035;
      mat.roughness = THREE.MathUtils.lerp(0.42, 0.26, a);
      mat.envMapIntensity = THREE.MathUtils.lerp(0.7, 1.2, a);
    },
    setAllRegionsAlive(amount: number) {
      for (const id of regionMeshes.keys()) this.setRegionAlive(id, amount);
    },
    dispose() {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
        }
      });
      for (const m of materials) m.dispose();
      circuits.dispose();
    }
  };
}
