/**
 * GPGPU Karman vortex street.
 *
 * The fluid step lives entirely in fragment shaders on ping-pong half-float render targets:
 * one pass advects the velocity field (semi-Lagrangian back-trace), applies vorticity
 * confinement, the alternating wake forcing, wall / inflow / obstacle masks and a stability
 * clamp; a second pass advects four dye filaments through that velocity. A display pass maps
 * the curl of the velocity to two eddy colours and the dye to smoke, and draws the cylinder.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SIM_W = 288; // simulation texture width
const SIM_H = 144; // simulation texture height
const U_INFLOW = 0.34; // free-stream speed, uv units per second
const CYL = { x: 0.24, y: 0.5, r: 0.1 }; // cylinder centre (uv) and radius (world units)
const SHED_HZ = 0.8; // wake forcing frequency, the metronome of the street
const FORCE = 1.15; // wake forcing strength
const CURL_EPS = 9.0; // vorticity confinement
const RELAX = 0.006; // per-step relaxation toward the free stream
const OMEGA_GAIN = 9.0; // colour gain on the curl field
const WARMUP_STEPS = 70; // simulation steps run before the first visible frame
const ASPECT = 2.0; // domain width over height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const CONSTS = `
  const float U_INFLOW = ${U_INFLOW.toFixed(2)};
  const float CYL_X = ${CYL.x.toFixed(2)};
  const float CYL_Y = ${CYL.y.toFixed(2)};
  const float CYL_R = ${CYL.r.toFixed(2)};
  const float ASPECT = ${ASPECT.toFixed(1)};
`;

// Seed state: free stream plus a staggered row of five Gaussian eddies behind the cylinder,
// so the street is already developed when the page opens.
const initFragment = /* glsl */ `
  uniform float uAspect;
  varying vec2 vUv;
  ${CONSTS}
  void main() {
    vec2 v = vec2(U_INFLOW, 0.0);
    for (int k = 0; k < 5; k++) {
      float fk = float(k);
      float side = mod(fk, 2.0) * 2.0 - 1.0;
      vec2 c = vec2(0.36 + 0.155 * fk, CYL_Y + side * 0.055);
      vec2 d = vec2((vUv.x - c.x) * uAspect, vUv.y - c.y);
      float rc = 0.06;
      v += side * 0.16 * exp(-dot(d, d) / (rc * rc)) * vec2(d.y, -d.x) / rc;
    }
    if (length(vec2((vUv.x - CYL_X) * uAspect, vUv.y - CYL_Y)) < CYL_R) v = vec2(0.0);
    gl_FragColor = vec4(v, 0.0, 1.0);
  }
`;

