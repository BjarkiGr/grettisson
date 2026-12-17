import * as THREE from 'three';
import { COLORS } from '../theme';

/** Controlled keynote lighting — soft key, cool fill, faint rim. No neon. */
export function createLights(scene: THREE.Scene): THREE.Group {
  const group = new THREE.Group();
  group.name = 'lights';

  const ambient = new THREE.AmbientLight(COLORS.ambientFill, 0.22);
  group.add(ambient);

  const hemi = new THREE.HemisphereLight(0xd5dbe6, 0x08090b, 0.55);
  group.add(hemi);

  const key = new THREE.DirectionalLight(0xf7f8fb, 1.55);
  key.position.set(7.5, 12.5, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 40;
  key.shadow.camera.left = -12;
  key.shadow.camera.right = 12;
  key.shadow.camera.top = 12;
  key.shadow.camera.bottom = -12;
  key.shadow.bias = -0.00015;
  key.shadow.normalBias = 0.025;
  group.add(key);

  const fill = new THREE.DirectionalLight(0xa8b4c8, 0.42);
  fill.position.set(-8, 6, -4);
  group.add(fill);

  const rim = new THREE.DirectionalLight(0xe8eef8, 0.7);
  rim.position.set(-1.5, 4, 9);
  group.add(rim);

  // soft studio softbox as rect area light (specular sheen on silicon)
  const softbox = new THREE.RectAreaLight(0xffffff, 2.2, 10, 6);
  softbox.position.set(3.5, 9, 2.5);
  softbox.lookAt(0, 0.2, 0);
  group.add(softbox);

  const bounce = new THREE.PointLight(0x7a8494, 0.35, 28, 2);
  bounce.position.set(0, -2.2, 0);
  group.add(bounce);

  scene.add(group);
  return group;
}

/** Studio environment cubemap for subtle metal reflections. */
export function createEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0a0b0e);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(30, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0xb0b8c4, side: THREE.BackSide })
  );
  const floor = new THREE.Mesh(
    new THREE.SphereGeometry(29, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x040506, side: THREE.BackSide })
  );

  const panel = (x: number, y: number, z: number, w: number, h: number, intensity: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(intensity, intensity, intensity), side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    return m;
  };

  envScene.add(
    sky,
    floor,
    panel(6, 11, 3, 14, 8, 1),
    panel(-8, 8, -2, 8, 5, 0.45),
    panel(0, 14, -6, 10, 4, 0.7)
  );

  const tex = pmrem.fromScene(envScene, 0.02).texture;
  envScene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  return tex;
}
