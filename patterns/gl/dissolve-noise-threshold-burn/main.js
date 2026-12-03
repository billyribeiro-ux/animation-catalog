/**
 * Noise-threshold dissolve with a burning edge.
 *
 * The knot's fragment shader samples a 3-octave value-noise field in object space and
 * discards every fragment below the scroll-driven threshold. Fragments in a thin band
 * above the threshold char and glow like a burn front, and a Points cloud that shares the
 * same field releases drifting embers once the front passes their seed point.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const NOISE_SCALE = 1.65; // frequency of the dissolve field on the knot
const EDGE = 0.09; // width of the glowing burn band
const CHAR_WIDTH = 0.24; // how far ahead of the edge the surface chars
const EMBERS = 420; // drifting ember particles
const TRACK_TURN = 2.6; // radians the knot turns over the full scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const dissolvedOut = document.querySelector('[data-dissolved]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0b0a');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.5, 6.4);
camera.lookAt(0, 1.0, 0);

// Shared noise GLSL: the knot and the embers must agree on the field.
const NOISE_GLSL = /* glsl */ `
  float vhash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float vnoise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(vhash(i), vhash(i + vec3(1.0, 0.0, 0.0)), u.x),
          mix(vhash(i + vec3(0.0, 1.0, 0.0)), vhash(i + vec3(1.0, 1.0, 0.0)), u.x), u.y),
      mix(mix(vhash(i + vec3(0.0, 0.0, 1.0)), vhash(i + vec3(1.0, 0.0, 1.0)), u.x),
          mix(vhash(i + vec3(0.0, 1.0, 1.0)), vhash(i + vec3(1.0, 1.0, 1.0)), u.x), u.y),
      u.z);
  }
  float burnField(vec3 p) {
    return vnoise3(p * ${NOISE_SCALE.toFixed(2)}) * 0.62
         + vnoise3(p * ${(NOISE_SCALE * 2.7).toFixed(2)} + 11.31) * 0.26
         + vnoise3(p * ${(NOISE_SCALE * 6.1).toFixed(2)} + 27.74) * 0.12;
  }
`;

const shared = { uProgress: { value: 0 } };

const knotMaterial = new THREE.ShaderMaterial({
  uniforms: shared,
  vertexShader: /* glsl */ `
    varying vec3 vObj;
    varying vec3 vN;
    varying vec3 vWp;
    void main() {
      vObj = position;
      vN = normalize(mat3(modelMatrix) * normal);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWp = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uProgress;
    varying vec3 vObj;
    varying vec3 vN;
    varying vec3 vWp;
    ${NOISE_GLSL}
    void main() {
      float n = burnField(vObj);
      float depth = n - uProgress;
      if (depth < -${EDGE.toFixed(3)}) discard;

      vec3 N = normalize(vN);
      vec3 V = normalize(cameraPosition - vWp);
      vec3 key = normalize(vec3(0.55, 0.85, 0.45));
      float dif = max(dot(N, key), 0.0);
      float fil = max(dot(N, normalize(vec3(-0.7, -0.25, 0.5))), 0.0);
      float spec = pow(max(dot(reflect(-key, N), V), 0.0), 42.0);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.6);
      vec3 col = vec3(0.088, 0.10, 0.115)
        + vec3(1.0, 0.88, 0.72) * dif * 0.85
        + vec3(0.30, 0.44, 0.62) * fil * 0.40
        + vec3(1.0, 0.72, 0.45) * spec * 0.55
        + vec3(1.0, 0.62, 0.30) * fres * 0.55;

      col *= mix(0.14, 1.0, smoothstep(0.0, ${CHAR_WIDTH.toFixed(2)}, depth));
      float burnF = 1.0 - smoothstep(0.0, ${EDGE.toFixed(3)}, depth);
      vec3 burnCol = mix(vec3(0.82, 0.22, 0.05), vec3(1.0, 0.88, 0.40), burnF);
      col += burnCol * burnF * burnF * 2.2;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.4, 200, 32), knotMaterial);
knot.position.y = 1.05;
scene.add(knot);

// Embers share the knot's transform and the same field.
const emberGeometry = new THREE.BufferGeometry();
emberGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMBERS * 3), 3));
const emberSeeds = new Float32Array(EMBERS * 4);
let seedState = 40507;
const random = () => {
  seedState = (seedState * 16807) % 2147483647;
  return seedState / 2147483647;
};
for (let i = 0; i < EMBERS * 4; i++) emberSeeds[i] = random() * 2 - 1;
emberGeometry.setAttribute('aSeed', new THREE.BufferAttribute(emberSeeds, 4));

const emberMaterial = new THREE.ShaderMaterial({
  uniforms: { uProgress: shared.uProgress, uSize: { value: 120 * (window.innerHeight / 720) } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uProgress;
    uniform float uSize;
    attribute vec4 aSeed;
    varying vec3 vCol;
    varying float vAlpha;
    ${NOISE_GLSL}
    void main() {
      vec3 p0 = normalize(aSeed.xyz) * (0.55 + 0.95 * aSeed.w * 0.5 + 0.5);
      float n = burnField(p0);
      float past = uProgress - n;
      float rel = clamp(past / 1.1, 0.0, 1.0);
      vec3 p = p0 + normalize(p0) * rel * 1.6 * (0.5 + aSeed.w * 0.5);
      p += vec3(
        sin(uProgress * 9.0 + aSeed.x * 40.0),
        sin(uProgress * 7.0 + aSeed.y * 30.0) * 0.6,
        cos(uProgress * 8.0 + aSeed.z * 35.0)
      ) * rel * 0.4;
      vAlpha = smoothstep(0.02, 0.22, past) * (1.0 - smoothstep(0.6, 1.0, rel));
      vCol = mix(vec3(1.0, 0.8, 0.35), vec3(0.65, 0.12, 0.06), rel);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = min(9.0, (1.6 + 2.2 * aSeed.w * 0.5 + 1.0) * uSize / max(0.1, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vCol;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.05, d);
      gl_FragColor = vec4(vCol * 1.6, a * a * vAlpha * 0.9);
    }
  `,
});

