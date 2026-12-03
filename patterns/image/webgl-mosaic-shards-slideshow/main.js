/**
 * WebGL mosaic shards slideshow.
 *
 * Subdivides the image plane into a jittered grid of non-indexed 3D triangles. Triggering a
 * slide change sweeps a diagonal wave across the facets: each triangular shard lifts forward
 * in perspective, contracts slightly to open dark gaps, rotates 180 degrees around a tilted
 * local axis with faceted specular glints, and lands flat showing the next slide right-side up.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 18; // horizontal grid subdivisions (total shards = COLS * ROWS * 2)
const ROWS = 11; // vertical grid subdivisions
const JITTER = 0.28; // organic vertex jitter as a fraction of cell size
const DURATION = 2.5; // seconds for the diagonal shard wave to cross the slide
const SHARD_WINDOW = 0.42; // fraction of the transition each individual shard spends flipping
const EXPLODE_Z = 1.65; // forward 3D lift of each shard at mid-flip
const SHARD_GAP_SCALE = 0.84; // mid-flight shard scale opening faceted gaps between triangles
const EASE = 'power1.inOut';
// ---------------------------------------------------------------------------------------------

const SLIDES = [
  { title: 'Tessellated Light', meta: '01 / 04 · Architectural Mosaic' },
  { title: 'Meridian Arcs', meta: '02 / 04 · Geometric Study' },
  { title: 'Dune Contours', meta: '03 / 04 · Desert Relief' },
  { title: 'Parallel Harmonics', meta: '04 / 04 · Chromatic Stripes' },
];

const stage = document.querySelector('[data-stage]');
const slideImgs = [...document.querySelectorAll('[data-slide]')];
const nextBtn = document.querySelector('[data-next]');
const titleEl = document.querySelector('[data-title]');
const metaEl = document.querySelector('[data-meta]');
const readoutEl = document.querySelector('[data-readout]');
const dotEls = [...document.querySelectorAll('[data-dots] i')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.insertBefore(renderer.domElement, stage.firstChild);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#08090d');

const CAMERA_Z = 7.5;
const FOV = 40;
const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.1, 40);
camera.position.set(0, 0, CAMERA_Z);

function createTexture(img) {
  const tex = new THREE.Texture(img);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const ready = () => {
    tex.needsUpdate = true;
    renderer.render(scene, camera);
  };
  if (img.complete && img.naturalWidth > 0) ready();
  else img.addEventListener('load', ready, { once: true });
  return tex;
}

const textures = slideImgs.map(createTexture);

// Deterministic PRNG so the mosaic facet mesh is identical across loads and resizes.
let seed = 419;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Build unit-space (-0.5..+0.5) jittered triangular shards; mesh scale fits any viewport aspect.
function buildShardGeometry(cols, rows) {
  const gridX = new Float32Array((cols + 1) * (rows + 1));
  const gridY = new Float32Array((cols + 1) * (rows + 1));

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const idx = r * (cols + 1) + c;
      let u = c / cols;
      let v = r / rows;
      if (c > 0 && c < cols) u += (rand() - 0.5) * (JITTER / cols);
      if (r > 0 && r < rows) v += (rand() - 0.5) * (JITTER / rows);
      gridX[idx] = u;
      gridY[idx] = v;
    }
  }

  const triCount = cols * rows * 2;
  const positions = new Float32Array(triCount * 9);
  const uvs = new Float32Array(triCount * 6);
  const centroids = new Float32Array(triCount * 9);
  const axes = new Float32Array(triCount * 9);
  const randoms = new Float32Array(triCount * 9);

  let ptr = 0;
  let uvPtr = 0;

  const pushTri = (i0, i1, i2) => {
    const u0 = gridX[i0], v0 = gridY[i0];
    const u1 = gridX[i1], v1 = gridY[i1];
    const u2 = gridX[i2], v2 = gridY[i2];

    const cx = (u0 + u1 + u2) / 3 - 0.5;
    const cy = (v0 + v1 + v2) / 3 - 0.5;

    const angle = (rand() - 0.5) * 1.1 + 0.55;
    const ax = Math.cos(angle);
    const ay = Math.sin(angle);
    const az = (rand() - 0.5) * 0.25;
    const len = Math.hypot(ax, ay, az);

    const rJitter = rand();
    const rLift = 0.65 + rand() * 0.7;
    const rSign = rand() > 0.5 ? 1 : -1;

    const verts = [
      [u0 - 0.5, v0 - 0.5, u0, v0],
      [u1 - 0.5, v1 - 0.5, u1, v1],
      [u2 - 0.5, v2 - 0.5, u2, v2],
    ];

    for (const [x, y, u, v] of verts) {
      positions[ptr] = x;
      positions[ptr + 1] = y;
      positions[ptr + 2] = 0;

      centroids[ptr] = cx;
      centroids[ptr + 1] = cy;
      centroids[ptr + 2] = 0;

      axes[ptr] = ax / len;
      axes[ptr + 1] = ay / len;
      axes[ptr + 2] = az / len;

      randoms[ptr] = rJitter;
      randoms[ptr + 1] = rLift;
      randoms[ptr + 2] = rSign;
      ptr += 3;

      uvs[uvPtr] = u;
      uvs[uvPtr + 1] = v;
      uvPtr += 2;
    }
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bl = r * (cols + 1) + c;
      const br = bl + 1;
      const tl = bl + (cols + 1);
      const tr = tl + 1;
      if ((r + c) % 2 === 0) {
        pushTri(bl, br, tr);
        pushTri(bl, tr, tl);
      } else {
        pushTri(bl, br, tl);
        pushTri(br, tr, tl);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aCentroid', new THREE.BufferAttribute(centroids, 3));
  geo.setAttribute('aAxis', new THREE.BufferAttribute(axes, 3));
  geo.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 3));
  return geo;
}

const uniforms = {
  uFrom: { value: textures[0] },
  uTo: { value: textures[1] },
  uProgress: { value: 0 },
  uPlaneSize: { value: new THREE.Vector2(8, 4.5) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uWindow: { value: SHARD_WINDOW },
  uExplodeZ: { value: EXPLODE_Z },
  uGapScale: { value: SHARD_GAP_SCALE },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    attribute vec3 aCentroid;
    attribute vec3 aAxis;
    attribute vec3 aRandom;

    uniform float uProgress;
    uniform vec2 uPlaneSize;
    uniform float uWindow;
    uniform float uExplodeZ;
    uniform float uGapScale;

    varying vec2 vUv;
    varying float vSwitch;
    varying float vLift;
    varying float vLight;

    vec3 rotateAxis(vec3 p, vec3 axis, float angle) {
      float c = cos(angle);
      float s = sin(angle);
      return p * c + cross(axis, p) * s + axis * dot(axis, p) * (1.0 - c);
    }

    void main() {
      vUv = uv;

      // Normalize diagonal wave delay cleanly into [0, 1 - uWindow].
      float diag = (aCentroid.x + 0.5) * 0.68 + (0.5 - aCentroid.y) * 0.32;
      float delay = clamp(diag * 0.82 + aRandom.x * 0.18, 0.0, 1.0) * (1.0 - uWindow);
      float localP = clamp((uProgress - delay) / uWindow, 0.0, 1.0);
      float t = smoothstep(0.0, 1.0, localP);

      float lift = sin(t * 3.14159265);
      float switched = step(0.5, t);
      // Swap from +90deg to -90deg right at edge-on so Slide B arrives completely un-mirrored.
      float angle = mix(t * 3.14159265, (t - 1.0) * 3.14159265, switched) * aRandom.z;

      // Scale shard into world dimensions so 3D rotation is distortion-free.
      vec3 worldCenter = vec3(aCentroid.x * uPlaneSize.x, aCentroid.y * uPlaneSize.y, 0.0);
      vec3 localOffset = vec3((position.x - aCentroid.x) * uPlaneSize.x, (position.y - aCentroid.y) * uPlaneSize.y, 0.0);
      localOffset *= mix(1.0, uGapScale, lift);

      vec3 rotated = rotateAxis(localOffset, aAxis, angle);
      vec3 rotNormal = normalize(rotateAxis(vec3(0.0, 0.0, 1.0), aAxis, angle));

      vec2 burstXY = aCentroid.xy * lift * 0.65 * aRandom.y;
      vec3 finalPos = worldCenter + rotated + vec3(burstXY, lift * uExplodeZ * aRandom.y);

      vSwitch = switched;
      vLift = lift;
      vLight = abs(dot(rotNormal, normalize(vec3(0.35, 0.45, 0.82))));

      gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D uFrom;
    uniform sampler2D uTo;
    uniform vec2 uPlaneSize;
    uniform vec2 uImageSize;

    varying vec2 vUv;
    varying float vSwitch;
    varying float vLift;
    varying float vLight;

    vec2 coverUv(vec2 uv, vec2 res, vec2 imgSize) {
      float screenAspect = res.x / max(res.y, 1.0);
      float imgAspect = imgSize.x / max(imgSize.y, 1.0);
      vec2 scale = vec2(1.0);
      if (screenAspect > imgAspect) {
        scale.y = imgAspect / screenAspect;
      } else {
        scale.x = screenAspect / imgAspect;
      }
      return (uv - 0.5) * scale + 0.5;
    }

    void main() {
      vec2 uv = coverUv(vUv, uPlaneSize, uImageSize);
      vec3 col = vSwitch < 0.5 ? texture2D(uFrom, uv).rgb : texture2D(uTo, uv).rgb;

      // Directional shading + warm brass specular glint on turning 3D triangular facets.
      float shade = mix(1.0, 0.52 + 0.62 * vLight, vLift);
      float glint = pow(clamp(1.0 - vLight, 0.0, 1.0), 2.2) * vLift;
      col = col * shade + vec3(0.95, 0.76, 0.52) * glint * 0.65;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(buildShardGeometry(COLS, ROWS), material);
scene.add(mesh);

let currentIndex = 0;
let activeTween = null;

function setSlideCopy(index) {
  const slide = SLIDES[index];
  titleEl.textContent = slide.title;
  metaEl.textContent = slide.meta;
  dotEls.forEach((dot, i) => {
    dot.dataset.active = i === index ? 'true' : 'false';
  });
}

function advanceSlide() {
  if (activeTween && activeTween.isActive()) return;
  const nextIndex = (currentIndex + 1) % SLIDES.length;
  uniforms.uFrom.value = textures[currentIndex];
  uniforms.uTo.value = textures[nextIndex];
  uniforms.uProgress.value = 0;

  let swapped = false;
  const proxy = { t: 0 };

  activeTween = gsap.to(proxy, {
    t: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      uniforms.uProgress.value = proxy.t;
      readoutEl.textContent = `${String(Math.round(proxy.t * 100)).padStart(2, '0')}%`;
      if (!swapped && proxy.t >= 0.48) {
        swapped = true;
        setSlideCopy(nextIndex);
      }
      renderer.render(scene, camera);
    },
    onComplete() {
      currentIndex = nextIndex;
      uniforms.uFrom.value = textures[currentIndex];
      uniforms.uProgress.value = 0;
      readoutEl.textContent = '00%';
      renderer.render(scene, camera);
    },
  });
}

nextBtn.addEventListener('click', advanceSlide);

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  const aspect = w / h;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);

  // Match plane dimensions to the exact frustum size at z = 0 so intact slides fill edge-to-edge.
  const frustumH = 2 * Math.tan(((FOV * Math.PI) / 180) * 0.5) * CAMERA_Z;
  const frustumW = frustumH * aspect;
  uniforms.uPlaneSize.value.set(frustumW, frustumH);
  renderer.render(scene, camera);
}

window.addEventListener('resize', resize);
resize();
