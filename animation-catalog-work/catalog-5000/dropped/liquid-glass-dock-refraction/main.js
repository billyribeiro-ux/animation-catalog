/**
 * Liquid-glass dock refraction.
 *
 * One full-screen shader paints everything: a slow field of coral, violet and teal blobs on
 * warm paper, and one capsule of glass over it. Inside the capsule the field is sampled
 * through refracted UVs (an outward lens at the rim plus a pull toward the centre), frosted
 * slightly, and finished with a bright rim line and a thin chromatic fringe. The pointer's
 * presence warps the evaluation space so the rim bulges toward it, and a specular glint
 * slides along the rim toward the pointer, snapping onto either end of the dock when the
 * pointer works an end.
 */
import * as THREE from 'three';

// --- Tunables (the shader carries matching GLSL constants) -----------------------------------
const BEND = 13; // px the rim bulges toward a near pointer
const GRIP_REACH = 190; // px falloff of the pointer's grip on the glass
const GRIP_ZONE = 620; // px from the dock centre inside which the glass wakes
const MAGNIFY = 0.16; // pull of the glass toward its centre
const FROST = 0.1; // white haze mixed into the glass body
const EDGE_LENS = 16; // px of outward refraction at the rim
const FRINGE = 2.2; // px of chromatic separation at the rim
const STREAK_WIDTH = 0.42; // radian width of the specular glint
const SNAP_ZONE = 130; // px from a cap inside which the glint snaps onto that end
const GLINT_EASE = 8.5; // how fast the glint chases the pointer
const GRIP_EASE = 8.0; // how fast the glass wakes to the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const dockEl = document.querySelector('.dock');
const canvas = document.querySelector('[data-gl]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec2 uRes;
  uniform float uDpr;
  uniform float uTime;
  uniform vec2 uDockC;
  uniform vec2 uDockHalf;
  uniform vec2 uPtr;
  uniform vec2 uHi;
  uniform float uGrip;

  const float BEND = 13.0;
  const float GRIP_REACH = 190.0;
  const float MAGNIFY = 0.16;
  const float FROST = 0.10;
  const float EDGE_LENS = 16.0;
  const float FRINGE = 2.2;
  const float STREAK_WIDTH = 0.42;
  const float TAU = 6.28318530718;

  float sdCapsule(vec2 p, vec2 c, vec2 h) {
    vec2 q = abs(p - c) - (h - vec2(h.y));
    return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - h.y;
  }

  float blob(vec2 p, vec2 c, float r) {
    vec2 d = (p - c) / r;
    return exp(-dot(d, d) * 2.6);
  }

  vec3 field(vec2 p) {
    float H = uRes.y;
    float t = uTime;
    vec3 col = vec3(0.952, 0.925, 0.880);
    vec2 c = vec2(0.16, 0.64) * uRes + vec2(sin(t * 0.21) * 0.05 * H, cos(t * 0.17) * 0.045 * H);
    col = mix(col, vec3(1.00, 0.47, 0.38), blob(p, c, 0.335 * H) * 0.60);
    c = vec2(0.62, 0.82) * uRes + vec2(cos(t * 0.16) * 0.055 * H, sin(t * 0.13) * 0.04 * H);
    col = mix(col, vec3(0.47, 0.36, 1.00), blob(p, c, 0.420 * H) * 0.55);
    c = vec2(0.90, 0.60) * uRes + vec2(sin(t * 0.19 + 2.0) * 0.05 * H, cos(t * 0.15) * 0.05 * H);
    col = mix(col, vec3(0.10, 0.76, 0.64), blob(p, c, 0.320 * H) * 0.50);
    c = vec2(0.74, 0.47) * uRes + vec2(cos(t * 0.14 + 1.0) * 0.045 * H, sin(t * 0.20) * 0.04 * H);
    col = mix(col, vec3(1.00, 0.55, 0.42), blob(p, c, 0.210 * H) * 0.42);
    c = vec2(0.30, 0.53) * uRes + vec2(sin(t * 0.12 + 4.0) * 0.04 * H, cos(t * 0.22) * 0.035 * H);
    col = mix(col, vec3(0.12, 0.70, 0.62), blob(p, c, 0.200 * H) * 0.38);
    c = vec2(0.06, 0.90) * uRes + vec2(cos(t * 0.18 + 3.0) * 0.04 * H, sin(t * 0.16) * 0.03 * H);
    col = mix(col, vec3(0.45, 0.34, 0.98), blob(p, c, 0.280 * H) * 0.42);
    return col;
  }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, gl_FragCoord.y) / uDpr;
    p.y = uRes.y - p.y;

    float sd0 = sdCapsule(p, uDockC, uDockHalf);

    // The pointer bends the glass toward itself: warp the evaluation space outward from the
    // pointer, strongest where the pointer is close and the fragment is near the rim.
    vec2 toP = p - uPtr;
    float dP = length(toP);
    vec2 dir = dP > 0.5 ? toP / dP : vec2(0.0);
    float gripLocal = uGrip * exp(-(dP * dP) / (GRIP_REACH * GRIP_REACH));
    float band = 1.0 - smoothstep(0.0, 30.0, abs(sd0));
    vec2 pw = p - dir * (BEND * gripLocal * band);
    float sd = sdCapsule(pw, uDockC, uDockHalf);

    vec3 col = field(p);

    // Soft shadow grounding the capsule.
    float sdSh = sdCapsule(p - vec2(0.0, 10.0), uDockC, uDockHalf);
    float sh = exp(-pow(max(sdSh, 0.0) / 26.0, 2.0)) * 0.15;
    col *= 1.0 - sh;

    // Glass body: refracted, frosted, chromatically fringed at the rim.
    float body = smoothstep(1.5, -1.5, sd);
    if (body > 0.001) {
      vec2 n = vec2(
        sdCapsule(pw + vec2(1.5, 0.0), uDockC, uDockHalf) - sdCapsule(pw - vec2(1.5, 0.0), uDockC, uDockHalf),
        sdCapsule(pw + vec2(0.0, 1.5), uDockC, uDockHalf) - sdCapsule(pw - vec2(0.0, 1.5), uDockC, uDockHalf)
      );
      float nl = length(n);
      n = nl > 0.001 ? n / nl : vec2(0.0, -1.0);
      float tEdge = clamp(-sd / 20.0, 0.0, 1.0);
      vec2 samp = pw + n * (tEdge * EDGE_LENS);
      samp = mix(samp, uDockC, MAGNIFY * (1.0 - tEdge * 0.55));
      float fr = (0.5 + 1.7 * tEdge) * FRINGE;
      vec3 glass;
      glass.r = field(samp + n * fr).r;
      glass.g = field(samp).g;
      glass.b = field(samp - n * fr).b;
      glass = mix(glass, vec3(1.0), FROST * (0.45 + 0.55 * tEdge));
      col = mix(col, glass, body);
    }

    // Rim line plus the specular glint that the pointer drags along the edge.
    float rim = exp(-pow(sd / 1.8, 2.0));
    vec2 relH = uHi - uDockC + vec2(0.001);
    float aH = atan(relH.y / uDockHalf.y, relH.x / uDockHalf.x);
    vec2 relP = pw - uDockC + vec2(0.001);
    float aP = atan(relP.y / uDockHalf.y, relP.x / uDockHalf.x);
    float dA = mod(aP - aH + 3.14159265, TAU) - 3.14159265;
    float streak = exp(-pow(dA / STREAK_WIDTH, 2.0));
    col += vec3(1.0) * rim * (0.38 + streak * 1.15);
    col += streak * vec3(1.0, 0.97, 0.90) * exp(-pow(max(sd, 0.0) / 6.0, 2.0)) * 0.28;
    col += streak * vec3(0.90, 0.95, 1.00) * exp(-pow(max(-sd, 0.0) / 9.0, 2.0)) * 0.20;
    col += streak * vec3(0.90, 0.40, 0.50) * exp(-pow(max(sd, 0.0) / 5.0, 2.0)) * 0.10;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uRes: { value: new THREE.Vector2(1, 1) },
  uDpr: { value: 1 },
  uTime: { value: 0 },
  uDockC: { value: new THREE.Vector2(0, 0) },
  uDockHalf: { value: new THREE.Vector2(8, 8) },
  uPtr: { value: new THREE.Vector2(-4000, -4000) },
  uHi: { value: new THREE.Vector2(0, 0) },
  uGrip: { value: 0 },
};

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false })
);
quad.frustumCulled = false;
scene.add(quad);

