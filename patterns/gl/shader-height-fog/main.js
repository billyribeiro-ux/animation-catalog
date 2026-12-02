/**
 * Height-based fog.
 *
 * Every surface shares one fog model: the fog amount grows with distance and falls off
 * exponentially with altitude above the fog base, so the valley floor drowns while peaks
 * stay clear. The terrain, the instanced pines and the sky gradient are all hand-written
 * shaders in gamma space; the fog colour equals the sky horizon, so distant terrain fades
 * into the sky without a seam. A scrubbed ScrollTrigger walks the camera down the valley.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
THREE.ColorManagement.enabled = false;

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;          // seconds the camera lags behind the scroll
const FOG_DENSITY = 0.155;  // fog build-up per world unit of distance at the base
const FOG_FALLOFF = 0.8;    // fog thinning per world unit of altitude above the base
const FOG_BASE = 1.05;      // altitude of the densest fog
const FOG_COLOR = '#e9ccb0';
const SUN_DIR = [0.28, 0.2, -0.93];
const ELEVATION = 2.4;
const TREE_COUNT = 240;
const CAM_STOPS = [
  [0, 17, 17],
  [0, 4.6, 9],
  [0, 2.1, 3.6],
];
const TARGET_STOPS = [
  [0, 1.5, -6],
  [0, 2.6, -8],
  [0, 1.4, -12],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Deterministic value noise for the heightfield and the colour jitter.
function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
function fbm(x, z) {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  for (let o = 0; o < 4; o++) {
    v += amp * vnoise(x * f, z * f);
    amp *= 0.5;
    f *= 2.03;
  }
  return v;
}
function terrainH(x, z) {
  const side = Math.min(1, Math.abs(x) / 15);
  const valley = 0.1 + 0.9 * side * side;
  const rolling = Math.max(0, fbm(x * 0.055 + 3.7, z * 0.055 + 9.1) - 0.32) * 2.6;
  const mounts = Math.max(0, fbm(x * 0.02 + 1.2, z * 0.02 + 5.5) - 0.5) * 7.0;
  return (rolling + mounts) * valley * ELEVATION;
}

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(new THREE.Color(FOG_COLOR), 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 260);

// Shared fog uniforms; the fog colour equals the sky horizon so far terrain has no seam.
const fogUniforms = {
  uFogColor: { value: new THREE.Color(FOG_COLOR) },
  uDensity: { value: FOG_DENSITY },
  uFalloff: { value: FOG_FALLOFF },
  uBase: { value: FOG_BASE },
  uSunDir: { value: new THREE.Vector3(...SUN_DIR).normalize() },
};

const surfaceVertex = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vAlbedo;
  varying vec3 vNorm;
  varying vec3 vWorld;
  void main() {
    #ifdef USE_INSTANCING
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    #else
      vec4 w = modelMatrix * vec4(position, 1.0);
      vNorm = normalize(mat3(modelMatrix) * normal);
    #endif
    vWorld = w.xyz;
    #ifdef USE_COLOR
      vAlbedo = color;
    #else
      vAlbedo = uColor;
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const surfaceFragment = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uFogColor;
  uniform float uDensity;
  uniform float uFalloff;
  uniform float uBase;
  varying vec3 vAlbedo;
  varying vec3 vNorm;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNorm);
    float diff = max(dot(n, uSunDir), 0.0);
    vec3 col = vAlbedo * (0.34 + 0.78 * diff) + vec3(0.07, 0.075, 0.09);
    float dist = distance(vWorld, cameraPosition);
    float heightFall = exp(-max(0.0, vWorld.y - uBase) * uFalloff);
    float fog = clamp(1.0 - exp(-uDensity * dist * heightFall), 0.0, 1.0);
    gl_FragColor = vec4(mix(col, uFogColor, fog), 1.0);
  }
`;

// Terrain: a valley heightfield with height-tinted vertex colours.
const SIZE = 60;
const SEG = 128;
const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
geo.rotateX(-Math.PI / 2);
const pos = geo.attributes.position;
const colors = new Float32Array(pos.count * 3);
const cMoss = new THREE.Color('#3d4a37');
const cSlope = new THREE.Color('#5c6b4d');
const cRock = new THREE.Color('#7a7266');
const cSnow = new THREE.Color('#e8ecef');
const tmp = new THREE.Color();
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i);
  const z = pos.getZ(i);
  const h = terrainH(x, z);
  pos.setY(i, h);
  const jitter = h + (fbm(x * 0.35 + 21, z * 0.35 + 13) - 0.5) * 0.9;
  if (jitter < 0.5) tmp.copy(cMoss);
  else if (jitter < 2) tmp.lerpColors(cMoss, cSlope, (jitter - 0.5) / 1.5);
  else if (jitter < 4.5) tmp.lerpColors(cSlope, cRock, (jitter - 2) / 2.5);
  else tmp.lerpColors(cRock, cSnow, Math.min(1, (jitter - 4.5) / 2.5));
  colors[i * 3] = tmp.r;
  colors[i * 3 + 1] = tmp.g;
  colors[i * 3 + 2] = tmp.b;
}
geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
geo.computeVertexNormals();
const terrainMat = new THREE.ShaderMaterial({
  vertexColors: true,
  uniforms: { ...fogUniforms, uColor: { value: new THREE.Color('#ffffff') } },
  vertexShader: surfaceVertex,
  fragmentShader: surfaceFragment,
});
const terrain = new THREE.Mesh(geo, terrainMat);
scene.add(terrain);

// Pines scattered on the valley shoulders, sharing the same fog model.
let seed = 19;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const treeGeo = new THREE.ConeGeometry(0.35, 1.7, 6);
const treeMat = new THREE.ShaderMaterial({
  uniforms: { ...fogUniforms, uColor: { value: new THREE.Color('#1c2a22') } },
  vertexShader: surfaceVertex,
  fragmentShader: surfaceFragment,
});
const trees = new THREE.InstancedMesh(treeGeo, treeMat, TREE_COUNT);
const dummy = new THREE.Object3D();
let placed = 0;
while (placed < TREE_COUNT) {
  const x = (random() - 0.5) * 46;
  const z = (random() - 0.5) * 46;
  const h = terrainH(x, z);
  if (h < 0.4 || h > 5.2) continue;
  const s = 0.7 + random() * 1.1;
  dummy.position.set(x, h + 0.75 * s - 0.15, z);
  dummy.scale.set(s, s * (0.85 + random() * 0.5), s);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  trees.setMatrixAt(placed, dummy.matrix);
  placed++;
}
trees.frustumCulled = false;
scene.add(trees);

// Sky dome: gradient from the fog colour at the horizon to a cold zenith, with a low sun.
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uZenith: { value: new THREE.Color('#31435e') },
    uHorizon: { value: new THREE.Color(FOG_COLOR) },
    uSunDir: { value: new THREE.Vector3(...SUN_DIR).normalize() },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform vec3 uSunDir;
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      float h = clamp(d.y, 0.0, 1.0);
      vec3 col = mix(uHorizon, uZenith, pow(h, 0.8));
      float sun = pow(max(dot(d, uSunDir), 0.0), 22.0);
      col += vec3(1.0, 0.72, 0.45) * sun * 0.6;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(75, 32, 16), skyMat);
sky.renderOrder = -2;
scene.add(sky);

// Low sun disc, drawn behind the terrain silhouettes.
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 128;
glowCanvas.height = 128;
const g2 = glowCanvas.getContext('2d');
const grad = g2.createRadialGradient(64, 64, 4, 64, 64, 64);
grad.addColorStop(0, 'rgba(255, 224, 180, 1)');
grad.addColorStop(0.25, 'rgba(255, 190, 130, 0.55)');
grad.addColorStop(1, 'rgba(255, 170, 110, 0)');
g2.fillStyle = grad;
g2.fillRect(0, 0, 128, 128);
const sun = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(glowCanvas),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  })
);
sun.scale.setScalar(30);
sun.position.set(14, 9, -55);
scene.add(sun);

// Scroll scrubs one progress value; the camera and its target ride Catmull-Rom splines.
const state = { progress: 0 };
const camPath = new THREE.CatmullRomCurve3(CAM_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const dwell = (p, stops) => {
  const s = p * (stops - 1);
  const i = Math.min(stops - 2, Math.floor(s));
  const l = s - i;
  return (i + l * l * (3 - 2 * l)) / (stops - 1);
};

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

const camPos = new THREE.Vector3();
const tgtPos = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const p = dwell(state.progress, 3);
  camPath.getPointAt(p, camPos);
  targetPath.getPointAt(p, tgtPos);
  camera.position.copy(camPos);
  camera.lookAt(tgtPos);
  sun.material.opacity = 0.9 - 0.55 * p;
  const dist = camPos.distanceTo(tgtPos);
  const heightFall = Math.exp(-Math.max(0, camPos.y - FOG_BASE) * FOG_FALLOFF);
  const fogHere = Math.min(1, 1 - Math.exp(-FOG_DENSITY * dist * heightFall));
  readout.textContent = 'ALT ' + camPos.y.toFixed(1) + ' M · FOG ' + Math.round(fogHere * 100) + '%';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
