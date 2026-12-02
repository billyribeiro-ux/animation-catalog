/**
 * WebGL glitch slices transition between images.
 *
 * Horizontal strip bands are quantized in Y with pseudo-random horizontal shear, stepped
 * frame jitter, RGB channel separation, and per-band image swapping. Intensity peaks through
 * the middle of the transition and settles cleanly to zero on the incoming frame.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.4; // seconds for the full glitch cut
const SLICE_COUNT = 22; // number of horizontal glitch bands
const SLICE_SHIFT = 0.22; // max horizontal UV shear of displaced bands
const RGB_SPLIT = 0.036; // horizontal chromatic aberration offset at peak
const SCANLINE_ALPHA = 0.18; // scanline darkening during active glitch
const FEEDS = [
  {
    src: '/assets/abstract-06.jpg',
    code: 'SIGNAL 01 · INTERFERENCE',
    title: 'Static Horizon',
    desc: 'Horizontal displacement bands shear the frame and split RGB channels across the cut before locking onto the incoming channel.',
  },
  {
    src: '/assets/abstract-03.jpg',
    code: 'SIGNAL 02 · CARRIER WAVE',
    title: 'Stripe Telemetry',
    desc: 'High-frequency bars tear apart into offset strips while red and cyan channels drift past the splice seam.',
  },
  {
    src: '/assets/abstract-07.jpg',
    code: 'SIGNAL 03 · APERTURE',
    title: 'Radial Relay',
    desc: 'Circular rings fracture into stepped scan slices as the incoming frame overtakes the buffer band by band.',
  },
  {
    src: '/assets/abstract-04.jpg',
    code: 'SIGNAL 04 · MATRIX',
    title: 'Halftone Array',
    desc: 'Structured dot fields shear sideways and snap back into phase once the glitch envelope decays.',
  },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const switchBtn = document.querySelector('[data-switch]');
const channelEl = document.querySelector('[data-channel]');
const codeEl = document.querySelector('[data-code]');
const titleEl = document.querySelector('[data-title]');
const descEl = document.querySelector('[data-desc]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const textures = FEEDS.map((feed) => {
  const tex = loader.load(feed.src, () => {
    tex.userData.aspect = tex.image.width / tex.image.height;
    syncAspects();
    render();
  });
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.userData.aspect = 1.6;
  return tex;
});

const uniforms = {
  uTexA: { value: textures[0] },
  uTexB: { value: textures[1] },
  uProgress: { value: 0 },
  uSeed: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uAspectA: { value: 1.6 },
  uAspectB: { value: 1.6 },
  uSlices: { value: SLICE_COUNT },
  uShift: { value: SLICE_SHIFT },
  uRgbSplit: { value: RGB_SPLIT },
  uScanline: { value: SCANLINE_ALPHA },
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

  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uProgress;
  uniform float uSeed;
  uniform vec2 uResolution;
  uniform float uAspectA;
  uniform float uAspectB;
  uniform float uSlices;
  uniform float uShift;
  uniform float uRgbSplit;
  uniform float uScanline;

  float hash11(float n) {
    return fract(sin(n * 127.1 + 311.7) * 43758.5453123);
  }

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 scale = vec2(1.0);
    if (viewAspect > imgAspect) {
      scale.y = imgAspect / viewAspect;
    } else {
      scale.x = viewAspect / imgAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  vec3 sampleSplit(sampler2D tex, vec2 uv, float split) {
    float r = texture2D(tex, uv + vec2(split, 0.0)).r;
    float g = texture2D(tex, uv).g;
    float b = texture2D(tex, uv - vec2(split, 0.0)).b;
    return vec3(r, g, b);
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float p = clamp(uProgress, 0.0, 1.0);

    // Broad bell curve keeps glitch slices strong through the middle of the cut.
    float intensity = sin(p * 3.14159265);
    float glitch = pow(intensity, 0.72);

    // Stepped clock makes slice offsets jump crisply like digital frame drops.
    float stepClock = floor(p * 18.0) + uSeed * 13.0;

    // Two layered horizontal slice grids: coarse strips plus thin tear lines.
    float bandA = floor(vUv.y * uSlices);
    float bandB = floor(vUv.y * (uSlices * 2.6));
    float rndA = hash11(bandA + stepClock * 1.37);
    float rndB = hash11(bandB * 3.1 + stepClock * 2.19);

    float activeBand = step(0.32, rndA);
    float tearLine = step(0.76, rndB);

    float offsetX = ((rndA - 0.5) * 2.0 * activeBand + (rndB - 0.5) * 2.4 * tearLine) * uShift * glitch;
    float offsetY = (hash11(bandA * 7.3 + stepClock) - 0.5) * 0.03 * activeBand * glitch;

    vec2 shiftedUv = vec2(vUv.x + offsetX, clamp(vUv.y + offsetY, 0.0, 1.0));
    vec2 uvA = coverUv(shiftedUv, viewAspect, uAspectA);
    vec2 uvB = coverUv(shiftedUv, viewAspect, uAspectB);

    float split = uRgbSplit * glitch * (0.55 + activeBand * 0.9 + tearLine * 0.8);
    vec3 colA = sampleSplit(uTexA, uvA, split);
    vec3 colB = sampleSplit(uTexB, uvB, split);

    // Slice-based wipe so bands overtake the image in uneven digital strips.
    float bandThreshold = hash11(bandA * 5.7 + uSeed * 4.1);
    float bandMask = smoothstep(bandThreshold * 0.58, bandThreshold * 0.58 + 0.42, p);
    float hardSwap = step(bandThreshold, p * 1.18 - 0.08);
    float mixFactor = mix(bandMask, hardSwap, glitch * 0.75);

    vec3 color = mix(colA, colB, mixFactor);

    // Cool tint along active tear seams and subtle scanlines while splicing.
    float seamTint = tearLine * glitch * 0.28;
    color += vec3(-0.08, 0.22, 0.28) * seamTint;

    float scan = sin(vUv.y * uResolution.y * 0.75) * 0.5 + 0.5;
    color *= 1.0 - (scan * uScanline * glitch);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

let current = 0;
let tween = null;

function syncAspects() {
  uniforms.uAspectA.value = uniforms.uTexA.value.userData.aspect || 1.6;
  uniforms.uAspectB.value = uniforms.uTexB.value.userData.aspect || 1.6;
}

function updateHud(index, stateLabel) {
  const feed = FEEDS[index];
  channelEl.textContent = `CH ${String(index + 1).padStart(2, '0')} / ${String(FEEDS.length).padStart(2, '0')} · ${stateLabel}`;
  codeEl.textContent = feed.code;
  titleEl.textContent = feed.title;
  descEl.textContent = feed.desc;
}

function render() {
  renderer.render(scene, camera);
}

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  render();
}

function switchFeed() {
  if (tween && tween.isActive()) {
    tween.progress(1);
  }
  const next = (current + 1) % FEEDS.length;
  uniforms.uTexA.value = textures[current];
  uniforms.uTexB.value = textures[next];
  uniforms.uProgress.value = 0;
  uniforms.uSeed.value += 1.0;
  syncAspects();

  let swapped = false;
  updateHud(current, 'SYNCING');
  tween = gsap.to(uniforms.uProgress, {
    value: 1,
    duration: DURATION,
    ease: 'power1.inOut',
    onUpdate() {
      if (!swapped && uniforms.uProgress.value >= 0.5) {
        swapped = true;
        updateHud(next, 'SYNCING');
      }
      render();
    },
    onComplete() {
      current = next;
      uniforms.uTexA.value = textures[current];
      uniforms.uProgress.value = 0;
      syncAspects();
      updateHud(current, 'LOCKED');
      render();
    },
  });
}

switchBtn.addEventListener('click', switchFeed);
new ResizeObserver(resize).observe(stage);
updateHud(0, 'LOCKED');
resize();