const embers = new THREE.Points(emberGeometry, emberMaterial);
embers.frustumCulled = false;
knot.add(embers);

// Grounding: a soft contact shadow plus a burn glow that grows with the dissolve.
function radialTexture(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(2.6, 36),
  new THREE.MeshBasicMaterial({
    map: radialTexture([[0, 'rgba(0,0,0,0.85)'], [0.55, 'rgba(0,0,0,0.4)'], [1, 'rgba(0,0,0,0)']]),
    transparent: true,
    depthWrite: false,
  })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.01;
scene.add(shadow);

const burnGlow = new THREE.Mesh(
  new THREE.CircleGeometry(3.4, 36),
  new THREE.MeshBasicMaterial({
    map: radialTexture([[0, 'rgba(255,140,50,0.55)'], [0.5, 'rgba(180,60,20,0.25)'], [1, 'rgba(0,0,0,0)']]),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  })
);
burnGlow.rotation.x = -Math.PI / 2;
burnGlow.position.y = 0.02;
scene.add(burnGlow);

function layout() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  emberMaterial.uniforms.uSize.value = 120 * (window.innerHeight / 720);
}
window.addEventListener('resize', layout);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const progress = () => {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(1, Math.max(0, window.scrollY / max));
};

renderer.setAnimationLoop(() => {
  const p = progress();
  shared.uProgress.value = p;
  knot.rotation.y = 0.6 + p * TRACK_TURN;
  knot.rotation.x = 0.45 + p * 0.35;
  burnGlow.material.opacity = smooth(0.05, 0.5, p) * (0.55 + 0.4 * p);
  const percent = Math.round(p * 100);
  readout.textContent = String(percent).padStart(3, '0');
  dissolvedOut.textContent = String(percent).padStart(3, '0') + '%';
  fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  for (const caption of captions) {
    const a = smooth(+caption.dataset.in0, +caption.dataset.in1, p) * (1 - smooth(+caption.dataset.out0, +caption.dataset.out1, p));
    caption.style.opacity = a.toFixed(3);
    caption.style.visibility = a > 0.01 ? 'visible' : 'hidden';
  }
  renderer.render(scene, camera);
});

// One synchronous frame so the first capture shows the solid knot.
renderer.render(scene, camera);
