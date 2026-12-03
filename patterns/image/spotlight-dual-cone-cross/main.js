/**
 * Spotlight Dual Cone Cross.
 *
 * Two warm incandescent spotlight cones sweep across a dark architectural plate along
 * opposing diagonals. Where their elliptical pools and overhead beam shafts intersect,
 * additive illumination and warm tungsten highlights bloom across the plate.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg';
const PERIOD = 5.2; // seconds for a full opposing crossing cycle
const WARMUP = 0.55; // initial phase offset so the two beams start clearly separated
const SPOT_RADIUS = 0.30; // normalized radius of each spotlight pool
const AMBIENT_LEVEL = 0.085; // residual gallery darkness outside the cones
const INTERSECT_GAIN = 0.78; // extra luminance boost where both cones overlap
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const lampAEl = document.querySelector('[data-lamp-a]');
const lampBEl = document.querySelector('[data-lamp-b]');
const overlapEl = document.querySelector('[data-overlap]');
const boostEl = document.querySelector('[data-boost]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
camera.position.z = 1;

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(stage.clientWidth, stage.clientHeight) },
  uImageAspect: { value: 1.6 },
  uSpotA: { value: new THREE.Vector2(0.28, 0.58) },
  uSpotB: { value: new THREE.Vector2(0.72, 0.42) },
  uRadius: { value: SPOT_RADIUS },
  uAmbient: { value: AMBIENT_LEVEL },
  uIntersectGain: { value: INTERSECT_GAIN },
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

  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform float uImageAspect;
  uniform vec2 uSpotA;
  uniform vec2 uSpotB;
  uniform float uRadius;
  uniform float uAmbient;
  uniform float uIntersectGain;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 c = uv - 0.5;
    if (viewAspect > imgAspect) {
      c.y *= imgAspect / viewAspect;
    } else {
      c.x *= viewAspect / imgAspect;
    }
    return c + 0.5;
  }

  // Computes an angled gallery cone: an elliptical hotspot plus a soft volumetric shaft
  // originating from an overhead rigging point.
  float galleryCone(vec2 uv, vec2 rigOrigin, vec2 target, float aspect, float rad) {
    vec2 p = vec2(uv.x * aspect, uv.y);
    vec2 o = vec2(rigOrigin.x * aspect, rigOrigin.y);
    vec2 t = vec2(target.x * aspect, target.y);

    // Elliptical floor/wall pool around target.
    vec2 d = p - t;
    vec2 axis = normalize(t - o);
    vec2 perp = vec2(-axis.y, axis.x);
    float along = dot(d, axis) / (rad * 1.32);
    float across = dot(d, perp) / (rad * 0.88);
    float pool = smoothstep(1.0, 0.08, length(vec2(along, across)));

    // Soft overhead volumetric beam shaft from rig to pool.
    vec2 toFrag = p - o;
    float proj = dot(toFrag, axis);
    float distToTarget = length(t - o);
    float lateral = abs(dot(toFrag, perp));
    float coneHalf = mix(0.035, rad * 0.86, clamp(proj / max(0.01, distToTarget), 0.0, 1.15));
    float beam = smoothstep(coneHalf * 1.15, coneHalf * 0.12, lateral)
      * smoothstep(0.0, 0.25, proj)
      * smoothstep(distToTarget + rad * 1.1, distToTarget * 0.55, proj);

    return clamp(pool * 0.96 + beam * 0.34, 0.0, 1.0);
  }

  void main() {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 texUv = coverUv(vUv, aspect, uImageAspect);
    vec3 baseCol = texture2D(uMap, texUv).rgb;

    // Slight architectural desaturation in the dark ambient plate.
    float gray = dot(baseCol, vec3(0.299, 0.587, 0.114));
    vec3 darkPlate = mix(vec3(gray), baseCol, 0.38) * uAmbient;

    float coneA = galleryCone(vUv, vec2(0.16, 1.16), uSpotA, aspect, uRadius);
    float coneB = galleryCone(vUv, vec2(0.84, 1.16), uSpotB, aspect, uRadius);
    float overlap = coneA * coneB;

    vec3 warmA = vec3(1.06, 0.90, 0.68);
    vec3 warmB = vec3(1.02, 0.84, 0.60);
    vec3 hotOverlap = vec3(1.24, 1.09, 0.86);

    vec3 lit = darkPlate;
    lit += baseCol * warmA * coneA * 0.95;
    lit += baseCol * warmB * coneB * 0.95;
    lit += (baseCol * 0.9 + vec3(0.09, 0.065, 0.035)) * hotOverlap * overlap * uIntersectGain;

    // Subtle atmospheric haze inside the beams and intersection core.
    lit += vec3(0.075, 0.052, 0.025) * (coneA + coneB) * 0.42;
    lit += vec3(0.16, 0.12, 0.06) * overlap;

    // Soft gallery vignette around plate edges.
    vec2 edge = vUv - 0.5;
    float vig = 1.0 - smoothstep(0.45, 0.82, length(edge));
    lit *= mix(0.68, 1.0, vig);

    gl_FragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
);
scene.add(mesh);

const startMs = performance.now();
let texReady = false;

function updateScene(nowMs) {
  const t = ((nowMs - startMs) / 1000 + WARMUP) % PERIOD;
  const phase = (t / PERIOD) * Math.PI * 2;

  // Opposing smooth crossing paths so the two beams repeatedly meet near center and separate.
  const sweep = Math.cos(phase);
  const crossLift = Math.sin(phase) * 0.09;

  const ax = 0.5 - sweep * 0.27;
  const ay = 0.50 + sweep * 0.11 + crossLift;
  const bx = 0.5 + sweep * 0.27;
  const by = 0.50 - sweep * 0.11 + crossLift;

  uniforms.uSpotA.value.set(ax, ay);
  uniforms.uSpotB.value.set(bx, by);

  const dist = Math.hypot(ax - bx, ay - by);
  const overlapPct = Math.max(0, Math.min(100, Math.round((1 - dist / (SPOT_RADIUS * 1.95)) * 100)));
  const evBoost = (overlapPct / 100) * 1.9;

  const angA = Math.round((ax - 0.5) * 84);
  const angB = Math.round((bx - 0.5) * 84);
  lampAEl.textContent = `${angA >= 0 ? '+' : ''}${angA}°`;
  lampBEl.textContent = `${angB >= 0 ? '+' : ''}${angB}°`;
  overlapEl.textContent = `${String(overlapPct).padStart(3, '0')}%`;
  boostEl.textContent = `+${evBoost.toFixed(1)} EV`;

  if (texReady) renderer.render(scene, camera);
}

function tick(now) {
  updateScene(now);
  requestAnimationFrame(tick);
}

new THREE.TextureLoader().load(IMAGE_SRC, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uMap.value = tex;
  uniforms.uImageAspect.value = tex.image.naturalWidth / tex.image.naturalHeight;
  texReady = true;
  updateScene(performance.now());
  requestAnimationFrame(tick);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  if (texReady) renderer.render(scene, camera);
});
