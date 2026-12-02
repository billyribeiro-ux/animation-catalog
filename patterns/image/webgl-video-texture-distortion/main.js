/**
 * WebGL video texture with refractive noise displacement.
 *
 * A preloaded muted video feeds a Three.js VideoTexture while scroll scrubs its playback
 * timestamp and modulates a multi-octave noise displacement field with chromatic edge shift
 * and specular ripple highlights.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the video and distortion lag behind the scroll
const BASE_STRENGTH = 0.014; // subtle surface ripple at scroll top
const PEAK_STRENGTH = 0.11; // peak liquid displacement mid-scroll
const WAVE_FREQ = 5.5; // spatial frequency of the refractive wave bands
const RGB_SHIFT = 0.018; // chromatic separation driven by the displacement field
const NOISE_URL = '/assets/noise.png';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const video = document.querySelector('[data-video]');
const frameEl = document.querySelector('[data-frame]');
const warpEl = document.querySelector('[data-warp]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const videoTexture = new THREE.VideoTexture(video);
videoTexture.minFilter = THREE.LinearFilter;
videoTexture.magFilter = THREE.LinearFilter;
videoTexture.wrapS = THREE.MirroredRepeatWrapping;
videoTexture.wrapT = THREE.MirroredRepeatWrapping;

const uniforms = {
  uVideo: { value: videoTexture },
  uNoise: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uVideoSize: { value: new THREE.Vector2(1200, 750) },
  uStrength: { value: BASE_STRENGTH },
  uPhase: { value: 0.0 },
  uWaveFreq: { value: WAVE_FREQ },
  uRgbShift: { value: RGB_SHIFT },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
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

  uniform sampler2D uVideo;
  uniform sampler2D uNoise;
  uniform vec2 uResolution;
  uniform vec2 uVideoSize;
  uniform float uStrength;
  uniform float uPhase;
  uniform float uWaveFreq;
  uniform float uRgbShift;
  uniform vec2 uPointer;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgRes) {
    float screenAspect = res.x / max(res.y, 1.0);
    float imgAspect = imgRes.x / max(imgRes.y, 1.0);
    vec2 scale = screenAspect > imgAspect
      ? vec2(1.0, imgAspect / screenAspect)
      : vec2(screenAspect / imgAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    vec2 uv = coverUv(vUv, uResolution, uVideoSize);

    // Dual-layer scrolling noise + sweeping diagonal wave produce an organic fluid lens.
    vec2 nUvA = uv * 1.45 + vec2(uPhase * 0.22, -uPhase * 0.16);
    vec2 nUvB = uv * 2.8 - vec2(uPhase * 0.14, uPhase * 0.24);
    float nA = texture2D(uNoise, nUvA).r * 2.0 - 1.0;
    float nB = texture2D(uNoise, nUvB).r * 2.0 - 1.0;

    float wave = sin((uv.x * 1.2 + uv.y * 0.85) * uWaveFreq + uPhase * 4.5);
    float ripple = cos((uv.y - uv.x * 0.5) * (uWaveFreq * 1.35) - uPhase * 3.2);

    // Local pointer lens boosts distortion subtly near the cursor.
    float ptrDist = length(vUv - uPointer);
    float ptrBoost = 1.0 + exp(-(ptrDist * ptrDist) * 14.0) * 0.55;

    vec2 disp = vec2(nA * 0.65 + wave * 0.35, nB * 0.65 + ripple * 0.35) * uStrength * ptrBoost;

    // Chromatic separation along the displacement vector highlights refractive edges.
    vec2 shift = disp * (uRgbShift / max(uStrength, 0.001) + 0.22);
    float r = texture2D(uVideo, uv + disp + shift).r;
    float g = texture2D(uVideo, uv + disp).g;
    float b = texture2D(uVideo, uv + disp - shift).b;
    vec3 color = vec3(r, g, b);

    // Subtle specular glint along steep wave crests.
    float crest = smoothstep(0.62, 0.98, abs(wave * nA));
    color += vec3(0.95, 0.62, 0.42) * crest * uStrength * 1.4;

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
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

new THREE.TextureLoader().load(NOISE_URL, (noiseTex) => {
  noiseTex.wrapS = THREE.RepeatWrapping;
  noiseTex.wrapT = THREE.RepeatWrapping;
  uniforms.uNoise.value = noiseTex;
  renderer.render(scene, camera);
});

const state = { progress: 0 };
let videoReady = false;
let pendingTime = null;

function draw() {
  if (videoReady && video.readyState >= 2) {
    videoTexture.needsUpdate = true;
  }
  renderer.render(scene, camera);
}

function seekVideo(targetTime) {
  if (!videoReady || !Number.isFinite(video.duration) || video.duration <= 0) return;
  const clamped = Math.max(0.001, Math.min(video.duration - 0.03, targetTime));
  if (Math.abs(video.currentTime - clamped) < 0.008) {
    draw();
    return;
  }
  if (video.seeking) {
    pendingTime = clamped;
    return;
  }
  video.currentTime = clamped;
}

video.addEventListener('seeked', () => {
  draw();
  if (pendingTime !== null) {
    const next = pendingTime;
    pendingTime = null;
    seekVideo(next);
  }
});

function applyProgress(p) {
  // Arc up sharply to peak displacement around mid-scroll, then settle into a sculptural ripple.
  const bell = Math.sin(p * Math.PI);
  const strength = BASE_STRENGTH + bell * (PEAK_STRENGTH - BASE_STRENGTH) + p * 0.042;

  uniforms.uStrength.value = strength;
  uniforms.uPhase.value = p * 2.6;

  const frameNumber = Math.min(48, Math.max(1, Math.round(p * 47) + 1));
  frameEl.textContent = `${String(frameNumber).padStart(2, '0')} / 48`;
  warpEl.textContent = strength.toFixed(3);
  gsap.set(fillEl, { scaleX: Math.min(1, strength / (PEAK_STRENGTH + 0.02)) });

  if (videoReady && Number.isFinite(video.duration) && video.duration > 0) {
    seekVideo(p * (video.duration - 0.04));
  }
  draw();
}

function onVideoReady() {
  if (videoReady) return;
  videoReady = true;
  if (video.videoWidth && video.videoHeight) {
    uniforms.uVideoSize.value.set(video.videoWidth, video.videoHeight);
  }
  video.pause();
  applyProgress(state.progress);
}

video.addEventListener('loadeddata', onVideoReady);
if (video.readyState >= 2) {
  onVideoReady();
} else {
  video.load();
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => applyProgress(state.progress),
});

window.addEventListener('pointermove', (event) => {
  uniforms.uPointer.value.set(event.clientX / window.innerWidth, 1 - event.clientY / window.innerHeight);
  draw();
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  draw();
});

applyProgress(0);
