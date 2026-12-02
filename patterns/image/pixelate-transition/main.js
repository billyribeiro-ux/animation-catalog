/**
 * WebGL pixelate transition between images.
 *
 * A fragment shader quantizes UV coordinates onto an aspect-matched grid whose cell count
 * drops sharply toward the transition midpoint (progress = 0.5) and returns to full
 * resolution at both ends. Per-cell phase jitter breaks the crossfade across blocks so
 * individual pixels flip between incoming and outgoing plates rather than fading uniformly.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.45; // seconds for one pixelation dissolve
const MIN_CELLS = 14; // coarsest horizontal block count at peak pixelation
const MAX_CELLS = 260; // finest cell count before snapping to full resolution
const CELL_JITTER = 0.34; // how much per-block threshold varies during crossfade
const CHROMA_SPLIT = 0.012; // subtle RGB offset at peak pixelation
const EASE = 'power2.inOut';
const PLATES = [
  {
    src: '/assets/abstract-01.jpg',
    title: 'Solar',
    accent: 'Meridian',
    label: 'Plate 01 · Chromatic Mesh',
    desc: 'Warm atmospheric gradients dissolve into coarse color tiles before locking into the next exposure.',
  },
  {
    src: '/assets/abstract-05.jpg',
    title: 'Ochre',
    accent: 'Dunes',
    label: 'Plate 02 · Sculpted Ridge',
    desc: 'Stepped luminance blocks echo topographic contour lines as the outgoing image breaks apart.',
  },
  {
    src: '/assets/abstract-08.jpg',
    title: 'Tessera',
    accent: 'Study IV',
    label: 'Plate 03 · Geometric Mosaic',
    desc: 'High-contrast facets quantize cleanly into crisp mosaic cells across the transition midpoint.',
  },
  {
    src: '/assets/abstract-02.jpg',
    title: 'Orbital',
    accent: 'Arcs',
    label: 'Plate 04 · Concentric Sweep',
    desc: 'Sweeping radial bands reconstruct cell by cell as the shader restores native UV sampling.',
  },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const nextBtn = document.querySelector('[data-next]');
const indexEl = document.querySelector('[data-index]');
const titleEl = document.querySelector('[data-title]');
const descEl = document.querySelector('[data-desc]');
const labelEl = document.querySelector('[data-label]');
const gridEl = document.querySelector('[data-grid]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const textures = PLATES.map((plate) => {
  const tex = loader.load(plate.src, () => {
    tex.userData.aspect = tex.image.width / tex.image.height;
    syncAspects();
    render();
  });
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.userData.aspect = 1.6;
  return tex;
});

const uniforms = {
  uTexA: { value: textures[0] },
  uTexB: { value: textures[1] },
  uProgress: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uAspectA: { value: 1.6 },
  uAspectB: { value: 1.6 },
  uMinCells: { value: MIN_CELLS },
  uMaxCells: { value: MAX_CELLS },
  uJitter: { value: CELL_JITTER },
  uChroma: { value: CHROMA_SPLIT },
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
  uniform vec2 uResolution;
  uniform float uAspectA;
  uniform float uAspectB;
  uniform float uMinCells;
  uniform float uMaxCells;
  uniform float uJitter;
  uniform float uChroma;

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 scale = vec2(1.0);
    if (viewAspect > imgAspect) {
      scale.y = imgAspect / viewAspect;
    } else {
      scale.x = viewAspect / imgAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  float cellHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float p = clamp(uProgress, 0.0, 1.0);

    // Bell curve peaking at midpoint p = 0.5 drives pixelation strength.
    float peak = sin(p * 3.14159265);
    float curve = pow(peak, 1.15);

    // Quantize UVs onto square blocks in screen space when curve > 0.
    float cols = mix(uMaxCells, uMinCells, curve);
    vec2 grid = vec2(cols, max(1.0, floor(cols / viewAspect + 0.5)));
    vec2 cellIndex = floor(vUv * grid);
    vec2 cellUv = (cellIndex + 0.5) / grid;
    vec2 sampleUv = mix(vUv, cellUv, smoothstep(0.01, 0.14, peak));

    // Per-cell dissolve threshold so blocks flip in staggered mosaic clusters.
    float h = cellHash(cellIndex);
    float blockThreshold = smoothstep(h * uJitter, 1.0 - (1.0 - h) * uJitter, p);

    // Subtle horizontal RGB split inside coarse blocks near the midpoint.
    float chromaOffset = uChroma * curve * (h - 0.5) * 2.0;
    vec2 uvA = coverUv(sampleUv, viewAspect, uAspectA);
    vec2 uvB = coverUv(sampleUv, viewAspect, uAspectB);

    vec3 colA = vec3(
      texture2D(uTexA, clamp(uvA + vec2(chromaOffset, 0.0), 0.0, 1.0)).r,
      texture2D(uTexA, clamp(uvA, 0.0, 1.0)).g,
      texture2D(uTexA, clamp(uvA - vec2(chromaOffset, 0.0), 0.0, 1.0)).b
    );
    vec3 colB = vec3(
      texture2D(uTexB, clamp(uvB + vec2(chromaOffset, 0.0), 0.0, 1.0)).r,
      texture2D(uTexB, clamp(uvB, 0.0, 1.0)).g,
      texture2D(uTexB, clamp(uvB - vec2(chromaOffset, 0.0), 0.0, 1.0)).b
    );

    vec3 color = mix(colA, colB, blockThreshold);

    // Hairline cell bevel visible only while pixelated to sharpen the mosaic read.
    vec2 frac = fract(vUv * grid);
    float edge = step(0.05, frac.x) * step(0.05, frac.y) * step(frac.x, 0.95) * step(frac.y, 0.95);
    color *= mix(1.0, mix(0.86, 1.04, edge), curve * 0.55);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
});
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

let current = 0;
let tween = null;

function syncAspects() {
  uniforms.uAspectA.value = uniforms.uTexA.value.userData.aspect || 1.6;
  uniforms.uAspectB.value = uniforms.uTexB.value.userData.aspect || 1.6;
}

function updateMeta(index) {
  const plate = PLATES[index];
  indexEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(PLATES.length).padStart(2, '0')}`;
  titleEl.innerHTML = `${plate.title}<br /><em>${plate.accent}</em>`;
  descEl.textContent = plate.desc;
  labelEl.textContent = plate.label;
}

function updateReadout(progress) {
  const peak = Math.sin(progress * Math.PI);
  if (peak < 0.04) {
    gridEl.textContent = 'Full Res';
    return;
  }
  const cols = Math.round(MAX_CELLS + (MIN_CELLS - MAX_CELLS) * Math.pow(peak, 1.15));
  const aspect = uniforms.uResolution.value.x / Math.max(uniforms.uResolution.value.y, 1);
  const rows = Math.max(1, Math.round(cols / aspect));
  gridEl.textContent = `${cols} × ${rows} px`;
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

function advance() {
  if (tween && tween.isActive()) {
    tween.progress(1);
  }
  const next = (current + 1) % PLATES.length;
  uniforms.uTexA.value = textures[current];
  uniforms.uTexB.value = textures[next];
  uniforms.uProgress.value = 0;
  syncAspects();

  let swappedMeta = false;
  tween = gsap.to(uniforms.uProgress, {
    value: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      const p = uniforms.uProgress.value;
      updateReadout(p);
      if (!swappedMeta && p >= 0.5) {
        swappedMeta = true;
        updateMeta(next);
      }
      render();
    },
    onComplete() {
      current = next;
      uniforms.uTexA.value = textures[current];
      uniforms.uProgress.value = 0;
      syncAspects();
      updateReadout(0);
      render();
    },
  });
}

nextBtn.addEventListener('click', advance);
new ResizeObserver(resize).observe(stage);
updateMeta(0);
resize();
