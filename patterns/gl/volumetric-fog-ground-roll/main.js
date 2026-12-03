/**
 * Ground fog rolling over low-poly hills. The bank is four stacked fog sheets, each a plane
 * whose fragment shader shapes scrolling fbm noise into billows; density is keyed to world
 * height so the fog thins as it climbs, and sheet colour warms toward the sun. Angled
 * additive planes from the sun direction read as crepuscular shafts through the bank.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHEETS = [
  { y: 0.8, z: -2.0, speed: -0.11, opacity: 0.85, scale: 0.15 },
  { y: 2.4, z: -8.0, speed: 0.08, opacity: 0.72, scale: 0.12 },
  { y: 4.4, z: -14.0, speed: -0.06, opacity: 0.6, scale: 0.1 },
  { y: 6.4, z: -20.0, speed: 0.045, opacity: 0.46, scale: 0.08 },
];
// ---------------------------------------------------------------------------------------------

const SHAFT_COUNT = 5;
const SUN_DIR = new THREE.Vector3(-0.55, 0.24, -0.8).normalize();
const HILL_SIZE = [74, 46];
const HILL_SEGMENTS = [100, 64];
const HILL_AMPLITUDE = 3.4;

const stage = document.querySelector('[data-stage]');
const visEl = document.querySelector('[data-vis]');
const dirEl = document.querySelector('[data-dir]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 4.8, 15);
camera.lookAt(0, 3.4, -10);

scene.add(new THREE.HemisphereLight(0x8fa0b0, 0x2c3328, 0.8));
const sunLight = new THREE.DirectionalLight(0xffc287, 2.0);
sunLight.position.copy(SUN_DIR).multiplyScalar(50);
scene.add(sunLight);

// --- Sky dome ---------------------------------------------------------------------------------
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uSunDir: { value: SUN_DIR } },
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uSunDir;
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      float dayness = smoothstep(-0.1, 0.3, uSunDir.y);
      vec3 zen = mix(vec3(0.14, 0.17, 0.24), vec3(0.3, 0.4, 0.56), dayness);
      vec3 hor = mix(vec3(0.26, 0.2, 0.18), vec3(0.78, 0.55, 0.38), dayness);
      vec3 col = mix(hor, zen, pow(clamp(d.y, 0.0, 1.0), 0.55));
      float toSun = max(dot(d, uSunDir), 0.0);
      col += vec3(1.0, 0.6, 0.3) * pow(toSun, 5.0) * 0.5;
      col += vec3(1.0, 0.82, 0.58) * pow(toSun, 60.0) * 1.1;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 16), skyMat);
sky.renderOrder = -1;
scene.add(sky);

const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(9, 24),
  new THREE.MeshBasicMaterial({ color: 0xffe8c8, transparent: true, opacity: 0.9 })
);
sunDisc.position.copy(SUN_DIR).multiplyScalar(215);
sunDisc.lookAt(0, 3, 0);
scene.add(sunDisc);

// --- Hills ------------------------------------------------------------------------------------
function hillHeight(x, z) {
  let h = 0;
  let a = 1;
  let fx = 0.05;
  let fz = 0.062;
  for (let o = 0; o < 4; o++) {
    h += a * Math.sin(x * fx * 2.1 + z * fz * 1.7 + o * 2.4) * Math.cos(z * fz * 2.3 - x * fx * 1.3 + o * 1.1);
    a *= 0.5;
    fx *= 1.9;
    fz *= 1.9;
  }
  h = 1.2 + (h * 0.5 + 0.5) * HILL_AMPLITUDE;
  h += Math.max(0, -z - 4) * 0.14;
  h += Math.max(0, Math.abs(x) - 16) * 0.12;
  return h;
}
const hillGeo = new THREE.PlaneGeometry(HILL_SIZE[0], HILL_SIZE[1], HILL_SEGMENTS[0], HILL_SEGMENTS[1]);
hillGeo.rotateX(-Math.PI / 2);
{
  const pos = hillGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, hillHeight(pos.getX(i), pos.getZ(i)));
  }
  hillGeo.computeVertexNormals();
}
const hills = new THREE.Mesh(
  hillGeo,
  new THREE.MeshStandardMaterial({ color: 0x57624a, flatShading: true, roughness: 1 })
);
scene.add(hills);

// Standing stones on the near ridge for silhouette.
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x272c27, roughness: 1, flatShading: true });
for (let i = 0; i < 6; i++) {
  const stone = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3 + (i % 3) * 1.4, 0.5), stoneMat);
  const x = -14 + i * 5.6 + Math.sin(i * 9.1) * 1.6;
  const z = -12 - Math.cos(i * 4.4) * 6;
  stone.position.set(x, hillHeight(x, z) + 1.4, z);
  stone.rotation.y = i * 0.9;
  stone.rotation.z = Math.sin(i * 7.7) * 0.08;
  scene.add(stone);
}

// --- Fog sheets -------------------------------------------------------------------------------
const NOISE_GLSL = `
  float hash12(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 q) {
    vec2 i = floor(q);
    vec2 f = fract(q);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
               mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 q) {
    float v = 0.0;
    float a = 0.5;
    for (int k = 0; k < 3; k++) { v += a * vnoise(q); q = q * 2.13 + 17.7; a *= 0.5; }
    return v;
  }
`;
const sheetUniforms = [];
SHEETS.forEach((cfg, i) => {
  const uni = {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIR },
    uSeed: { value: i * 13.7 },
    uSpeed: { value: cfg.speed },
    uOpacity: { value: cfg.opacity },
    uScale: { value: cfg.scale },
  };
  sheetUniforms.push(uni);
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vW;
      varying vec2 vUv;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uSeed;
      uniform float uSpeed;
      uniform float uOpacity;
      uniform float uScale;
      varying vec3 vW;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vW.xz * uScale;
        float drift = uTime * uSpeed;
        float n = fbm(p + vec2(drift, -drift * 0.35) + uSeed);
        n += 0.28 * fbm(p * 2.3 - vec2(drift * 1.7, 0.0) + uSeed * 2.0);
        float dens = smoothstep(0.34, 0.8, n * 0.85 + 0.18);
        vec2 e = vUv - 0.5;
        float edge = smoothstep(0.5, 0.22, abs(e.x)) * smoothstep(0.5, 0.16, abs(e.y));
        float h = clamp((vW.y - 0.2) / 7.0, 0.0, 1.0);
        float hDen = mix(1.0, 0.18, h * h);
        vec3 V = normalize(cameraPosition - vW);
        float warm = pow(max(dot(V, uSunDir), 0.0), 3.0);
        vec3 col = mix(vec3(0.6, 0.64, 0.66), vec3(1.0, 0.7, 0.4), warm);
        gl_FragColor = vec4(col, dens * edge * hDen * uOpacity);
      }
    `,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(92, 40), mat);
  sheet.position.set(0, cfg.y, cfg.z);
  sheet.renderOrder = 4 + i;
  scene.add(sheet);
});

// --- Light shafts -----------------------------------------------------------------------------
const shafts = [];
for (let i = 0; i < SHAFT_COUNT; i++) {
  const uni = {
    uTime: { value: 0 },
    uSeed: { value: i * 4.2 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      void main() {
        float across = pow(max(0.0, 1.0 - abs(vUv.x - 0.5) * 2.0), 2.0);
        float down = smoothstep(0.0, 0.3, vUv.y) * pow(vUv.y, 1.2);
        float flicker = 0.7 + 0.3 * sin(uTime * 0.35 + uSeed);
        vec3 col = mix(vec3(1.0, 0.8, 0.55), vec3(1.0, 0.92, 0.78), vUv.y);
        gl_FragColor = vec4(col, across * down * flicker * 0.3);
      }
    `,
  });
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(4.5 + (i % 3) * 2.5, 32), mat);
  const x = -20 + i * 9 + Math.sin(i * 5.3) * 3;
  shaft.position.set(x + 7, 9, -12 - i * 3.5);
  shaft.rotation.z = -0.62 + Math.sin(i * 2.1) * 0.1;
  shaft.rotation.y = 0.3;
  shaft.renderOrder = 8 + i;
  shafts.push(uni);
  scene.add(shaft);
}

// --- HUD --------------------------------------------------------------------------------------
const visEl_ = visEl;
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  for (const uni of sheetUniforms) uni.uTime.value = t;
  for (const uni of shafts) uni.uTime.value = t;
  visEl_.textContent = `${Math.floor(150 + Math.sin(t * 0.11) * 70)} m`;
  dirEl.textContent = COMPASS[Math.floor((t * 0.4) % COMPASS.length)];
  camera.position.x = Math.sin(t * 0.05) * 1.2;
  camera.lookAt(0, 3.4, -10);
  renderer.render(scene, camera);
});
renderer.render(scene, camera);