const velFragment = /* glsl */ `
  uniform sampler2D uVel;
  uniform vec2 uTexel;
  uniform float uDt;
  uniform float uTime;
  uniform float uAspect;
  varying vec2 vUv;
  ${CONSTS}
  const float FORCE = ${FORCE.toFixed(2)};
  const float SHED_HZ = ${SHED_HZ.toFixed(2)};
  const float CURL_EPS = ${CURL_EPS.toFixed(1)};
  const float RELAX = ${RELAX.toFixed(3)};
  const float MAX_VEL = 0.85;

  vec2 fetchV(vec2 p) {
    return texture2D(uVel, clamp(p, vec2(0.0015), vec2(0.9985))).xy;
  }

  float curlAt(vec2 p) {
    vec2 l = fetchV(p - vec2(uTexel.x, 0.0));
    vec2 r = fetchV(p + vec2(uTexel.x, 0.0));
    vec2 b = fetchV(p - vec2(0.0, uTexel.y));
    vec2 t = fetchV(p + vec2(0.0, uTexel.y));
    return (r.y - l.y) * 0.5 - (t.x - b.x) * 0.5;
  }

  void main() {
    vec2 v = fetchV(vUv);
    // semi-Lagrangian advection: the field carries itself
    v = fetchV(vUv - v * uDt);

    // vorticity confinement re-concentrates the eddies advection smears away
    float l = curlAt(vUv - vec2(uTexel.x, 0.0));
    float r = curlAt(vUv + vec2(uTexel.x, 0.0));
    float b = curlAt(vUv - vec2(0.0, uTexel.y));
    float t = curlAt(vUv + vec2(0.0, uTexel.y));
    float c = curlAt(vUv);
    vec2 grad = vec2(abs(r) - abs(l), abs(t) - abs(b));
    vec2 nrm = grad / (length(grad) + 1e-4);
    v += CURL_EPS * uDt * c * vec2(nrm.y, -nrm.x);

    // alternating wake forcing just downstream of the cylinder keeps shedding regular
    float ax = (vUv.x - CYL_X - 0.13) / 0.075;
    float ay = (vUv.y - CYL_Y) / 0.09;
    float zone = exp(-ax * ax - ay * ay);
    v.y += FORCE * uDt * zone * sin(uTime * 6.2831853 * SHED_HZ);

    // gentle relaxation toward the free stream keeps the energy bounded
    v = mix(v, vec2(U_INFLOW, 0.0), RELAX);

    // boundary conditions
    if (vUv.x < uTexel.x * 2.0) v = vec2(U_INFLOW, 0.0);
    if (vUv.y < uTexel.y * 1.5 || vUv.y > 1.0 - uTexel.y * 1.5) v.y = 0.0;
    if (length(vec2((vUv.x - CYL_X) * uAspect, vUv.y - CYL_Y)) < CYL_R) v = vec2(0.0);

    float sp = length(v);
    if (sp > MAX_VEL) v *= MAX_VEL / sp;
    gl_FragColor = vec4(v, 0.0, 1.0);
  }
`;

const dyeFragment = /* glsl */ `
  uniform sampler2D uDye;
  uniform sampler2D uVel;
  uniform float uDt;
  varying vec2 vUv;
  ${CONSTS}
  void main() {
    vec2 v = texture2D(uVel, vUv).xy;
    float d = texture2D(uDye, clamp(vUv - v * uDt, vec2(0.0015), vec2(0.9985))).r;

    // four smoke filaments enter at the left edge
    float filaments = 0.0;
    for (int k = 0; k < 4; k++) {
      float dy = (vUv.y - (0.18 + 0.215 * float(k))) / 0.0075;
      filaments += exp(-dy * dy);
    }
    if (vUv.x < 0.008) d = 0.85 * filaments;

    d *= 0.9955;
    if (length(vec2((vUv.x - CYL_X) * ASPECT, vUv.y - CYL_Y)) < CYL_R) d = 0.0;
    gl_FragColor = vec4(d, 0.0, 0.0, 1.0);
  }
`;

