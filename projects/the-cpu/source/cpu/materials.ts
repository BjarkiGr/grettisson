import * as THREE from 'three';
import { COLORS } from '../theme';

/** Tiny procedural grain so silicon reads as a surface, not a flat shader. */
function makeGrainNormalMap(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 118 + Math.floor(Math.random() * 28);
    img.data[i] = n;
    img.data[i + 1] = n;
    img.data[i + 2] = 255;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

const grain = makeGrainNormalMap();

export function siliconMaterial(
  color: number,
  opts: { metalness?: number; roughness?: number; clearcoat?: number } = {}
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: opts.metalness ?? 0.82,
    roughness: opts.roughness ?? 0.28,
    clearcoat: opts.clearcoat ?? 0.55,
    clearcoatRoughness: 0.32,
    reflectivity: 0.7,
    envMapIntensity: 1.15,
    normalMap: grain,
    normalScale: new THREE.Vector2(0.08, 0.08),
    flatShading: false
  });
}

export function metalPadMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: COLORS.metal,
    metalness: 0.95,
    roughness: 0.18,
    envMapIntensity: 1.35
  });
}
