/**
 * Gravitational lensing as a real distortion, not a blur. A galaxy cluster slides across a
 * painted deep field while a fullscreen shader samples the field through the point-lens
 * equation (beta = theta - thetaE^2 / theta), so background galaxies physically smear into
 * arcs — the bending is already visible around the cluster in the first frame. As the
 * cluster centres over a deliberately placed source galaxy the images swell and close into
 * a large, bright blue Einstein ring with a magnification boost near the critical radius.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = true; // shader uniforms read scroll progress directly
const RE_MIN = 0.14; // Einstein radius at scroll 0, in screen-height units
const RE_MAX = 0.26; // Einstein radius at full alignment
const MASS_BASE = 0.55; // lens strength at scroll 0: arcs already bend around the cluster
const CENTER_START = [-0.48, 0.1]; // lens position at scroll 0, left third of the frame
const CENTER_END = [0.03, -0.034]; // final alignment (matches the painted source galaxy)
// ---------------------------------------------------------------------------------------------

const sm = (a, b, x) => {
  const t = gsap.utils.clamp(0, 1, (x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

function drawGalaxy(g, x, y, r, color, alpha, spiral = false) {
  g.save();
  g.translate(x, y);
  g.rotate(Math.random() * Math.PI);
  if (spiral) {
    g.scale(1, 0.45 + Math.random() * 0.3);
    for (let k = 4; k >= 1; k--) {
      const rk = (r * k) / 4;
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, rk);
      grad.addColorStop(0, hexA(color, alpha * 0.5));
      grad.addColorStop(1, hexA(color, 0));
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, rk, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = hexA('#ffffff', alpha);
    g.beginPath();
    g.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    g.fill();
  } else {
    g.scale(1, 0.35 + Math.random() * 0.5);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, hexA(color, alpha));
    grad.addColorStop(0.55, hexA(color, alpha * 0.4));
    grad.addColorStop(1, hexA(color, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function fieldTexture() {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 900;
  const g = c.getContext('2d');
  g.fillStyle = '#081020';
  g.fillRect(0, 0, 1600, 900);
  // Milky band across the diagonal.
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 1600;
    const y = 450 + (Math.random() - 0.5) * 320;
    const rr = 100 + Math.random() * 180;
    const grad = g.createRadialGradient(x, y, 0, x, y, rr);
    grad.addColorStop(0, 'rgba(104, 126, 168, 0.11)');
    grad.addColorStop(1, 'rgba(104, 126, 168, 0)');
    g.fillStyle = grad;
    g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // Field galaxies: large enough to smear into visible arcs.
  const cols = ['#dfe6ff', '#ffe9c9', '#cfe0ff', '#f2f2f4'];
  for (let i = 0; i < 400; i++) {
    drawGalaxy(g, Math.random() * 1600, Math.random() * 900, 4 + Math.random() * 9, cols[(Math.random() * 4) | 0], 0.5 + Math.random() * 0.45);
  }
  for (let i = 0; i < 12; i++) {
    drawGalaxy(g, Math.random() * 1600, Math.random() * 900, 10 + Math.random() * 12, i % 2 ? '#d8e4ff' : '#ffe6c2', 0.75, true);
  }
  // The deliberately aligned source galaxy that closes into the ring (canvas 827, 481).
  drawGalaxy(g, 827, 481, 10, '#bcd6ff', 1, true);
  // Faint stars.
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(220, 230, 255, ${0.14 + Math.random() * 0.4})`;
    g.fillRect(Math.random() * 1600, Math.random() * 900, 1, 1);
  }
  // Brighter stars with a tiny flare.
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * 1600;
    const y = Math.random() * 900;
    drawGalaxy(g, x, y, 3, '#eef4ff', 0.95);
    g.strokeStyle = 'rgba(220, 232, 255, 0.55)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - 6, y);
    g.lineTo(x + 6, y);
    g.moveTo(x, y - 6);
    g.lineTo(x, y + 6);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function clusterTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(256, 256, 0, 256, 256, 246);
  grad.addColorStop(0, 'rgba(214, 196, 156, 0.2)');
  grad.addColorStop(0.55, 'rgba(196, 186, 166, 0.09)');
  grad.addColorStop(1, 'rgba(196, 186, 166, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 38; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = 240 * Math.pow(Math.random(), 0.65);
    const x = 256 + Math.cos(a) * rr;
    const y = 256 + Math.sin(a) * rr * 0.85;
    const size = 9 + Math.random() * 26;
    const col = Math.random() < 0.75 ? '#e8d9b0' : '#b9d0f0';
    drawGalaxy(g, x, y, size, col, 0.75 + Math.random() * 0.25, Math.random() < 0.25);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const thetaEl = document.querySelector('[data-theta]');
const muEl = document.querySelector('[data-mu]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); // fullscreen distortion shader under software WebGL
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uField: { value: fieldTexture() },
  uCluster: { value: clusterTexture() },
  uCenter: { value: new THREE.Vector2(CENTER_START[0], CENTER_START[1]) },
  uRE: { value: RE_MIN },
  uMass: { value: MASS_BASE },
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
};

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uField;
      uniform sampler2D uCluster;
      uniform vec2 uCenter;
      uniform float uRE;
      uniform float uMass;
      uniform float uTime;
      uniform float uAspect;
      varying vec2 vUv;

      float hashf(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 sp = vec2(uAspect, 1.0);
        vec2 p = (vUv - 0.5) * sp;
        vec2 d = p - uCenter;
        float r = max(length(d), 1e-4);

        // Point-lens equation: images are pushed outward, sources read displaced inward.
        float lens = (uRE * uRE * uMass) / (r * r);
        vec2 bend = d * lens;
        vec2 bendB = d * (lens * 1.05);
        vec2 bendR = d * (lens * 0.95);
        vec2 uvR = (p - bendR) / sp + 0.5;
        vec2 uvG = (p - bend) / sp + 0.5;
        vec2 uvB = (p - bendB) / sp + 0.5;
        vec3 col;
        col.r = texture2D(uField, uvR).r;
        col.g = texture2D(uField, uvG).g;
        col.b = texture2D(uField, uvB).b;

        // Magnification brightening near the critical radius.
        float ringD = (r - uRE * uMass) / (0.05 + 0.1 * uRE * uMass);
        float boost = exp(-ringD * ringD) * uMass;
        col *= 1.0 + boost * 4.2;
        col = mix(col, col * vec3(0.78, 0.9, 1.4), clamp(boost, 0.0, 1.0) * 0.65);

        // Cluster member galaxies ride in front, unlensed.
        vec2 cuv = (p - uCenter) / 1.2 + 0.5;
        vec4 cl = texture2D(uCluster, cuv);
        col += cl.rgb * cl.a;

        // A broad, faint glow so the deep field never reads empty.
        col += vec3(0.028, 0.036, 0.06) * exp(-length(p * vec2(0.7, 0.9)) * 0.85);
        col += vec3(0.012, 0.016, 0.028);

        // A sparse field of twinkling foreground stars.
        vec2 cell = floor(p * 90.0);
        float h = hashf(cell);
        vec2 fpt = fract(p * 90.0) - 0.5;
        float dotM = smoothstep(0.18, 0.03, length(fpt));
        float star = step(0.995, h) * dotM * (0.5 + 0.5 * sin(uTime * 0.0016 * (1.0 + h * 9.0) + h * 40.0));
        col += vec3(0.9, 0.95, 1.0) * star * 0.7;

        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
scene.add(quad);

// Scroll: one timeline scrubs a single progress value.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions crossfade at the three stops.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

renderer.setAnimationLoop((timeMs) => {
  const pr = state.progress;
  const enter = sm(0.0, 1.0, pr);
  uniforms.uTime.value = timeMs;
  uniforms.uCenter.value.set(
    CENTER_START[0] + (CENTER_END[0] - CENTER_START[0]) * enter,
    CENTER_START[1] + (CENTER_END[1] - CENTER_START[1]) * enter + Math.sin(pr * 5.0) * 0.012
  );
  uniforms.uMass.value = MASS_BASE + (1 - MASS_BASE) * sm(0.15, 0.8, pr);
  uniforms.uRE.value = RE_MIN + (RE_MAX - RE_MIN) * sm(0.1, 0.75, pr);
  renderer.render(scene, camera);

  const theta = (uniforms.uMass.value * uniforms.uRE.value * 180).toFixed(1);
  const mu = (1 + 4.2 * uniforms.uMass.value * sm(0.2, 0.9, pr)).toFixed(1);
  if (thetaEl.textContent !== theta) thetaEl.textContent = theta;
  if (muEl.textContent !== mu) muEl.textContent = mu;
});

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