const displayFragment = /* glsl */ `
  uniform sampler2D uVel;
  uniform sampler2D uDye;
  uniform vec2 uTexel;
  uniform float uAspect;
  uniform float uGain;
  varying vec2 vUv;
  ${CONSTS}
  void main() {
    vec2 l = texture2D(uVel, vUv - vec2(uTexel.x, 0.0)).xy;
    vec2 r = texture2D(uVel, vUv + vec2(uTexel.x, 0.0)).xy;
    vec2 b = texture2D(uVel, vUv - vec2(0.0, uTexel.y)).xy;
    vec2 t = texture2D(uVel, vUv + vec2(0.0, uTexel.y)).xy;
    float omega = (r.y - l.y) * 0.5 - (t.x - b.x) * 0.5;

    vec3 col = mix(vec3(0.024, 0.034, 0.05), vec3(0.052, 0.072, 0.105), vUv.y);
    float posw = max(omega, 0.0) * uGain;
    float negw = max(-omega, 0.0) * uGain;
    col += vec3(0.28, 0.78, 0.95) * (posw / (1.0 + posw));
    col += vec3(1.0, 0.48, 0.32) * (negw / (1.0 + negw));

    float dye = texture2D(uDye, vUv).r;
    col += vec3(0.86, 0.9, 0.94) * dye * 0.5;

    float dc = length(vec2((vUv.x - CYL_X) * uAspect, vUv.y - CYL_Y));
    float disc = 1.0 - smoothstep(CYL_R - 0.003, CYL_R, dc);
    vec3 metal = mix(vec3(0.14, 0.17, 0.22), vec3(0.32, 0.38, 0.46),
      clamp((vUv.y - CYL_Y) / CYL_R * 0.5 + 0.5, 0.0, 1.0));
    col = mix(col, metal, disc);
    float rim = smoothstep(CYL_R + 0.016, CYL_R, dc) * smoothstep(CYL_R - 0.012, CYL_R, dc) * (1.0 - disc);
    col += rim * vec3(0.5, 0.72, 0.9) * 0.7;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function makeTarget(w, h) {
  return new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

let velA = makeTarget(SIM_W, SIM_H);
let velB = makeTarget(SIM_W, SIM_H);
let dyeA = makeTarget(SIM_W, SIM_H);
let dyeB = makeTarget(SIM_W, SIM_H);

const quadScene = new THREE.Scene();
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
quadScene.add(quad);

const texel = new THREE.Vector2(1 / SIM_W, 1 / SIM_H);
const baseUniforms = { uTexel: { value: texel }, uAspect: { value: ASPECT } };

const initMat = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader: initFragment,
  uniforms: { uAspect: { value: ASPECT } },
});
const velMat = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader: velFragment,
  uniforms: {
    uVel: { value: null },
    uDt: { value: 0 },
    uTime: { value: 0 },
    uTexel: { value: texel },
    uAspect: { value: ASPECT },
  },
});
const dyeMat = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader: dyeFragment,
  uniforms: {
    uDye: { value: null },
    uVel: { value: null },
    uDt: { value: 0 },
  },
});
const displayMat = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader: displayFragment,
  uniforms: {
    uVel: { value: null },
    uDye: { value: null },
    uTexel: { value: texel },
    uAspect: { value: ASPECT },
    uGain: { value: OMEGA_GAIN },
  },
});

function runPass(material, target) {
  quad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(quadScene, quadCam);
}

// Seed the velocity field, clear the dye, then warm the street up before the first frame.
runPass(initMat, velA);
runPass(initMat, dyeA); // filaments appear immediately via the inlet injection anyway
for (let i = 0; i < WARMUP_STEPS; i++) {
  velMat.uniforms.uVel.value = velA.texture;
  velMat.uniforms.uDt.value = 1 / 60;
  velMat.uniforms.uTime.value = i / 60;
  runPass(velMat, velB);
  [velA, velB] = [velB, velA];
  dyeMat.uniforms.uDye.value = dyeA.texture;
  dyeMat.uniforms.uVel.value = velA.texture;
  dyeMat.uniforms.uDt.value = 1 / 60;
  runPass(dyeMat, dyeB);
  [dyeA, dyeB] = [dyeB, dyeA];
}
displayMat.uniforms.uVel.value = velA.texture;
displayMat.uniforms.uDye.value = dyeA.texture;
runPass(displayMat, null);

const clock = new THREE.Clock();
let simTime = WARMUP_STEPS / 60;

function step(dt) {
  simTime += dt;
  velMat.uniforms.uVel.value = velA.texture;
  velMat.uniforms.uDt.value = dt;
  velMat.uniforms.uTime.value = simTime;
  runPass(velMat, velB);
  [velA, velB] = [velB, velA];

  dyeMat.uniforms.uDye.value = dyeA.texture;
  dyeMat.uniforms.uVel.value = velA.texture;
  dyeMat.uniforms.uDt.value = dt;
  runPass(dyeMat, dyeB);
  [dyeA, dyeB] = [dyeB, dyeA];
}

function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 30);
  step(dt);
  displayMat.uniforms.uVel.value = velA.texture;
  displayMat.uniforms.uDye.value = dyeA.texture;
  runPass(displayMat, null);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});
