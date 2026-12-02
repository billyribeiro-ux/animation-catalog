/**
 * Synthwave grid. A single full-screen fragment shader draws everything: below the horizon
 * a perspective projection of two scrolling line fields makes the retro grid (its lateral
 * wave comes from a sine bent into the world x), above it a scanlined sun, starfield and
 * two value-noise mountain ridges sit in a dusk gradient. There is no geometry in the
 * scene at all — one triangle covers the screen and the rest is math per pixel.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SPEED = 1.4; // grid cells scrolled past per second
const HORIZON = 0.06; // height of the horizon on screen, in centred units
const SUN_Y = 0.2; // height of the sun's centre
const SUN_RADIUS = 0.21;
const GRID_SCALE = 0.7; // grid density in world units
const LINE_WIDTH = 0.085; // neon line thickness, as a fraction of a cell
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const speedReadout = document.querySelector('[data-speed]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uTime: { value: 0 },
  uGridSpeed: { value: GRID_SPEED },
  uHorizon: { value: HORIZON },
  uSunY: { value: SUN_Y },
  uSunRadius: { value: SUN_RADIUS },
  uGridScale: { value: GRID_SCALE },
  uLineWidth: { value: LINE_WIDTH },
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

  varying vec2 vUv;

  uniform vec2 uRes;
  uniform float uTime;
  uniform float uGridSpeed;
  uniform float uHorizon;
  uniform float uSunY;
  uniform float uSunRadius;
  uniform float uGridScale;
  uniform float uLineWidth;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = p * 2.07 + vec2(13.1, 7.7);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    vec3 col = vec3(0.0);

    // dusk gradient above the horizon, hot at the horizon line
    float h = clamp((p.y - uHorizon) / 0.62, 0.0, 1.0);
    col = mix(vec3(0.42, 0.07, 0.34), vec3(0.05, 0.02, 0.15), pow(h, 0.55));
    col += vec3(0.95, 0.28, 0.55) * exp(-max(p.y - uHorizon, 0.0) * 16.0) * 0.6;

    // stars: hashed cells with a bright speck, twinkling, fading near the horizon
    vec2 sp = p * 30.0;
    vec2 cellId = floor(sp);
    vec2 sf = fract(sp) - 0.5;
    float sh = hash12(cellId);
    vec2 offs = vec2(hash12(cellId + 7.3), hash12(cellId + 3.9)) - 0.5;
    float star = (1.0 - smoothstep(0.0, 0.09, length(sf - offs * 0.8))) * step(0.93, sh);
    float twinkle = 0.55 + 0.45 * sin(uTime * (1.5 + sh * 3.0) + sh * 40.0);
    col += vec3(0.9, 0.92, 1.0) * star * twinkle * smoothstep(uHorizon + 0.04, uHorizon + 0.3, p.y);

    // the scanlined sun
    vec2 sunOffset = p - vec2(0.0, uSunY);
    float sd = length(sunOffset);
    float disc = 1.0 - smoothstep(uSunRadius - 0.01, uSunRadius, sd);
    float gapGrow = 1.0 - smoothstep(uSunY - uSunRadius, uSunY + 0.02, p.y);
    float gaps = mix(1.0, smoothstep(-0.25, 0.35, sin(p.y * 110.0 - uTime * 2.4)), gapGrow * 0.9);
    vec3 sunCol = mix(vec3(1.0, 0.86, 0.35), vec3(1.0, 0.28, 0.6), clamp((uSunY - p.y) / uSunRadius + 0.5, 0.0, 1.0));
    col += sunCol * disc * gaps * 1.15;
    col += sunCol * exp(-sd * 5.0) * 0.5;

    // the grid floor: perspective divide, two scrolling line fields
    if (p.y < uHorizon) {
      float depth = 1.0 / (uHorizon - p.y);
      float zScroll = depth * 0.55 + uTime * uGridSpeed;
      float wx = p.x * depth * 1.35 + sin(zScroll * 0.18 + uTime * 0.5) * 0.4;
      vec2 g = vec2(wx * uGridScale, zScroll * uGridScale);
      vec2 gf = abs(fract(g) - 0.5);
      float line = 1.0 - smoothstep(0.0, uLineWidth, min(gf.x, gf.y));
      float nearGlow = exp(-(uHorizon - p.y) * 5.0);
      vec3 floorCol = vec3(0.06, 0.015, 0.16) * (0.6 + nearGlow);
      vec3 lineCol = mix(vec3(0.15, 0.85, 1.0), vec3(1.0, 0.16, 0.62), clamp(depth * 0.35, 0.0, 1.0));
      col = floorCol + lineCol * line * (1.05 - 0.6 * nearGlow);
      col += vec3(1.0, 0.3, 0.6) * exp(-abs(p.x) * 5.5) * exp(-(uHorizon - p.y) * 6.0) * 0.55;
    }

    // mountain ridges sit on the horizon; clamped so they never swallow the grid floor
    float ridgeFar = uHorizon + max((fbm(vec2(p.x * 2.6 + 7.0, 2.4)) - 0.45) * 0.22, 0.012);
    float ridgeNear = uHorizon + max((fbm(vec2(p.x * 1.8 - 4.0, 5.9)) - 0.42) * 0.14, 0.008);
    float mFar = (1.0 - smoothstep(ridgeFar - 0.003, ridgeFar + 0.003, p.y)) * step(uHorizon, p.y);
    float mNear = (1.0 - smoothstep(ridgeNear - 0.003, ridgeNear + 0.003, p.y)) * step(uHorizon, p.y);
    float rim = smoothstep(ridgeFar - 0.012, ridgeFar, p.y);
    col = mix(col, vec3(0.17, 0.05, 0.27) + vec3(0.85, 0.25, 0.55) * rim * 0.5, mFar);
    col = mix(col, vec3(0.07, 0.02, 0.14), mNear);

    // a whisper of CRT scanlines
    col *= 0.965 + 0.035 * sin(gl_FragCoord.y * 1.2);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

function frame(timeMs) {
  const t = timeMs / 1000;
  uniforms.uTime.value = t;
  speedReadout.textContent = String(Math.round(86 + Math.sin(t * 0.8) * 5 + Math.sin(t * 2.3) * 2)).padStart(3, '0');
  renderer.render(scene, camera);
}

renderer.render(scene, camera); // one synchronous frame before the loop starts
renderer.setAnimationLoop(frame);
