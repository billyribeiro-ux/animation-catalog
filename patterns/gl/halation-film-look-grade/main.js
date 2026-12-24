/**
 * Halation film-look grade, driven by scroll.
 *
 * A procedural night street (sodium lamps with HDR cores, lit windows, wet asphalt, a parked
 * car with tail lights) renders into a half-float target. A bright pass above a threshold is
 * blurred with a spiral of taps at a radius that grows with the grade, and the composite adds
 * it back tinted red — the halation — with growing diffusion, a soft highlight knee, lifted
 * teal shadows and time-varying film grain. Scroll progress 0 to 1 is the grade: the chip
 * reads the same value the shader uses.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables (the shader carries matching GLSL constants) -----------------------------------
const THRESHOLD = 1.0; // brightness above which a pixel feeds the halation pass
const GLOW_RADIUS = 10.0; // blur radius, in reference pixels, the halation grows to at 100%
const GLOW_STRENGTH = 3.4; // peak red halation added over the highlights at 100%
const GRAIN = 0.085; // film grain amplitude at 100%
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-gl]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const cityShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec2 uRes;
  uniform float uDpr;
  uniform float uTime;

  float h11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  const vec3 SODIUM = vec3(1.0, 0.60, 0.18);

  // The copy block sits top-left; its windows sleep so the type keeps clear ground.
  float keepClear(vec2 p, vec2 res) {
    float fx = smoothstep(0.02 * res.x, 0.065 * res.x, p.x) * (1.0 - smoothstep(0.345 * res.x, 0.405 * res.x, p.x));
    float fy = 1.0 - smoothstep(0.475 * res.y, 0.565 * res.y, p.y);
    return fx * fy;
  }

  vec3 windows(vec2 p, vec2 origin, vec2 size, vec2 cell, float seed, vec3 litColor, float litP) {
    vec2 lp = p - origin;
    vec2 g = lp / cell;
    vec2 id = floor(g);
    vec2 f = fract(g);
    float r = h21(id + vec2(seed * 7.3, seed * 3.1));
    float lit = step(r, litP) * step(0.16, f.x) * step(f.x, 0.80) * step(0.24, f.y) * step(f.y, 0.78);
    float inX = step(3.0, lp.x) * step(lp.x, size.x - 3.0);
    float inY = step(2.0, lp.y) * step(lp.y, size.y - 2.0);
    float shade = 0.55 + 0.6 * h21(id * 1.7 + seed);
    return litColor * (lit * inX * inY * shade);
  }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, gl_FragCoord.y) / uDpr;
    p.y = uRes.y - p.y;
    float w = uRes.x;
    float h = uRes.y;
    float sc = max(w / 1280.0, 0.4);
    float horizon = h * 0.52;

    // Sky: deep teal, lighter toward a city glow at the horizon.
    vec3 col = mix(vec3(0.012, 0.055, 0.068), vec3(0.030, 0.135, 0.158), smoothstep(0.0, horizon, p.y));
    float gband = exp(-pow((p.y - horizon) / (h * 0.055), 2.0));
    float gcx = exp(-pow((p.x - w * 0.5) / (w * 0.40), 2.0));
    col += vec3(0.06, 0.085, 0.075) * gband * (0.30 + 0.70 * gcx);
    float star = step(0.9985, h21(floor(p / 2.0))) * smoothstep(horizon, 0.0, p.y);
    col += vec3(0.10, 0.13, 0.14) * star;

    // Far buildings with small dim windows.
    float seg = w / 9.0;
    for (int k = 0; k < 9; k++) {
      float fk = float(k);
      float bw = seg * (0.60 + h11(fk * 3.1) * 0.32);
      float bx = fk * seg + h11(fk * 7.7) * (seg - bw);
      float bh = h * (0.10 + h11(fk * 5.3) * 0.16);
      float top = horizon - bh + 2.0;
      float inB = step(bx, p.x) * step(p.x, bx + bw) * step(top, p.y) * step(p.y, horizon + 4.0);
      vec3 win = windows(p, vec2(bx, top), vec2(bw, horizon - top), vec2(11.0, 15.0) * sc, fk + 1.0, vec3(1.15, 0.72, 0.34), 0.30);
      win *= 1.0 - 0.94 * keepClear(p, uRes);
      col = mix(col, vec3(0.022, 0.098, 0.118), inB);
      col += win * inB;
    }

    // Near buildings: taller, darker, brighter windows (these feed the halation too).
    float seg2 = w / 5.0;
    for (int k = 0; k < 5; k++) {
      float fk = float(k) + 11.0;
      float bw = seg2 * (0.52 + h11(fk * 2.9) * 0.40);
      float bx = (float(k) - 0.4) * seg2 + h11(fk * 9.1) * (seg2 - bw);
      float bh = h * (0.17 + h11(fk * 4.7) * 0.18);
      float base = h * 0.72;
      float top = base - bh;
      float inB = step(bx, p.x) * step(p.x, bx + bw) * step(top, p.y) * step(p.y, base);
      vec3 win = windows(p, vec2(bx, top), vec2(bw, bh), vec2(20.0, 26.0) * sc, fk + 2.0, vec3(1.50, 0.94, 0.46), 0.26);
      win *= 1.0 - 0.94 * keepClear(p, uRes);
      col = mix(col, vec3(0.014, 0.058, 0.074), inB);
      col += win * inB;
      float ant = step(0.5, h11(fk * 13.7));
      float ax = bx + bw * (0.25 + 0.5 * h11(fk * 3.3));
      float inA = ant * step(ax - 1.3, p.x) * step(p.x, ax + 1.3) * step(top - 22.0 * sc, p.y) * step(p.y, top);
      col = mix(col, vec3(0.012, 0.050, 0.064), inA);
    }

    // Sidewalk, curb line, wet road with slow vertical sheen, centre-line dashes.
    float roadTop = h * 0.745;
    col = mix(col, vec3(0.035, 0.092, 0.104), step(h * 0.72, p.y) * step(p.y, roadTop));
    col = mix(col, vec3(0.055, 0.125, 0.135), step(abs(p.y - roadTop), 1.2));
    float wet = vnoise(vec2(p.x * 0.012, p.y * 0.004));
    vec3 road = mix(vec3(0.010, 0.038, 0.048), vec3(0.022, 0.062, 0.072), wet);
    col = mix(col, road, step(roadTop, p.y));
    float dash = step(abs(p.x - w * 0.5), 2.2) * step(fract(p.y / 74.0), 0.42) * step(roadTop + 6.0, p.y);
    col = mix(col, vec3(0.36, 0.30, 0.13), dash);

    // A parked car at the right curb, tail lights burning red.
    vec2 carC = vec2(w * 0.80, h * 0.905);
    vec2 carH = vec2(62.0 * sc, 13.0 * max(sc, 0.7));
    vec2 cd = abs(p - carC) - carH;
    float car = 1.0 - step(0.0, length(max(cd, 0.0)) + min(max(cd.x, cd.y), 0.0));
    col = mix(col, vec3(0.008, 0.028, 0.036), car);
    vec2 tl1 = carC + vec2(-carH.x + 8.0 * sc, -2.0);
    vec2 tl2 = carC + vec2(carH.x - 8.0 * sc, -2.0);
    float tld = min(length(p - tl1), length(p - tl2));
    col = mix(col, vec3(3.4, 0.45, 0.35), step(tld, 3.0 * max(sc, 0.7)));

    // The avenue of lamps: alternating sides, receding depths, HDR sodium cores.
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float side = mod(fi, 2.0) * 2.0 - 1.0;
      float depth = 0.28 + (fi / 6.0) * 0.62 + h11(fi * 7.3 + 1.0) * 0.06;
      float s = mix(0.45, 1.05, depth);
      float lx = w * (0.5 + side * (0.24 + h11(fi * 19.0 + 5.0) * 0.13));
      float baseY = mix(h * 0.775, h * 0.965, depth);
      float poleH = h * 0.29 * s;
      float poleW = 3.4 * s * sc;
      float topY = baseY - poleH;
      float inPole = step(abs(p.x - lx), poleW * 0.5) * step(topY, p.y) * step(p.y, baseY);
      col = mix(col, vec3(0.028, 0.068, 0.082), inPole);
      float capW = 10.0 * s * sc;
      float inCap = step(abs(p.x - lx), capW) * step(topY - 4.0 * s, p.y) * step(p.y, topY);
      col = mix(col, vec3(0.020, 0.052, 0.064), inCap);
      vec2 hp = vec2(lx, topY - 3.0 * s);
      float dH = length(p - hp);
      float hr = 6.0 * s * sc;
      col = mix(col, vec3(6.5, 3.6, 1.05), step(dH, hr));
      col = mix(col, vec3(8.5, 6.0, 3.0), step(dH, hr * 0.45));
      col += SODIUM * exp(-pow(dH / (hr * 2.4), 2.0)) * 0.5;
      // Reflection smearing down the wet road.
      float ry = p.y - baseY;
      if (ry > 0.0) {
        float wob = (vnoise(vec2(p.x * 0.06, ry * 0.05 + uTime * 0.35)) - 0.5) * 7.0 * s;
        float rdist = abs(p.x - lx + wob) / (5.5 * s);
        float fade = exp(-ry / (h * 0.15 * s));
        col += SODIUM * exp(-rdist * rdist) * fade * 0.42;
      }
    }

    col += (h21(p) - 0.5) * 0.006;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const blurShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  uniform float uRadius;
  uniform float uThresh;
  void main() {
    vec3 acc = max(texture2D(tSrc, vUv).rgb - uThresh, 0.0);
    float wsum = 1.0;
    for (int i = 1; i <= 12; i++) {
      float fi = float(i);
      float ang = fi * 2.39996323;
      float rr = sqrt(fi / 12.0) * uRadius;
      vec2 off = vec2(cos(ang), sin(ang)) * rr * uTexel;
      acc += max(texture2D(tSrc, vUv + off).rgb - uThresh, 0.0) * 0.75;
      wsum += 0.75;
    }
    gl_FragColor = vec4(acc / wsum, 1.0);
  }
`;

const compShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tScene;
  uniform sampler2D tGlow;
  uniform vec2 uRes;
  uniform float uHalation;
  uniform float uTime;

  const float GLOW_STRENGTH = 3.4;
  const float GRAIN = 0.085;

  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  void main() {
    vec3 base = texture2D(tScene, vUv).rgb;
    vec3 glow = texture2D(tGlow, vUv).rgb;
    vec3 hal = glow * vec3(1.0, 0.30, 0.16) * GLOW_STRENGTH * uHalation;
    vec3 col = base + hal + glow * (0.10 * uHalation);
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col += vec3(0.045, 0.075, 0.095) * uHalation * (1.0 - smoothstep(0.0, 0.30, lum));
    col = mix(col, col / (1.0 + col * 0.30), uHalation * 0.65);
    float t = mod(uTime, 10.0);
    float gn = h21(vUv * uRes * 0.75 + vec2(t * 137.0, t * 89.0));
    float amt = 0.010 + GRAIN * uHalation;
    col += (gn - 0.5) * amt * (1.15 - 0.6 * smoothstep(0.0, 0.8, lum));
    vec2 c = vUv - 0.5;
    float vig = smoothstep(0.55, 1.15, length(c * vec2(uRes.x / uRes.y, 1.0)));
    col *= 1.0 - 0.30 * vig;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const fullscreen = (fragment) =>
  new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: fragment,
    depthTest: false,
    depthWrite: false,
  });

const cityMat = fullscreen(cityShader);
cityMat.uniforms.uRes = { value: new THREE.Vector2(1, 1) };
cityMat.uniforms.uDpr = { value: 1 };
cityMat.uniforms.uTime = { value: 0 };
const blurMat = fullscreen(blurShader);
blurMat.uniforms.tSrc = { value: null };
blurMat.uniforms.uTexel = { value: new THREE.Vector2(1 / 640, 1 / 360) };
blurMat.uniforms.uRadius = { value: 2.0 };
blurMat.uniforms.uThresh = { value: THRESHOLD };
const compMat = fullscreen(compShader);
compMat.uniforms.tScene = { value: null };
compMat.uniforms.tGlow = { value: null };
compMat.uniforms.uRes = { value: new THREE.Vector2(1, 1) };
compMat.uniforms.uHalation = { value: 0 };
compMat.uniforms.uTime = { value: 0 };

const rtScene = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false });
const rtGlow = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false });

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cityMat);
quad.frustumCulled = false;
scene.add(quad);

const state = { p: 0 };
let blurScale = 1;
const setP = (value) => {
  state.p = Math.min(1, Math.max(0, value));
  compMat.uniforms.uHalation.value = state.p;
  blurMat.uniforms.uRadius.value = (2.0 + GLOW_RADIUS * 0.8 * state.p) * blurScale;
  readout.textContent = String(Math.round(state.p * 100)).padStart(3, '0');
};

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  rtScene.setSize(Math.max(2, size.x), Math.max(2, size.y));
  const gw = Math.max(2, Math.floor(size.x / 2));
  const gh = Math.max(2, Math.floor(size.y / 2));
  rtGlow.setSize(gw, gh);
  blurScale = gw / 640;
  blurMat.uniforms.uTexel.value.set(1 / gw, 1 / gh);
  compMat.uniforms.uRes.value.set(w, h);
  setP(state.p);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    setP(self.progress);
  },
});

let last = performance.now();
function frame(now) {
  const t = now / 1000;
  cityMat.uniforms.uTime.value = t;
  compMat.uniforms.uTime.value = t;
  cityMat.uniforms.uRes.value.copy(compMat.uniforms.uRes.value);
  const dpr = renderer.getPixelRatio();
  cityMat.uniforms.uDpr.value = dpr;

  quad.material = cityMat;
  renderer.setRenderTarget(rtScene);
  renderer.render(scene, camera);

  quad.material = blurMat;
  blurMat.uniforms.tSrc.value = rtScene.texture;
  renderer.setRenderTarget(rtGlow);
  renderer.render(scene, camera);

  quad.material = compMat;
  compMat.uniforms.tScene.value = rtScene.texture;
  compMat.uniforms.tGlow.value = rtGlow.texture;
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);

  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
setP(0);
frame(last);