const dockC = uniforms.uDockC.value;
const dockHalf = uniforms.uDockHalf.value;
let rest = [0, 0];
let hi = null;

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uRes.value.set(w, h);
  uniforms.uDpr.value = renderer.getPixelRatio();
  const box = dockEl.getBoundingClientRect();
  dockC.set(box.left + box.width / 2, box.top + box.height / 2);
  dockHalf.set(Math.max(8, box.width / 2), Math.max(8, box.height / 2));
  rest = [dockC.x, dockC.y - dockHalf.y];
  if (!hi) hi = rest.slice();
}

// The glint target: rest at the top-centre of the rim, otherwise the rim point nearest the
// pointer, snapping onto either cap when the pointer works an end.
const clampNum = (v, a, b) => Math.min(b, Math.max(a, v));
function glintTarget() {
  if (!hi || grip < 0.02) return rest;
  const left = dockC.x - dockHalf.x;
  const right = dockC.x + dockHalf.x;
  let gx = clampNum(ptr.x, left + 10, right - 10);
  if (ptr.x < left + SNAP_ZONE) gx = left + 14;
  else if (ptr.x > right - SNAP_ZONE) gx = right - 14;
  const top = ptr.y < dockC.y;
  const dx0 = Math.abs(gx - dockC.x) - (dockHalf.x - dockHalf.y);
  let gy;
  if (dx0 <= 0) {
    gy = dockC.y + (top ? -dockHalf.y : dockHalf.y);
  } else {
    const dd = Math.min(dx0, dockHalf.y - 0.5);
    gy = dockC.y + (top ? -1 : 1) * Math.sqrt(Math.max(1, dockHalf.y * dockHalf.y - dd * dd));
  }
  return [gx, gy];
}

let ptr = { x: -4000, y: -4000 };
let seen = false;
let grip = 0;
window.addEventListener('pointermove', (e) => {
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  seen = true;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const d = Math.hypot(ptr.x - dockC.x, ptr.y - dockC.y);
  const gripT = seen && d < GRIP_ZONE ? 1 : 0;
  grip += (gripT - grip) * (1 - Math.exp(-dt * GRIP_EASE));
  const tgt = glintTarget();
  const k = 1 - Math.exp(-dt * GLINT_EASE);
  hi[0] += (tgt[0] - hi[0]) * k;
  hi[1] += (tgt[1] - hi[1]) * k;
  uniforms.uPtr.value.set(ptr.x, ptr.y);
  uniforms.uHi.value.set(hi[0], hi[1]);
  uniforms.uGrip.value = grip;
  uniforms.uTime.value = now / 1000;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
renderer.render(scene, camera);
requestAnimationFrame(frame);
