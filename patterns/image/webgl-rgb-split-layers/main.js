/**
 * Static RGB split layers drifting apart.
 *
 * A single photograph is decomposed into independent red, green and blue plates in a single
 * fragment pass. Each plate drifts along its own vector and slight rotation, composited
 * additively over a dark print-studio field so the overlapping interior reconstructs full
 * color while the drifting edges isolate primary channels and CMY overlaps.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/abstract-02.jpg';
const CYCLE_SECONDS = 5.2; // full drift-out and return period
const MAX_OFFSET_PX = 86; // peak separation distance in CSS pixels
const MAX_TILT_RAD = 0.055; // peak per-plate angular shear in radians
const BASE_FRINGE = 0.05; // minimum separation fraction at registration
const POINTER_PARALLAX = 26; // extra pixel shift from pointer movement
const PLATE_WIDTH_RATIO = 0.48; // fraction of viewport width occupied by the framed plate
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readR = document.querySelector('[data-r]');
const readG = document.querySelector('[data-g]');
const readB = document.querySelector('[data-b]');
const readSep = document.querySelector('[data-sep]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const placeholder = new THREE.DataTexture(new Uint8Array([10, 11, 14, 255]), 1, 1);
placeholder.needsUpdate = true;

const uniforms = {
  uTex: { value: placeholder },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgSize: { value: new THREE.Vector2(1600, 1000) },
  uOffsetR: { value: new THREE.Vector2(0, 0) },
  uOffsetG: { value: new THREE.Vector2(0, 0) },
  uOffsetB: { value: new THREE.Vector2(0, 0) },
  uRot: { value: new THREE.Vector3(0, 0, 0) },
  uCenter: { value: new THREE.Vector2(0.65, 0.5) },
  uPlateSize: { value: new THREE.Vector2(620, 400) },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform vec2 uImgSize;
  uniform vec2 uOffsetR;
  uniform vec2 uOffsetG;
  uniform vec2 uOffsetB;
  uniform vec3 uRot;
  uniform vec2 uCenter;
  uniform vec2 uPlateSize;

  varying vec2 vUv;

  vec2 rot2d(vec2 p, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  }

  vec2 coverUv(vec2 uv, vec2 boxSize, vec2 imgSize) {
    float boxAspect = boxSize.x / max(1.0, boxSize.y);
    float imgAspect = imgSize.x / max(1.0, imgSize.y);
    vec2 scale = boxAspect > imgAspect
      ? vec2(1.0, imgAspect / boxAspect)
      : vec2(boxAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  // Returns (sampled RGB, soft interior mask) plus crisp 1px plate border accent.
  vec4 samplePlate(vec2 fragPx, vec2 centerPx, vec2 offsetPx, float angle) {
    vec2 localPx = rot2d(fragPx - (centerPx + offsetPx), angle);
    vec2 uv = localPx / uPlateSize + 0.5;

    vec2 edgeDist = min(uv, 1.0 - uv) * uPlateSize;
    float d = min(edgeDist.x, edgeDist.y);
    float mask = smoothstep(-0.75, 0.75, d);
    float border = (1.0 - smoothstep(0.0, 1.6, abs(d - 0.8))) * mask;

    vec2 imgUv = coverUv(clamp(uv, 0.0, 1.0), uPlateSize, uImgSize);
    vec3 col = texture2D(uTex, imgUv).rgb;
    return vec4(col * mask + vec3(border * 0.42), mask);
  }

  void main() {
    vec2 fragPx = vUv * uResolution;
    vec2 centerPx = uCenter * uResolution;

    // Subtle dark studio backdrop with fine calibration grid.
    vec3 bg = vec3(0.039, 0.043, 0.055);
    float radial = length((vUv - uCenter) * vec2(uResolution.x / uResolution.y, 1.0));
    bg += vec3(0.032, 0.036, 0.048) * exp(-radial * radial * 2.1);

    vec2 grid = abs(fract(fragPx / 48.0 - 0.5) - 0.5) * 48.0;
    float dotMark = 1.0 - smoothstep(0.8, 1.8, length(grid));
    bg += vec3(0.055) * dotMark;

    // Sample three independent chromatic plates.
    vec4 plateR = samplePlate(fragPx, centerPx, uOffsetR, uRot.x);
    vec4 plateG = samplePlate(fragPx, centerPx, uOffsetG, uRot.y);
    vec4 plateB = samplePlate(fragPx, centerPx, uOffsetB, uRot.z);

    // Registration hairline around the nominal center frame.
    vec2 frameDist = abs(fragPx - centerPx) - uPlateSize * 0.5;
    float boxSdf = max(frameDist.x, frameDist.y);
    float guide = 1.0 - smoothstep(0.0, 1.2, abs(boxSdf));
    bg += vec3(0.09) * guide;

    // Additive channel composition over the studio backdrop.
    vec3 plates = vec3(plateR.r, plateG.g, plateB.b);
    float anyMask = max(plateR.a, max(plateG.a, plateB.a));
    vec3 color = mix(bg, bg * 0.14, anyMask) + plates;

    // Crisp corner registration ticks.
    vec2 corner = abs(abs(fragPx - centerPx) - (uPlateSize * 0.5 + 14.0));
    float tick = (step(corner.x, 10.0) * step(corner.y, 0.9) + step(corner.y, 10.0) * step(corner.x, 0.9));
    color += vec3(0.32) * clamp(tick, 0.0, 1.0);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  depthTest: false,
  depthWrite: false,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

function updateLayout() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height);
  uniforms.uResolution.value.set(width, height);

  const wide = width >= 880;
  const plateW = Math.min(width * (wide ? PLATE_WIDTH_RATIO : 0.78), height * 0.96);
  const plateH = plateW * 0.65;
  uniforms.uPlateSize.value.set(plateW, plateH);
  uniforms.uCenter.value.set(wide ? 0.64 : 0.5, wide ? 0.5 : 0.56);
}

updateLayout();

const startTime = performance.now();
const formatSigned = (value) => `${value >= 0 ? '+' : '-'}${Math.abs(value).toFixed(1).padStart(4, '0')}`;

function renderAt(nowMs) {
  const elapsed = Math.max(0, (nowMs - startTime) / 1000);
  const phase = (elapsed / CYCLE_SECONDS) * Math.PI * 2;
  const raw = 0.5 - 0.5 * Math.cos(phase);
  const amount = BASE_FRINGE + (1 - BASE_FRINGE) * raw;

  pointer.x += (pointer.tx - pointer.x) * 0.12;
  pointer.y += (pointer.ty - pointer.y) * 0.12;

  const spread = amount * MAX_OFFSET_PX;
  const px = pointer.x * POINTER_PARALLAX;
  const py = pointer.y * POINTER_PARALLAX;

  // Distinct drift vectors for the R, G and B plates.
  const rx = -spread * 0.92 + px * 1.1;
  const ry = spread * 0.56 + py * 0.9;
  const gx = spread * 0.14 - px * 0.25;
  const gy = -spread * 0.44 + py * 0.35;
  const bx = spread * 0.96 - px * 1.05;
  const by = -spread * 0.24 - py * 0.85;

  uniforms.uOffsetR.value.set(rx, ry);
  uniforms.uOffsetG.value.set(gx, gy);
  uniforms.uOffsetB.value.set(bx, by);
  uniforms.uRot.value.set(-MAX_TILT_RAD * amount, MAX_TILT_RAD * 0.28 * amount, MAX_TILT_RAD * 0.92 * amount);

  readR.textContent = `${formatSigned(rx)}, ${formatSigned(ry)} px`;
  readG.textContent = `${formatSigned(gx)}, ${formatSigned(gy)} px`;
  readB.textContent = `${formatSigned(bx)}, ${formatSigned(by)} px`;
  readSep.textContent = `SEPARATION ${String(Math.round(amount * 100)).padStart(3, '0')}%`;

  renderer.render(scene, camera);
}

new THREE.TextureLoader().load(IMAGE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uTex.value = tex;
  uniforms.uImgSize.value.set(tex.image.naturalWidth || 1600, tex.image.naturalHeight || 1000);
  renderAt(performance.now());
});

window.addEventListener('pointermove', (event) => {
  pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = -((event.clientY / window.innerHeight) * 2 - 1);
});

window.addEventListener('resize', () => {
  updateLayout();
  renderAt(performance.now());
});

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}

renderAt(performance.now());
requestAnimationFrame(frame);
