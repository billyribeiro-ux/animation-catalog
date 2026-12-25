import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.6,
  ditherStrength: 0.14,
  cgaPixelSize: 3.0,
  egaPixelSize: 2.0,
  vgaPixelSize: 1.0,
};

const CGA_SWATCHES = ['#000000', '#55ffff', '#ff55ff', '#ffffff'];
const EGA_SWATCHES = [
  '#000000',
  '#0000aa',
  '#00aa00',
  '#00aaaa',
  '#aa0000',
  '#aa00aa',
  '#aa5500',
  '#aaaaaa',
  '#555555',
  '#5555ff',
  '#55ff55',
  '#55ffff',
  '#ff5555',
  '#ff55ff',
  '#ffff55',
  '#ffffff',
];

function fillSwatches(id, colors) {
  const host = document.getElementById(id);
  for (const hex of colors) {
    const chip = document.createElement('span');
    chip.className = 'swatch-chip';
    chip.style.background = hex;
    host.appendChild(chip);
  }
}

fillSwatches('swatches-cga', CGA_SWATCHES);
fillSwatches('swatches-ega', EGA_SWATCHES);

const canvas = document.getElementById('lut-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgAspect: { value: 1600 / 1000 },
  uProgress: { value: 0 },
  uDither: { value: CONFIG.ditherStrength },
  uCgaPx: { value: CONFIG.cgaPixelSize },
  uEgaPx: { value: CONFIG.egaPixelSize },
  uVgaPx: { value: CONFIG.vgaPixelSize },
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

  uniform sampler2D uMap;
  uniform vec2 uResolution;
  uniform float uImgAspect;
  uniform float uProgress;
  uniform float uDither;
  uniform float uCgaPx;
  uniform float uEgaPx;
  uniform float uVgaPx;

  vec2 coverUv(vec2 uv, vec2 res, float imgAspect) {
    float screenAspect = res.x / max(res.y, 1.0);
    vec2 s = vec2(1.0);
    if (screenAspect > imgAspect) {
      s.y = imgAspect / screenAspect;
    } else {
      s.x = screenAspect / imgAspect;
    }
    return (uv - 0.5) * s + 0.5;
  }

  float bayerMatrix(vec2 p) {
    vec2 m = mod(floor(p), 4.0);
    int idx = int(m.x) + int(m.y) * 4;
    if (idx == 0) return 0.0 / 16.0;
    if (idx == 1) return 8.0 / 16.0;
    if (idx == 2) return 2.0 / 16.0;
    if (idx == 3) return 10.0 / 16.0;
    if (idx == 4) return 12.0 / 16.0;
    if (idx == 5) return 4.0 / 16.0;
    if (idx == 6) return 14.0 / 16.0;
    if (idx == 7) return 6.0 / 16.0;
    if (idx == 8) return 3.0 / 16.0;
    if (idx == 9) return 11.0 / 16.0;
    if (idx == 10) return 1.0 / 16.0;
    if (idx == 11) return 9.0 / 16.0;
    if (idx == 12) return 15.0 / 16.0;
    if (idx == 13) return 7.0 / 16.0;
    if (idx == 14) return 13.0 / 16.0;
    return 5.0 / 16.0;
  }

  vec3 nearestCga(vec3 c) {
    vec3 p0 = vec3(0.03, 0.01, 0.06);
    vec3 p1 = vec3(0.33, 1.00, 1.00);
    vec3 p2 = vec3(1.00, 0.33, 1.00);
    vec3 p3 = vec3(0.98, 0.99, 1.00);

    // Weighted bias so warm sky hits magenta/white and cool ridges crush to cyan/black
    vec3 boosted = c;
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    boosted.r = clamp(c.r * 1.12 - 0.05, 0.0, 1.0);
    boosted.g = clamp(c.g * 0.94 + (1.0 - lum) * 0.25, 0.0, 1.0);
    boosted.b = clamp(c.b * 1.25 + (1.0 - lum) * 0.22, 0.0, 1.0);

    vec3 best = p0;
    float bestD = distance(boosted, p0);
    float d1 = distance(boosted, p1); if (d1 < bestD) { bestD = d1; best = p1; }
    float d2 = distance(boosted, p2); if (d2 < bestD) { bestD = d2; best = p2; }
    float d3 = distance(boosted, p3); if (d3 < bestD) { bestD = d3; best = p3; }
    return best;
  }

  vec3 checkEga(vec3 c, vec3 cand, inout float bestD, vec3 curBest) {
    float d = distance(c, cand);
    if (d < bestD) {
      bestD = d;
      return cand;
    }
    return curBest;
  }

  vec3 nearestEga(vec3 c) {
    vec3 best = vec3(0.0);
    float bestD = 99.0;
    best = checkEga(c, vec3(0.00, 0.00, 0.00), bestD, best);
    best = checkEga(c, vec3(0.00, 0.00, 0.67), bestD, best);
    best = checkEga(c, vec3(0.00, 0.67, 0.00), bestD, best);
    best = checkEga(c, vec3(0.00, 0.67, 0.67), bestD, best);
    best = checkEga(c, vec3(0.67, 0.00, 0.00), bestD, best);
    best = checkEga(c, vec3(0.67, 0.00, 0.67), bestD, best);
    best = checkEga(c, vec3(0.67, 0.33, 0.00), bestD, best);
    best = checkEga(c, vec3(0.67, 0.67, 0.67), bestD, best);
    best = checkEga(c, vec3(0.33, 0.33, 0.33), bestD, best);
    best = checkEga(c, vec3(0.33, 0.33, 1.00), bestD, best);
    best = checkEga(c, vec3(0.33, 1.00, 0.33), bestD, best);
    best = checkEga(c, vec3(0.33, 1.00, 1.00), bestD, best);
    best = checkEga(c, vec3(1.00, 0.33, 0.33), bestD, best);
    best = checkEga(c, vec3(1.00, 0.33, 1.00), bestD, best);
    best = checkEga(c, vec3(1.00, 1.00, 0.33), bestD, best);
    best = checkEga(c, vec3(1.00, 1.00, 1.00), bestD, best);
    return best;
  }

  vec3 quantizeVga(vec3 c, float ditherVal) {
    vec3 dc = clamp(c + ditherVal * 0.035, 0.0, 1.0);
    // 8-8-4 style 256-color palette with soft analog richness
    vec3 q = vec3(
      floor(dc.r * 7.0 + 0.5) / 7.0,
      floor(dc.g * 7.0 + 0.5) / 7.0,
      floor(dc.b * 3.0 + 0.5) / 3.0
    );
    return mix(c, q, 0.32);
  }

  vec3 fetchQuantized(float modeIdx, vec2 fragPx) {
    float px = modeIdx < 0.5 ? uCgaPx : (modeIdx < 1.5 ? uEgaPx : uVgaPx);
    vec2 snappedPx = floor(fragPx / px) * px + px * 0.5;
    vec2 uv = coverUv(snappedPx / uResolution, uResolution, uImgAspect);
    uv = clamp(uv, 0.0, 1.0);
    vec3 raw = texture2D(uMap, uv).rgb;
    float d = bayerMatrix(fragPx / px) - 0.5;

    if (modeIdx < 0.5) {
      vec3 dCol = clamp(raw + d * (uDither * 1.9), 0.0, 1.0);
      vec3 cga = nearestCga(dCol);
      float scan = 0.88 + 0.12 * step(0.5, fract(fragPx.y / (px * 1.5)));
      return cga * scan;
    } else if (modeIdx < 1.5) {
      // Boost saturation slightly so EGA 16-color hits vibrant blue/violet/amber/red bands instead of gray
      float lumE = dot(raw, vec3(0.299, 0.587, 0.114));
      vec3 satRaw = clamp(mix(vec3(lumE), raw, 2.05), 0.0, 1.0);
      satRaw = clamp((satRaw - 0.5) * 1.18 + 0.5, 0.0, 1.0);
      vec3 dCol = clamp(satRaw + d * (uDither * 1.05), 0.0, 1.0);
      vec3 ega = nearestEga(dCol);
      float scan = 0.93 + 0.07 * step(0.5, fract(fragPx.y / 3.0));
      return ega * scan;
    } else {
      return quantizeVga(raw, d);
    }
  }

  void main() {
    vec2 fragPx = vUv * uResolution;
    float t = clamp(uProgress, 0.0, 1.0);

    vec3 outCol;
    if (t < 0.5) {
      // Smooth diagonal-free wipe between CGA (t<=0.12) and EGA (t>=0.42)
      float w = smoothstep(0.10, 0.44, t);
      float split = vUv.x;
      vec3 colCga = fetchQuantized(0.0, fragPx);
      vec3 colEga = fetchQuantized(1.0, fragPx);
      float edge = smoothstep(w - 0.008, w + 0.008, split);
      outCol = mix(colEga, colCga, edge);
    } else {
      // Wipe between EGA (t<=0.58) and VGA 256 (t>=0.90)
      float w = smoothstep(0.56, 0.90, t);
      float split = vUv.x;
      vec3 colEga = fetchQuantized(1.0, fragPx);
      vec3 colVga = fetchQuantized(2.0, fragPx);
      float edge = smoothstep(w - 0.008, w + 0.008, split);
      outCol = mix(colVga, colEga, edge);
    }

    // Subtle edge vignette so chrome bezel frames the plate
    vec2 centered = vUv - 0.5;
    float vig = 1.0 - dot(centered * vec2(0.75, 0.92), centered * vec2(0.75, 0.92)) * 0.45;
    outCol *= clamp(vig, 0.65, 1.0);

    gl_FragColor = vec4(outCol, 1.0);
  }
`;

const geometry = new THREE.PlaneGeometry(2, 2);
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  depthWrite: false,
  depthTest: false,
});
const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

const dom = {
  modeDot: document.getElementById('mode-dot'),
  modeChip: document.getElementById('mode-chip'),
  bpp: document.getElementById('metric-bpp'),
  colors: document.getElementById('metric-colors'),
  res: document.getElementById('metric-res'),
  kicker: document.getElementById('era-kicker'),
  copy: document.getElementById('era-copy'),
  railStatus: document.getElementById('rail-status'),
  progress: document.getElementById('rail-progress'),
  scanLine: document.getElementById('scan-line'),
  stages: Array.from(document.querySelectorAll('.lut-stage')),
};

const MODES = [
  {
    key: 'cga',
    chip: 'LUT 01 / 03 · CGA MODE 4',
    dot: '#55ffff',
    bpp: '2 BPP',
    colors: '4 / 16',
    res: '320×200',
    kicker: 'IBM Color Graphics Adapter · 1981',
    kickerColor: '#55ffff',
    copy: 'Cyan–magenta phosphor crush with ordered 4×4 Bayer dithering.',
    railStatus: 'Active Bank: CGA Cyan–Magenta',
  },
  {
    key: 'ega',
    chip: 'LUT 02 / 03 · EGA 16-COLOR',
    dot: '#ffaa44',
    bpp: '4 BPP',
    colors: '16 / 64',
    res: '640×350',
    kicker: 'IBM Enhanced Graphics Adapter · 1984',
    kickerColor: '#ffaa44',
    copy: 'Expanded 16-swatch register stepping ridges into amber, violet, and slate.',
    railStatus: 'Active Bank: EGA 16-Swatch Index',
  },
  {
    key: 'vga',
    chip: 'LUT 03 / 03 · VGA 256-COLOR',
    dot: '#fff0c2',
    bpp: '8 BPP',
    colors: '256 / 262K',
    res: '1280×720',
    kicker: 'IBM Video Graphics Array · 1987',
    kickerColor: '#fff0c2',
    copy: 'Continuous 256-entry lookup table restoring full sunset tonal gradation.',
    railStatus: 'Active Bank: VGA 256 Full Spectrum',
  },
];

let activeIdx = -1;

function applyUI(t) {
  dom.progress.style.transform = `scaleX(${t.toFixed(4)})`;

  let idx = 0;
  if (t >= 0.74) idx = 2;
  else if (t >= 0.28) idx = 1;

  if (idx !== activeIdx) {
    activeIdx = idx;
    const m = MODES[idx];
    dom.modeChip.textContent = m.chip;
    dom.modeDot.style.background = m.dot;
    dom.modeDot.style.boxShadow = `0 0 10px ${m.dot}`;
    dom.bpp.textContent = m.bpp;
    dom.colors.textContent = m.colors;
    dom.res.textContent = m.res;
    dom.kicker.textContent = m.kicker;
    dom.kicker.style.color = m.kickerColor;
    dom.copy.textContent = m.copy;
    dom.railStatus.textContent = m.railStatus;

    dom.stages.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
    });
  }

  // Show luminous scan line only during active wipes
  let lineAlpha = 0;
  let lineX = 0;
  if (t > 0.11 && t < 0.43) {
    lineAlpha = Math.sin(((t - 0.11) / 0.32) * Math.PI);
    lineX = (t - 0.10) / 0.34;
  } else if (t > 0.57 && t < 0.89) {
    lineAlpha = Math.sin(((t - 0.57) / 0.32) * Math.PI);
    lineX = (t - 0.56) / 0.34;
  }
  dom.scanLine.style.opacity = lineAlpha.toFixed(3);
  dom.scanLine.style.left = `${(Math.min(Math.max(lineX, 0), 1) * 100).toFixed(2)}%`;
}

function renderFrame() {
  renderer.render(scene, camera);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  renderFrame();
}

const proxy = { t: 0 };

function updateProgress(val) {
  const clamped = Math.min(Math.max(val, 0), 1);
  uniforms.uProgress.value = clamped;
  applyUI(clamped);
  renderFrame();
}

const loader = new THREE.TextureLoader();
loader.load('/assets/depth-color.jpg', (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  uniforms.uMap.value = tex;
  if (tex.image && tex.image.width && tex.image.height) {
    uniforms.uImgAspect.value = tex.image.width / tex.image.height;
  }
  updateProgress(proxy.t);
});

window.addEventListener('resize', resize);
resize();
updateProgress(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => updateProgress(proxy.t),
  });
} else {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => updateProgress(self.progress),
  });
}
