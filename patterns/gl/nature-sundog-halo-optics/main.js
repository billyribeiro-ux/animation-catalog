/**
 * Sundog halo optics. One fullscreen fragment shader paints a dusk sky with a low sun. Plate
 * crystals in a drifting cirrus layer refract it into a chromatic 22-degree halo and two
 * bright sundogs that sit either side of the sun at the same altitude; as the streaks pass,
 * the ring flares in patches and the dogs brighten, fade and drift. Pure function of time.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FOV_SPAN = 1.15; // radians of sky mapped across the viewport height
const SUN_POS = [0.44, 0.34]; // sun position in uv coordinates
const ANG22 = 0.384; // 22 degrees, in radians
const DRIFT = 0.075; // cirrus wind, in uv widths per second
const HALO_GAIN = 0.95; // overall brightness of the ice-optics layer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera();

const uniforms = {
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uFovSpan: { value: FOV_SPAN },
  uSun: { value: new THREE.Vector2(SUN_POS[0], SUN_POS[1]) },
  uAng22: { value: ANG22 },
  uDrift: { value: DRIFT },
  uGain: { value: HALO_GAIN },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uAspect;
    uniform float uFovSpan;
    uniform vec2 uSun;
    uniform float uAng22;
    uniform float uDrift;
    uniform float uGain;

    float hash21(vec2 q) {
      q = fract(q * vec2(127.32, 311.71));
      q += dot(q, q + 41.37);
      return fract(q.x * q.y * 951.31);
    }
    float vnoise(vec2 q) {
      vec2 i = floor(q);
      vec2 f = fract(q);
      vec2 s = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, s.x), mix(c, d, s.x), s.y);
    }
    float fbm4(vec2 q) {
      float v = 0.0;
      float amp = 0.55;
      for (int i = 0; i < 4; i++) {
        v += amp * vnoise(q);
        q = q * 2.03 + vec2(17.3, 9.2);
        amp *= 0.5;
      }
      return v;
    }
    float bell(float x, float center, float width) {
      float d = (x - center) / width;
      return exp(-d * d);
    }

    void main() {
      vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
      float t = uTime;
      vec2 sunP = vec2((uSun.x - 0.5) * uAspect, uSun.y - 0.5);
      vec2 off = (p - sunP) * uFovSpan; // angular offset from the sun, in radians
      float theta = length(off);

      // Cirrus deck: stretched noise advected sideways and slowly evolving, brightening in
      // streaky patches.
      vec2 cp = vec2(p.x * 1.5 + t * uDrift, p.y * 5.0 + p.x * 0.5 + t * 0.11);
      float c1 = fbm4(cp);
      float cov = smoothstep(0.44, 0.70, c1);
      float cl = smoothstep(0.52, 0.78, fbm4(cp * vec2(1.0, 1.9) + vec2(t * 0.06, 0.0)));

      // Dusk sky gradient with a warm horizon toward the sun.
      vec3 sky = mix(vec3(0.235, 0.360, 0.520), vec3(0.055, 0.100, 0.205), smoothstep(-0.28, 0.52, p.y));
      float warm = exp(-max(0.0, p.y + 0.30) * 5.5) * exp(-abs(p.x - sunP.x) * 1.1);
      sky += vec3(0.95, 0.52, 0.28) * warm * 0.65;

      // The cirrus itself, drawn as pale streaks.
      vec3 streakCol = vec3(0.93, 0.95, 0.99) * (0.35 + 0.65 * cl);
      sky = mix(sky, streakCol, cov * cl * 0.40);

      // Ice optics live only in the sky, not on the ground.
      float yh = -0.30 + (fbm4(vec2(p.x * 2.4, 7.7)) - 0.5) * 0.14;
      float gMask = smoothstep(-0.004, 0.004, p.y - yh);

      // 22-degree halo: a warm-white ring with only a whisper of red-inside, blue-outside.
      vec3 haloCol = vec3(bell(theta, uAng22 - 0.007, 0.012), bell(theta, uAng22, 0.012), bell(theta, uAng22 + 0.007, 0.012));
      float ringI = max(max(haloCol.r, haloCol.g), haloCol.b);
      float inBright = 1.0 - smoothstep(0.28, uAng22, theta);
      sky += (vec3(1.0, 0.96, 0.90) * ringI * 0.8 + haloCol * 0.3 + vec3(1.0, 0.90, 0.80) * inBright * 0.2) * cov * uGain * gMask;

      // Sundogs: bright patches on the ring, level with the sun, drifting with the cirrus.
      float dx = abs(off.x);
      float shift = 0.015 * sin(t * 0.10);
      float dogX = bell(dx, uAng22 + shift, 0.040);
      float dogY = exp(-(off.y * off.y) / 0.0009);
      float fringe = bell(dx, uAng22 + shift + 0.048, 0.05);
      sky += (vec3(1.0, 0.87, 0.70) * dogX * 1.6 + vec3(0.55, 0.65, 1.0) * fringe * 0.3) * dogY * cov * uGain * gMask;

      // Sun disc and its local glow.
      float disc = 1.0 - smoothstep(0.020, 0.028, theta);
      sky += vec3(1.0, 0.93, 0.78) * disc * 3.2 * gMask;
      sky += vec3(1.0, 0.62, 0.30) * exp(-theta * 6.5) * 0.85 * gMask;

      // Ground: dark ridge country with snow catching the last light.
      vec3 ground = vec3(0.070, 0.085, 0.120);
      float snow = smoothstep(0.55, 0.80, vnoise(p * vec2(14.0, 18.0) + 2.2));
      ground = mix(ground, vec3(0.165, 0.200, 0.260), snow * 0.6);
      ground += vec3(0.90, 0.48, 0.24) * exp(-max(0.0, yh - p.y) * 3.2) * warm * 0.55;
      sky = mix(sky, ground, 1.0 - gMask);

      float vig = 1.0 - 0.18 * dot(p, p);
      gl_FragColor = vec4(sky * vig, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

const start = performance.now();
let lastClock = '';
function draw(t, wall) {
  uniforms.uTime.value = t;
  renderer.render(scene, camera);
  const stamp = new Date(wall);
  const next = stamp.toTimeString().slice(0, 8) + ' local';
  if (next !== lastClock) {
    lastClock = next;
    clockEl.textContent = next;
  }
}

draw(0, performance.now()); // synchronous first frame: no blank capture

function frameLoop() {
  const wall = performance.now();
  draw((wall - start) / 1000, wall);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
});
