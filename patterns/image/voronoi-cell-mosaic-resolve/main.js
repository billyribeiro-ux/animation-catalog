/**
 * Voronoi Cell Mosaic Resolve.
 *
 * A Three.js orthographic shader partitions the photograph into Euclidean Voronoi cells using
 * exact distance-to-border measurement. Scrolling shrinks the dark seams to zero while blending
 * cell-centroid mosaic samples back into exact per-pixel UVs.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-05.jpg';
const CELL_DENSITY = 11.5; // Voronoi cells across the vertical axis
const MAX_SEAM = 0.095; // initial dark seam thickness in cell space
const JITTER = 0.88; // organic irregularity of Voronoi cell sites (0..1)
const SCRUB = 0.85; // scroll scrub smoothing in seconds
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const seamEl = document.querySelector('[data-seam]');
const phaseEl = document.querySelector('[data-phase]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
camera.position.z = 1;

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(stage.clientWidth, stage.clientHeight) },
  uImageAspect: { value: 1.6 },
  uProgress: { value: 0 },
  uDensity: { value: CELL_DENSITY },
  uMaxSeam: { value: MAX_SEAM },
  uJitter: { value: JITTER },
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

  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform float uImageAspect;
  uniform float uProgress;
  uniform float uDensity;
  uniform float uMaxSeam;
  uniform float uJitter;

  varying vec2 vUv;

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 centered = uv - 0.5;
    if (viewAspect > imgAspect) {
      centered.y *= imgAspect / viewAspect;
    } else {
      centered.x *= viewAspect / imgAspect;
    }
    return centered + 0.5;
  }

  void main() {
    float viewAspect = uResolution.x / max(1.0, uResolution.y);
    vec2 scaled = vec2(vUv.x * viewAspect, vUv.y) * uDensity;
    vec2 cellBase = floor(scaled);
    vec2 localPos = fract(scaled);

    // First pass: nearest Voronoi site.
    vec2 minVec = vec2(0.0);
    vec2 minCell = vec2(0.0);
    float minDistSq = 8.0;

    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 neighbor = vec2(float(x), float(y));
        vec2 rnd = 0.5 + (hash22(cellBase + neighbor) - 0.5) * uJitter;
        vec2 diff = neighbor + rnd - localPos;
        float dSq = dot(diff, diff);
        if (dSq < minDistSq) {
          minDistSq = dSq;
          minVec = diff;
          minCell = cellBase + neighbor + rnd;
        }
      }
    }

    // Second pass: exact Euclidean distance to the closest polygonal border.
    float edgeDist = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 neighbor = vec2(float(x), float(y));
        vec2 rnd = 0.5 + (hash22(cellBase + neighbor) - 0.5) * uJitter;
        vec2 diff = neighbor + rnd - localPos;
        vec2 delta = diff - minVec;
        if (dot(delta, delta) > 0.0001) {
          edgeDist = min(edgeDist, dot(0.5 * (minVec + diff), normalize(delta)));
        }
      }
    }

    // Smoothly resolve from faceted cell-centroid mosaic to sharp continuous photograph.
    float resolve = smoothstep(0.0, 1.0, uProgress);
    float seamShrink = pow(1.0 - resolve, 1.25);
    float seamWidth = uMaxSeam * seamShrink;
    float aa = 0.012;

    vec2 cellCenterUv = vec2(minCell.x / (uDensity * viewAspect), minCell.y / uDensity);
    vec2 photoUv = coverUv(vUv, viewAspect, uImageAspect);
    vec2 mosaicUv = coverUv(clamp(cellCenterUv, 0.002, 0.998), viewAspect, uImageAspect);

    // Keep slight tile character in early frames, then sharpen cleanly.
    vec2 blendUv = mix(mosaicUv, photoUv, smoothstep(0.12, 0.92, resolve));
    vec3 col = texture2D(uMap, blendUv).rgb;

    // Subtle facet tone variance while tiled, fading to zero on lock.
    float facetTone = (hash22(floor(minCell)).x - 0.5) * 0.12 * (1.0 - resolve);
    col = clamp(col + facetTone, 0.0, 1.0);

    // Dark obsidian mortar seams that shrink and disappear at full resolve.
    float cellMask = seamWidth > 0.001
      ? smoothstep(seamWidth - aa, seamWidth + aa, edgeDist)
      : 1.0;
    vec3 seamColor = vec3(0.045, 0.048, 0.06);
    vec3 finalColor = mix(seamColor, col, cellMask);

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
);
scene.add(mesh);

function draw() {
  renderer.render(scene, camera);
}

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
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
  onUpdate() {
    const p = state.progress;
    uniforms.uProgress.value = p;
    const seamPx = Math.max(0, 10 * (1 - p) ** 1.25);
    seamEl.textContent = `${seamPx.toFixed(1)} px`;
    gsap.set(fillEl, { scaleX: p });
    if (p < 0.2) phaseEl.textContent = 'MOSAIC · SEAMS OPEN';
    else if (p < 0.92) phaseEl.textContent = 'RESOLVING · SEAMS CLOSING';
    else phaseEl.textContent = 'INTACT · RAZOR SHARP';
    draw();
  },
}, 0);

const loader = new THREE.TextureLoader();
loader.load(IMAGE_SRC, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uMap.value = tex;
  uniforms.uImageAspect.value = tex.image.naturalWidth / tex.image.naturalHeight;
  draw();
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  draw();
});
