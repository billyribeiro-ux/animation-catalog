/**
 * WebGL sine wave distortion shader. Two travelling sine harmonics warp the image UVs
 * continuously on a wall-clock timeline, while analytic derivatives shade the wave crests
 * with soft directional highlights and subtle RGB phase dispersion.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_FREQ_X = 9.5; // horizontal sine frequency across the image
const WAVE_FREQ_Y = 5.5; // cross-axis sine frequency for fluid interference
const BASE_AMP = 0.046; // base UV wave amplitude
const HOVER_BOOST = 0.026; // extra amplitude added while pointer hovers the canvas
const WAVE_SPEED = 2.6; // radians per second of travelling wave phase
const SPECULAR_STRENGTH = 0.22; // crest highlight intensity from analytic wave slope
const IMAGE_URL = '/assets/abstract-03.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const ampEl = document.querySelector('[data-amp]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTexture: { value: null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uImageAspect: { value: 1.6 },
  uTime: { value: 0 },
  uAmp: { value: BASE_AMP },
  uFreq: { value: new THREE.Vector2(WAVE_FREQ_X, WAVE_FREQ_Y) },
  uSpecular: { value: SPECULAR_STRENGTH },
  uReady: { value: 0 },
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

  uniform sampler2D uTexture;
  uniform vec2 uResolution;
  uniform float uImageAspect;
  uniform float uTime;
  uniform float uAmp;
  uniform vec2 uFreq;
  uniform float uSpecular;
  uniform float uReady;

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 s = vec2(1.0);
    if (viewAspect > imgAspect) {
      s.y = imgAspect / viewAspect;
    } else {
      s.x = viewAspect / imgAspect;
    }
    return (uv - 0.5) * s + 0.5;
  }

  vec2 mirrorUv(vec2 uv) {
    return abs(fract(uv * 0.5 + 0.5) * 2.0 - 1.0);
  }

  vec2 waveOffset(vec2 uv, float phaseShift) {
    float p1 = uv.x * uFreq.x - uTime + phaseShift;
    float p2 = uv.y * uFreq.y + uTime * 0.72 + phaseShift * 0.6;
    float env = 0.68 + 0.32 * sin(uv.x * 3.1 - uTime * 0.85);
    float dy = sin(p1 + sin(p2) * 0.65) * uAmp * env;
    float dx = cos(p2 + sin(p1 * 0.7) * 0.5) * uAmp * 0.45 * env;
    return vec2(dx, dy);
  }

  void main() {
    if (uReady < 0.5) {
      gl_FragColor = vec4(0.84, 0.83, 0.79, 1.0);
      return;
    }
    float viewAspect = uResolution.x / max(1.0, uResolution.y);
    vec2 baseUv = coverUv(vUv, viewAspect, uImageAspect);

    vec2 offR = waveOffset(vUv, 0.16);
    vec2 offG = waveOffset(vUv, 0.0);
    vec2 offB = waveOffset(vUv, -0.16);

    vec3 col;
    col.r = texture2D(uTexture, mirrorUv(baseUv + offR)).r;
    col.g = texture2D(uTexture, mirrorUv(baseUv + offG)).g;
    col.b = texture2D(uTexture, mirrorUv(baseUv + offB)).b;

    // Analytic wave slope creates fabric-like light and shadow across crests.
    float slopeX = cos(vUv.x * uFreq.x - uTime) * uAmp * 14.0;
    float slopeY = -sin(vUv.y * uFreq.y + uTime * 0.72) * uAmp * 8.0;
    float sheen = clamp((slopeX + slopeY * 0.5) * uSpecular, -0.18, 0.24);
    col += vec3(sheen * 0.92, sheen * 0.96, sheen * 1.08);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  renderer.render(scene, camera);
}

new ResizeObserver(resize).observe(stage);
resize();

new THREE.TextureLoader().load(IMAGE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms.uTexture.value = tex;
  uniforms.uImageAspect.value = tex.image.width / tex.image.height;
  uniforms.uReady.value = 1;
  renderer.render(scene, camera);
});

let hoverTarget = 0;
let hoverCurrent = 0;
const startMs = performance.now();
let lastMs = startMs;

stage.addEventListener('pointerenter', () => {
  hoverTarget = 1;
});
stage.addEventListener('pointerleave', () => {
  hoverTarget = 0;
});

function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - lastMs) / 1000));
  lastMs = now;
  const elapsed = (now - startMs) / 1000;

  hoverCurrent += (hoverTarget - hoverCurrent) * (1 - Math.exp(-dt * 5));
  const swell = 1 + 0.28 * Math.sin(elapsed * 1.35);
  const amp = (BASE_AMP + HOVER_BOOST * hoverCurrent) * swell;
  const phase = elapsed * WAVE_SPEED;

  uniforms.uTime.value = phase;
  uniforms.uAmp.value = amp;

  phaseEl.textContent = `${(phase / Math.PI).toFixed(2)}π`;
  ampEl.textContent = amp.toFixed(3);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
