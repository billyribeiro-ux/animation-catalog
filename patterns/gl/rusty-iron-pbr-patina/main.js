/**
 * Physically based (PBR) forged iron plate with procedurally synthesized rust patches,
 * cellular pitted corrosion bump & roughness maps, and exposed metallic edge wear under a
 * sweeping raking foundry light and studio IBL environment.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const MAP_SIZE = 384; // resolution of procedural PBR albedo/roughness/metalness/bump maps
const RUST_COVERAGE = 0.52; // balance between bare forged iron and rust oxide patina
const PIT_DEPTH = 0.11; // bump intensity of cellular corrosion pitting
const EDGE_WEAR = 0.88; // strength of bright bare-metal wear along plate borders and ribs
const SWEEP_SPEED = 0.78; // speed of the raking inspection light and plate turn
const PLATE_WIDTH = 3.8; // plate width in scene units
const PLATE_HEIGHT = 4.6; // plate height in scene units
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const lightEl = document.querySelector('[data-light]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#11100f');

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0.3, 9.6);

// Fast deterministic 2D value noise & cellular pit generator for procedural PBR texture maps.
const hash2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const vnoise = (x, y) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};

const fbm = (x, y, octaves = 4) => {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
};

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

const buildPbrTextures = (size) => {
  const albedoData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const metalData = new Uint8Array(size * size * 4);
  const bumpData = new Uint8Array(size * size * 4);

  for (let py = 0; py < size; py++) {
    const v = py / (size - 1);
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const idx = (py * size + px) * 4;

      // Distance to plate edges and recessed frame ridge drives authentic edge wear.
      const edgeDist = Math.min(u, 1 - u, v, 1 - v);
      const frameDist = Math.abs(edgeDist - 0.13);
      const wearNoise = fbm(u * 14 + 3.1, v * 14 + 7.4, 3);
      const borderWear =
        smoothstep(0.085, 0.008, edgeDist + (wearNoise - 0.5) * 0.048) +
        smoothstep(0.032, 0.004, frameDist + (wearNoise - 0.5) * 0.022) * 0.72;
      const edgeMask = Math.min(1, borderWear * EDGE_WEAR);

      // Multi-scale procedural rust patches with vertical rain-streak oxidation drip.
      const nMacro = fbm(u * 4.4 + 1.2, v * 5.2 + 2.7, 4);
      const nDrip = fbm(u * 13.5 + 8.1, v * 3.8 + 4.3, 3);
      const nMicro = vnoise(u * 38, v * 38);
      const rustField = nMacro * 0.68 + nDrip * 0.24 + nMicro * 0.08;
      const threshold = 1 - RUST_COVERAGE;
      const rustRaw = smoothstep(threshold - 0.14, threshold + 0.14, rustField);
      const rustMask = rustRaw * (1 - edgeMask * 0.85);

      // Pitted corrosion cavities concentrated around active rust boundaries.
      const pitCell = vnoise(u * 34 + 12.2, v * 34 + 19.7);
      const pitFine = vnoise(u * 76 + 3.7, v * 76 + 11.4);
      const pits = smoothstep(0.62, 0.86, pitCell * 0.65 + pitFine * 0.35) * (0.35 + 0.65 * rustRaw);

      // Fine horizontal mill-scale brush scratches on exposed iron.
      const scratch = vnoise(u * 10, v * 92) * 0.55 + vnoise(u * 22, v * 130) * 0.45;

      // Albedo: dark forged gunmetal iron -> layered burnt umber/orange/ochre rust -> bright worn steel.
      let r = 52 + scratch * 26;
      let g = 56 + scratch * 27;
      let b = 62 + scratch * 29;

      // Deep dark oxide crust transitioning to vivid orange-ochre powdery rust
      const brightRust = smoothstep(0.35, 0.88, nDrip * 0.6 + nMicro * 0.4);
      const rustR = 96 + brightRust * 124;
      const rustG = 34 + brightRust * 68;
      const rustB = 16 + brightRust * 26;

      r = r + (rustR - r) * rustMask;
      g = g + (rustG - g) * rustMask;
      b = b + (rustB - b) * rustMask;

      // Darken inside corrosion pits
      const pitDark = 1 - pits * 0.45;
      r *= pitDark;
      g *= pitDark;
      b *= pitDark;

      // Gleaming bright brushed steel on worn edges
      const steelR = 178 + scratch * 40;
      const steelG = 186 + scratch * 40;
      const steelB = 196 + scratch * 40;
      r = r + (steelR - r) * edgeMask;
      g = g + (steelG - g) * edgeMask;
      b = b + (steelB - b) * edgeMask;

      albedoData[idx + 0] = Math.max(0, Math.min(255, Math.round(r)));
      albedoData[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      albedoData[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      albedoData[idx + 3] = 255;

      // Roughness: glossy bare worn edges (0.18), forged iron (0.38), pitted chalky rust (0.94).
      let rough = 0.36 + (1 - scratch) * 0.12 + rustMask * 0.56 + pits * 0.16;
      rough = rough * (1 - edgeMask) + (0.16 + scratch * 0.08) * edgeMask;
      const rByte = Math.max(20, Math.min(250, Math.round(rough * 255)));
      roughData[idx + 0] = rByte;
      roughData[idx + 1] = rByte;
      roughData[idx + 2] = rByte;
      roughData[idx + 3] = 255;

      // Metalness: dielectric rust (0.04), raw iron (0.88), exposed bare edge wear (0.98).
      let metal = 0.88 * (1 - rustMask * 0.94);
      metal = metal + (0.98 - metal) * edgeMask;
      const mByte = Math.max(0, Math.min(255, Math.round(metal * 255)));
      metalData[idx + 0] = mByte;
      metalData[idx + 1] = mByte;
      metalData[idx + 2] = mByte;
      metalData[idx + 3] = 255;

      // Bump height: raised flaky rust crust minus deep pitted corrosion cavities.
      const height = Math.max(0, Math.min(1, 0.52 + rustMask * 0.18 - pits * 0.46 + (scratch - 0.5) * 0.08));
      const bByte = Math.round(height * 255);
      bumpData[idx + 0] = bByte;
      bumpData[idx + 1] = bByte;
      bumpData[idx + 2] = bByte;
      bumpData[idx + 3] = 255;
    }
  }

  const makeTex = (data, colorSpace) => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (colorSpace) tex.colorSpace = colorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: makeTex(albedoData, THREE.SRGBColorSpace),
    roughnessMap: makeTex(roughData),
    metalnessMap: makeTex(metalData),
    bumpMap: makeTex(bumpData),
  };
};

const textures = buildPbrTextures(MAP_SIZE);

const ironMat = new THREE.MeshStandardMaterial({
  map: textures.map,
  roughnessMap: textures.roughnessMap,
  metalnessMap: textures.metalnessMap,
  bumpMap: textures.bumpMap,
  bumpScale: PIT_DEPTH,
  roughness: 1.0,
  metalness: 1.0,
  envMapIntensity: 1.15,
});

// Construct heavy beveled iron plate with normalized 0..1 face UVs so edge wear hugs the bevels.
const buildBeveledPlate = (w, h, depth) => {
  const r = 0.24;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.center();

  // Remap planar XY coordinates into clean 0..1 UVs matching the plate boundary.
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const spanX = w + 0.24;
  const spanY = h + 0.24;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.max(0, Math.min(1, (pos.getX(i) + spanX * 0.5) / spanX));
    const v = Math.max(0, Math.min(1, (pos.getY(i) + spanY * 0.5) / spanY));
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
};

const plateGroup = new THREE.Group();
const mainPlate = new THREE.Mesh(buildBeveledPlate(PLATE_WIDTH, PLATE_HEIGHT, 0.26), ironMat);
plateGroup.add(mainPlate);

// Raised stamped reinforcement frame on front & back so specular edge wear catches multiple planes.
const ribGeo = new THREE.BoxGeometry(PLATE_WIDTH * 0.72, 0.14, 0.58);
const topRib = new THREE.Mesh(ribGeo, ironMat);
topRib.position.set(0, PLATE_HEIGHT * 0.34, 0);
const botRib = new THREE.Mesh(ribGeo, ironMat);
botRib.position.set(0, -PLATE_HEIGHT * 0.34, 0);
plateGroup.add(topRib, botRib);

// Worn steel corner hex bolts & washers with high metallic sheen.
const boltMat = new THREE.MeshStandardMaterial({
  color: '#9aa4ae',
  roughness: 0.28,
  metalness: 0.94,
  bumpMap: textures.bumpMap,
  bumpScale: 0.03,
});
const boltGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.66, 6);
boltGeo.rotateX(Math.PI / 2);
const washerGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.54, 18);
washerGeo.rotateX(Math.PI / 2);
[
  [-PLATE_WIDTH * 0.37, PLATE_HEIGHT * 0.39],
  [PLATE_WIDTH * 0.37, PLATE_HEIGHT * 0.39],
  [-PLATE_WIDTH * 0.37, -PLATE_HEIGHT * 0.39],
  [PLATE_WIDTH * 0.37, -PLATE_HEIGHT * 0.39],
].forEach(([bx, by]) => {
  const bolt = new THREE.Mesh(boltGeo, boltMat);
  bolt.position.set(bx, by, 0);
  const washer = new THREE.Mesh(washerGeo, ironMat);
  washer.position.set(bx, by, 0);
  plateGroup.add(bolt, washer);
});

scene.add(plateGroup);

// Sweeping warm foundry key light + cool steel rim light to dramatize pitted roughness contrast.
const keyLight = new THREE.DirectionalLight('#ffd7b0', 3.4);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#84b4e8', 2.2);
rimLight.position.set(-7, 5, -4);
scene.add(rimLight);

const warmGlow = new THREE.PointLight('#ff6b2b', 18, 22, 1.8);
warmGlow.position.set(4.5, -2.5, 4.5);
scene.add(warmGlow);

const layoutPlate = () => {
  const wide = window.innerWidth >= 900;
  plateGroup.position.set(wide ? 1.45 : 0, 0, 0);
  camera.lookAt(wide ? 0.3 : 0, 0, 0);
};
layoutPlate();

const updateScene = (sec) => {
  const phase = sec * SWEEP_SPEED;
  // Continuous sculptural pivot + sweeping grazing light so metallic wear and pitted rust shift clearly
  plateGroup.rotation.y = Math.sin(phase) * 0.56 - 0.18;
  plateGroup.rotation.x = Math.cos(phase * 0.72) * 0.22;
  plateGroup.rotation.z = Math.sin(phase * 0.45) * 0.06;

  const lightAz = phase * 1.15 + 0.55;
  keyLight.position.set(Math.cos(lightAz) * 7.5 + 1.5, 3.8 + Math.sin(lightAz * 0.7) * 2.0, Math.sin(lightAz) * 5.2 + 4.5);

  const deg = Math.round((((lightAz * 180) / Math.PI) % 360 + 360) % 360);
  lightEl.textContent = `${String(deg).padStart(3, '0')}°`;

  renderer.render(scene, camera);
};

updateScene(0);
renderer.setAnimationLoop((time) => {
  updateScene(time * 0.001);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  layoutPlate();
});
