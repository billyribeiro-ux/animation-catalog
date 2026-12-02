/**
 * A field of airfield lights blinking in sequence: edge studs shimmer down the runway in a
 * travelling wave, a rabbit of strobes sweeps the centerline from far to near, and the
 * taxiway dots twinkle on phases of their own. One additive point cloud; every pulse is
 * computed in the shader from the clock, so the sequence loops without state.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const EDGE_STEP = 1.25;   // world units between edge studs along the runway
const EDGE_FROM = -17;    // far end of the edge rows
const EDGE_TO = 11;       // near end
const EDGE_X = 2.3;       // half the runway width
const RABBIT_COUNT = 15;  // strobes on the centerline
const RABBIT_FROM = -21;  // where the sweep starts, far down the field
const RABBIT_TO = 12;     // where it ends, at the camera
const RABBIT_HZ = 0.22;   // sweeps per second
const WAVE_SPEED = 1.05;  // radians per second of the edge-light wave
const DOTS = 520;         // taxiway dots twinkling around the runway
const DRIFT = 0.5;        // camera sway amplitude, world units
const FOV = 52;
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rabbitOut = document.querySelector('[data-rabbit]');
const clockOut = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070910');
scene.fog = new THREE.Fog('#070910', 16, 46);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 2.5, 12);

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const positions = [];
const kinds = [];
const seeds = [];
const sizes = [];
const colors = [];
const tint = new THREE.Color();
const put = (x, y, z, kind, size, hex) => {
  tint.set(hex);
  positions.push(x, y, z);
  kinds.push(kind);
  seeds.push(kind === 0 ? 0 : random() * 10);
  sizes.push(size);
  colors.push(tint.r, tint.g, tint.b);
};

for (let z = EDGE_FROM; z <= EDGE_TO + 0.001; z += EDGE_STEP) {
  put(-EDGE_X, 0.1, z, 0, 0.17, '#ffe3b0');
  put(EDGE_X, 0.1, z, 0, 0.17, '#ffe3b0');
}
for (let i = 0; i < RABBIT_COUNT; i++) {
  const z = RABBIT_FROM + (i / (RABBIT_COUNT - 1)) * (RABBIT_TO - RABBIT_FROM);
  put(0, 0.12, z, 1, 0.22, '#fff3d8');
}
for (let i = 0; i < DOTS; i++) {
  const side = random() < 0.5 ? -1 : 1;
  put(side * (4.5 + random() * 21), 0.08, -20 + random() * 34, 2, 0.08 + random() * 0.05, random() < 0.14 ? '#ffb45c' : '#4f7dff');
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
geometry.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 1));
geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uHead: { value: RABBIT_FROM },
    uScale: { value: 1 },
    uWaveSpeed: { value: WAVE_SPEED },
  },
  vertexShader: `
    attribute float aKind;
    attribute float aSeed;
    attribute float aSize;
    attribute vec3 aColor;
    uniform float uTime;
    uniform float uHead;
    uniform float uScale;
    uniform float uWaveSpeed;
    varying vec3 vColor;
    varying float vBright;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float b;
      if (aKind < 0.5) {
        b = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * uWaveSpeed - position.z * 0.34), 4.0);
      } else if (aKind < 1.5) {
        float d = position.z - uHead;
        b = exp(-d * d * 1.4) * 3.4 + 0.05;
      } else {
        b = 0.14 + 0.86 * pow(max(0.0, sin(uTime * (0.45 + aSeed * 0.35) + aSeed * 43.0)), 8.0);
      }
      vColor = aColor;
      vBright = b;
      gl_PointSize = max(1.0, aSize * (1.0 + b * 0.9) * uScale / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying float vBright;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float core = exp(-d * d * 9.0);
      float halo = exp(-d * d * 2.4) * 0.4;
      float a = (core + halo) * min(vBright, 1.6);
      if (a < 0.02) discard;
      gl_FragColor = vec4(vColor * (core * 1.7 + halo), a);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
scene.add(new THREE.Points(geometry, material));

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(170, 130),
  new THREE.MeshStandardMaterial({ color: '#0b0d13', roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const pavement = new THREE.Mesh(
  new THREE.PlaneGeometry(6.4, 36),
  new THREE.MeshStandardMaterial({ color: '#141821', roughness: 0.85 })
);
pavement.rotation.x = -Math.PI / 2;
pavement.position.set(0, 0.02, -3);
scene.add(pavement);
scene.add(new THREE.HemisphereLight('#2a3450', '#05060a', 0.7));

const setPointScale = () => {
  material.uniforms.uScale.value = (renderer.domElement.height * 0.5) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
};
setPointScale();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const cycle = (t * RABBIT_HZ) % 1;
  material.uniforms.uTime.value = t;
  material.uniforms.uHead.value = RABBIT_FROM + cycle * (RABBIT_TO - RABBIT_FROM);
  camera.position.x = Math.sin(t * 0.1) * DRIFT;
  camera.position.y = 2.5 + Math.sin(t * 0.07) * 0.12;
  camera.lookAt(0, 0.2, -8);
  rabbitOut.textContent = `${String(Math.floor(cycle * RABBIT_COUNT) + 1).padStart(2, '0')} / ${RABBIT_COUNT}`;
  const s = Math.floor(t);
  clockOut.textContent = `${String(Math.floor(s / 3600) % 24).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setPointScale();
});
