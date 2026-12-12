/**
 * Heliostat field. Every mirror is one instance of a single instanced-buffer plane; the
 * per-panel tracking tilt, the glint as each row catches the sun and the manual fog are
 * all computed in the vertex and fragment shaders from one eased scroll progress, so the
 * whole ten-thousand-panel field is a pure function of the scroll.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 6;         // how fast eased progress chases the raw scroll position
const FIELD_COLS = 200;   // columns of heliostats west to east
const FIELD_ROWS = 44;    // rows of heliostats north to south
const FIELD_STEP = 1.15;  // spacing between heliostats
const WAVE_SPEED = 1.6;   // how far the tracking wave has swept per unit of progress
const GLARE_AT = [0.3, 0.95];  // progress window over which the receiver glare builds
const STEAM_AT = [0.55, 0.92]; // progress window over which the steam plume bleeds
const TOWER_AT = [0, 10]; // tower base position x, z
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('.stage');
const trackPctEl = document.querySelector('[data-track-pct]');
const tempEl = document.querySelector('[data-temp]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e4dcc8');
scene.fog = new THREE.Fog('#e4dcc8', 55, 240);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 420);

scene.add(new THREE.HemisphereLight(0xdfe8ee, 0xb28a5e, 0.55));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
sun.position.set(-70, 110, 90);
scene.add(sun);

// --- ground and tower --------------------------------------------------------------------------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(520, 520),
  new THREE.MeshStandardMaterial({ color: 0xc29a6a, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const concrete = new THREE.MeshStandardMaterial({ color: 0x98a0a4, roughness: 0.75 });
const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 26, 20), concrete);
tower.position.set(TOWER_AT[0], 13, TOWER_AT[1]);
scene.add(tower);
const catwalk = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.3, 20), concrete);
catwalk.position.set(TOWER_AT[0], 23, TOWER_AT[1]);
scene.add(catwalk);
const recv = new THREE.Group();
recv.position.set(TOWER_AT[0], 0, TOWER_AT[1]);
recv.rotation.y = 0.4;
scene.add(recv);
const receiverMat = new THREE.MeshStandardMaterial({ color: 0x232629, roughness: 0.6, metalness: 0.4 });
const receiverBox = new THREE.Mesh(new THREE.BoxGeometry(5, 6.5, 1), receiverMat);
receiverBox.position.set(0, 19.5, 2.2);
recv.add(receiverBox);
const panelMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
const receiverPanel = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.8), panelMat);
receiverPanel.position.set(0, 19.5, 2.73);
recv.add(receiverPanel);

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,252,240,1)');
  grad.addColorStop(0.25, 'rgba(255,240,200,0.65)');
  grad.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const glareTex = glowTexture();
const glare = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glareTex, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false,
}));
const glareHalo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glareTex, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false,
}));
scene.add(glare, glareHalo);

// --- steam -------------------------------------------------------------------------------------
const steamUniforms = { uSteam: { value: 0 }, uProgress: { value: 0 } };
for (const ry of [0, Math.PI / 2]) {
  const steam = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 10),
    new THREE.ShaderMaterial({
      uniforms: steamUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uSteam;
        uniform float uProgress;
        varying vec2 vUv;
        float hash21(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          return 0.58 * vnoise(p) + 0.3 * vnoise(p * 2.7 + 1.3) + 0.12 * vnoise(p * 6.1 + 4.2);
        }
        void main() {
          float rise = uProgress * 5.0;
          float n = fbm(vec2(vUv.x * 3.0, vUv.y * 2.4 - rise));
          float body = smoothstep(0.38, 0.78, n + (1.0 - vUv.y) * 0.4);
          float a = body * smoothstep(0.06, 0.3, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y)) * uSteam;
          vec3 col = mix(vec3(0.94, 0.94, 0.96), vec3(1.0), body);
          gl_FragColor = vec4(col, a * 0.75);
        }
      `,
    })
  );
  steam.position.set(TOWER_AT[0], 29, TOWER_AT[1]);
  steam.rotation.y = ry;
  scene.add(steam);
}

// --- the field ---------------------------------------------------------------------------------
const base = new THREE.PlaneGeometry(0.92, 0.68);
base.rotateX(-Math.PI / 2);
const geo = new THREE.InstancedBufferGeometry();
geo.index = base.index;
geo.attributes.position = base.attributes.position;
geo.attributes.uv = base.attributes.uv;

const cols = FIELD_COLS;
const rows = FIELD_ROWS;
const count = cols * rows;
const offsets = new Float32Array(count * 3);
const data = new Float32Array(count * 2);
let n = 0;
let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let iz = 0; iz < rows; iz++) {
  for (let ix = 0; ix < cols; ix++) {
    const x = (ix - (cols - 1) / 2) * FIELD_STEP + (rand() - 0.5) * 0.2;
    const z = -10 + iz * FIELD_STEP + (rand() - 0.5) * 0.2;
    const dx = x - TOWER_AT[0];
    const dz = z - TOWER_AT[1];
    if (Math.abs(dx) < 3.2 && dz > -1 && dz < 9) continue; // keep the tower pad clear
    offsets[n * 3] = x;
    offsets[n * 3 + 1] = 0.75;
    offsets[n * 3 + 2] = z;
    data[n * 2] = rand() * Math.PI * 2;
    data[n * 2 + 1] = Math.sqrt(dx * dx + dz * dz);
    n++;
  }
}
geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
geo.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 2));
geo.instanceCount = n;

const fieldUniforms = {
  uProgress: { value: 0 },
  uFog: { value: new THREE.Color('#e4dcc8') },
  uFogN: { value: 55 },
  uFogF: { value: 240 },
};
const field = new THREE.Mesh(geo, new THREE.ShaderMaterial({
  uniforms: fieldUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    uniform float uProgress;
    attribute vec3 aOffset;
    attribute vec2 aData;
    varying vec2 vUv;
    varying float vWave;
    varying float vPhase;
    varying float vDist;
    void main() {
      vUv = uv;
      vPhase = aData.x;
      float wave = smoothstep(0.0, 0.24, uProgress * ${WAVE_SPEED.toFixed(2)} - aData.y * 0.0105);
      vWave = wave;
      float aim = 0.62 + 0.3 * sin(aData.y * 0.07 + aData.x * 3.1);
      float a = aim * wave;
      vec3 p = position;
      float ca = cos(a);
      float sa = sin(a);
      p = vec3(p.x, p.y * ca - p.z * sa, p.y * sa + p.z * ca);
      float yaw = sin(aData.x * 1.7) * 0.35;
      float cy = cos(yaw);
      float sy = sin(yaw);
      p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
      vec3 world = p + aOffset;
      vec4 mv = modelViewMatrix * vec4(world, 1.0);
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uFog;
    uniform float uFogN;
    uniform float uFogF;
    varying vec2 vUv;
    varying float vWave;
    varying float vPhase;
    varying float vDist;
    void main() {
      float edge = 0.72 + 0.28
        * smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x)
        * smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
      vec3 flatCol = vec3(0.56, 0.63, 0.72);
      vec3 hotCol = vec3(1.4, 1.22, 0.92);
      float glint = 0.72 + 0.28 * sin(vPhase * 17.0 + vWave * 40.0);
      vec3 col = mix(flatCol, hotCol * glint, vWave) * edge;
      col = mix(col, uFog, smoothstep(uFogN, uFogF, vDist));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
}));
field.frustumCulled = false;
scene.add(field);

// --- scroll progress ----------------------------------------------------------------------------
const track = document.querySelector('[data-track]');
const state = { target: 0, value: 0 };
function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  state.target = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function apply(p) {
  fieldUniforms.uProgress.value = p;
  steamUniforms.uProgress.value = p;
  const glareAmt = smoothstep(GLARE_AT[0], GLARE_AT[1], p);
  const steamAmt = smoothstep(STEAM_AT[0], STEAM_AT[1], p);
  steamUniforms.uSteam.value = steamAmt;

  const glareY = 15.5 + 6.5 * smoothstep(0.2, 1.0, p);
  glare.position.set(TOWER_AT[0] + 1.07, glareY, TOWER_AT[1] + 2.55);
  glare.scale.setScalar(2.4 + 7.5 * glareAmt);
  glare.material.opacity = 0.9 * glareAmt;
  glareHalo.position.copy(glare.position);
  glareHalo.scale.setScalar(glare.scale.x * 2.4);
  glareHalo.material.opacity = 0.32 * glareAmt;
  const panelGlow = Math.min(1, glareAmt * 1.15);
  panelMat.color.setRGB(0.07 + 0.93 * panelGlow, 0.07 + 0.9 * panelGlow, 0.08 + 0.85 * panelGlow);

  camera.position.set(10 - 4 * p, 6 + 1.5 * p, 46 - 2 * p);
  camera.lookAt(0, 12, 8);

  const swept = Math.min(1, Math.max(0, (p * WAVE_SPEED - 0.24) / 0.0105 / 125));
  const pct = String(Math.round(swept * 100)).padStart(3, '0') + '%';
  if (trackPctEl.textContent !== pct) trackPctEl.textContent = pct;
  const temp = `${Math.round(285 + 1880 * glareAmt)}°C`;
  if (tempEl.textContent !== temp) tempEl.textContent = temp;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.value += (state.target - state.value) * (1 - Math.exp(-SMOOTH * dt));
  if (Math.abs(state.target - state.value) < 0.0004) state.value = state.target;
  apply(state.value);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
apply(0);
renderer.render(scene, camera);
requestAnimationFrame(frame);
