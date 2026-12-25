import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.6,
  vignetteStrength: 0.88,
  hotPixelDensity: 0.945,
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const badPixelGroup = document.getElementById('bad-pixel-map');
const BAD_COORDS = [
  { x: 256, y: 186, id: 'PX 104,88' },
  { x: 404, y: 214, id: 'PX 288,162' },
  { x: 816, y: 198, id: 'PX 514,94' },
  { x: 964, y: 312, id: 'PX 602,198' },
  { x: 358, y: 422, id: 'PX 221,284' },
  { x: 706, y: 454, id: 'PX 448,309' },
];

const badMarkers = BAD_COORDS.map((c) => {
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('transform', `translate(${c.x}, ${c.y})`);

  const box = document.createElementNS(SVG_NS, 'rect');
  box.setAttribute('x', '-9');
  box.setAttribute('y', '-9');
  box.setAttribute('width', '18');
  box.setAttribute('height', '18');
  box.setAttribute('fill', 'none');
  box.setAttribute('stroke', '#ff4558');
  box.setAttribute('stroke-width', '1.1');

  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('cx', '0');
  dot.setAttribute('cy', '0');
  dot.setAttribute('r', '2.5');
  dot.setAttribute('fill', '#ff5a6c');

  const label = document.createElementNS(SVG_NS, 'text');
  label.setAttribute('x', '13');
  label.setAttribute('y', '4');
  label.setAttribute('fill', '#ff8c98');
  label.setAttribute('font-family', 'var(--sans)');
  label.setAttribute('font-size', '9');
  label.setAttribute('font-weight', '600');
  label.setAttribute('letter-spacing', '0.8');
  label.textContent = c.id;

  g.append(box, dot, label);
  badPixelGroup.appendChild(g);
  return { g, box, xFrac: c.x / 1280 };
});

const canvas = document.getElementById('astro-canvas');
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
  uNoise: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgAspect: { value: 1600 / 1000 },
  uProgress: { value: 0 },
  uVignette: { value: CONFIG.vignetteStrength },
  uHotThresh: { value: CONFIG.hotPixelDensity },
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
  uniform sampler2D uNoise;
  uniform vec2 uResolution;
  uniform float uImgAspect;
  uniform float uProgress;
  uniform float uVignette;
  uniform float uHotThresh;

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

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float starField(vec2 uv, float scale, float density) {
    vec2 gv = uv * scale;
    vec2 id = floor(gv);
    vec2 f = fract(gv) - 0.5;
    float h = hash21(id);
    if (h < density) return 0.0;
    vec2 offset = vec2(hash21(id + 11.7) - 0.5, hash21(id + 27.3) - 0.5) * 0.6;
    float d = length(f - offset);
    float core = smoothstep(0.11, 0.0, d);
    float halo = exp(-d * 18.0) * 0.45;
    return (core + halo) * (0.5 + 0.5 * fract(h * 19.3));
  }

  float heroStar(vec2 uv, vec2 pos, float size) {
    vec2 d = (uv - pos) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    float dist = length(d);
    float core = exp(-dist * (90.0 / size));
    float spikeH = exp(-abs(d.y) * 260.0) * exp(-abs(d.x) * (16.0 / size));
    float spikeV = exp(-abs(d.x) * 260.0) * exp(-abs(d.y) * (16.0 / size));
    return core + (spikeH + spikeV) * 0.55;
  }

  void main() {
    vec2 uv = coverUv(vUv, uResolution, uImgAspect);
    vec3 baseNebula = texture2D(uMap, clamp(uv, 0.0, 1.0)).rgb;
    float n1 = texture2D(uNoise, fract(vUv * 4.2)).r;
    float n2 = texture2D(uNoise, fract(vUv * 11.5 + vec2(0.37, 0.61))).r;

    // Clean stacked deep-sky plate: rich black point, luminous nebula bloom, sharp stars
    vec3 clean = pow(max(baseNebula - vec3(0.055, 0.048, 0.062), 0.0), vec3(1.26)) * 1.18;
    clean += vec3(0.04, 0.14, 0.30) * pow(baseNebula.b, 2.2) * 0.52;
    clean += vec3(0.32, 0.09, 0.08) * pow(max(baseNebula.r - baseNebula.b * 0.38, 0.0), 1.8) * 0.85;

    float stars =
      starField(vUv, 52.0, 0.965) * 0.75 +
      starField(vUv, 108.0, 0.980) * 0.55 +
      starField(vUv, 210.0, 0.990) * 0.4;
    vec3 starColor = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.88, 0.74), n1);
    clean += starColor * stars * 1.15;

    float h1 = heroStar(vUv, vec2(0.34, 0.64), 1.35);
    float h2 = heroStar(vUv, vec2(0.73, 0.74), 1.0);
    float h3 = heroStar(vUv, vec2(0.71, 0.24), 0.85);
    clean += vec3(0.84, 0.94, 1.0) * (h1 + h2 * 0.85) + vec3(1.0, 0.82, 0.72) * h3 * 0.85;

    // Optical vignetting + dust donut shadows (pre-flat-field)
    vec2 centered = (vUv - 0.5) * vec2(1.05, 1.0);
    float r2 = dot(centered, centered);
    float vig = 1.0 - smoothstep(0.14, 0.66, r2) * uVignette;
    float donut1 = 1.0 - 0.28 * exp(-pow((length(vUv - vec2(0.24, 0.68)) - 0.048) / 0.012, 2.0));
    float donut2 = 1.0 - 0.24 * exp(-pow((length(vUv - vec2(0.78, 0.34)) - 0.036) / 0.010, 2.0));
    float flatField = clamp(vig * donut1 * donut2, 0.14, 1.0);

    // Raw sensor dark current + amp glow + read noise + bright red hot pixels
    vec3 raw = clean * 0.42 * flatField;
    // Muddy sky-glow haze lifting the black point
    raw += vec3(0.085, 0.072, 0.078) * flatField;
    // Right-corner thermal amp glow
    float amp = exp(-length((vUv - vec2(1.02, 0.02)) * vec2(1.2, 1.4)) * 2.4);
    raw += vec3(0.42, 0.14, 0.16) * amp;

    // Dense granular read noise
    float fineGrain = (hash21(floor(vUv * uResolution * 0.5)) - 0.5);
    raw += vec3(fineGrain * 0.14 + (n2 - 0.5) * 0.09);

    // Distinct red & amber hot pixels across sensor
    vec2 pxCell = floor(vUv * vec2(320.0, 180.0));
    float hp = hash21(pxCell);
    vec2 hpLocal = fract(vUv * vec2(320.0, 180.0)) - 0.5;
    float speck = smoothstep(0.48, 0.08, length(hpLocal));
    if (hp > 0.9935) {
      raw = mix(raw, vec3(1.0, 0.12, 0.18), speck * 0.98);
    } else if (hp > 0.989) {
      raw = mix(raw, vec3(1.0, 0.46, 0.18), speck * 0.8);
    } else if (hp > 0.985) {
      raw += vec3(0.65, 0.68, 0.78) * speck * 0.65;
    }

    // Subtle cosmic ray diagonal scratch
    float cr = abs((vUv.y - 0.68) - (vUv.x - 0.42) * 0.7);
    float crMask = smoothstep(0.0028, 0.0005, cr) * step(0.40, vUv.x) * step(vUv.x, 0.47);
    raw += vec3(1.0, 0.35, 0.42) * crMask * 0.95;

    // Mid-calibration state: dark subtracted (no red specks, cooler blue matrix, partial flat)
    vec3 midCal = mix(clean * 0.88 * mix(flatField, 1.0, 0.55), clean, 0.35);
    midCal += vec3(0.02, 0.05, 0.09) * (1.0 - flatField);

    // Sweep position driven by progress (0 -> raw, 0.5 -> dramatic bisecting calibration flash, 1 -> clean)
    float t = clamp(uProgress, 0.0, 1.0);
    float sweep = mix(-0.18, 1.18, t);
    float distToSweep = vUv.x - sweep;

    // Clean mask strictly left of sweep; raw strictly right of sweep
    float calMask = 1.0 - smoothstep(-0.02, 0.02, distToSweep);
    float settledClean = smoothstep(0.48, 0.96, t);
    vec3 leftSide = mix(midCal, clean, settledClean);

    // At t=0 force 100% raw; at t=1 force 100% clean
    vec3 color = mix(raw, leftSide, calMask);

    // Luminous calibration flash band peaking around mid-scroll (t=0.5)
    float flashPresence = sin(clamp(t, 0.0, 1.0) * 3.14159265);
    float bandCore = exp(-abs(distToSweep) * 72.0) * flashPresence;
    float bandHalo = exp(-abs(distToSweep) * 10.5) * flashPresence * 0.34;
    float flatGrid = smoothstep(0.96, 1.0, abs(sin(vUv.x * 95.0))) + smoothstep(0.96, 1.0, abs(sin(vUv.y * 54.0)));
    color += vec3(0.36, 0.84, 1.0) * bandHalo * (0.55 + 0.45 * flatGrid);
    color += vec3(0.88, 0.98, 1.0) * bandCore * 0.95;

    // Mild edge polish on final frame
    if (t > 0.9) {
      color *= 1.0 - smoothstep(0.55, 1.05, length(vUv - 0.5)) * 0.18;
    }

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
  })
);
scene.add(mesh);

const dom = {
  statusDot: document.getElementById('status-dot'),
  statusChip: document.getElementById('status-chip'),
  snr: document.getElementById('stat-snr'),
  hot: document.getElementById('stat-hot'),
  kicker: document.getElementById('kicker'),
  desc: document.getElementById('desc'),
  formula: document.getElementById('formula-banner'),
  scanLabel: document.getElementById('scan-label'),
  scanSvgLine: document.getElementById('scan-svg-line'),
  histFill: document.getElementById('hist-fill'),
  histLine: document.getElementById('hist-line'),
  histPeak: document.getElementById('hist-peak'),
  steps: Array.from(document.querySelectorAll('.step-card')),
};

function buildHistogram(t) {
  const pts = [];
  const peakX = 94 - t * 62; // shifts from muddy mid-gray (raw) to deep black (clean)
  const width = 34 - t * 18;
  const amp = 26 + t * 12;
  for (let i = 0; i <= 36; i++) {
    const x = (i / 36) * 180;
    const dx = (x - peakX) / width;
    let y = Math.exp(-dx * dx) * amp;
    // Secondary hot-pixel bump only when raw
    if (t < 0.7) {
      const hdx = (x - 152) / 14;
      y += Math.exp(-hdx * hdx) * (1 - t / 0.7) * 14;
    }
    pts.push([x, Math.max(3, 43 - y)]);
  }
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const fill = `${line} L 180 43 L 0 43 Z`;
  const strokeCol = t < 0.3 ? '#ff4558' : t < 0.7 ? '#6ce0ff' : '#85e0ff';
  const fillCol = t < 0.3 ? 'rgba(255,69,88,0.28)' : t < 0.7 ? 'rgba(108,224,255,0.24)' : 'rgba(133,224,255,0.22)';
  dom.histLine.setAttribute('d', line);
  dom.histLine.setAttribute('stroke', strokeCol);
  dom.histFill.setAttribute('d', fill);
  dom.histFill.setAttribute('fill', fillCol);
  dom.histPeak.textContent = `BG ${Math.round(4210 - t * 3840).toLocaleString('en-US')}`;
}

const STAGES = [
  {
    chip: 'RAW SUB-FRAME · UNCALIBRATED',
    dot: '#ff4558',
    kicker: 'Stage 01 · Raw Sensor Readout',
    desc: 'Hot pixels map as crimson specks under heavy optical vignetting and thermal amp glow.',
  },
  {
    chip: 'CALIBRATING · DARK SUBTRACT + FLAT',
    dot: '#6ce0ff',
    kicker: 'Stage 02 · Master Calibration Pass',
    desc: 'Subtracting dark current strips the red hot-pixel map while flat division lifts the corners.',
  },
  {
    chip: 'STACKED · 24×300s · CALIBRATED',
    dot: '#85ffbd',
    kicker: 'Stage 03 · Final Deep-Sky Plate',
    desc: 'Noise and dust donuts vanish as pinpoint stars and luminous nebula filaments bloom cleanly.',
  },
];

let activeStage = -1;

function applyUI(t) {
  const sweep = -0.18 + t * 1.36;
  const snr = (3.2 + Math.pow(t, 1.35) * 38.6).toFixed(1);
  const hotCount = Math.max(0, Math.round(428 * (1 - Math.min(t / 0.85, 1))));
  dom.snr.textContent = snr;
  dom.hot.textContent = String(hotCount);

  // Formula flash peaks right around t=0.5
  const flash = Math.sin(Math.min(Math.max(t, 0), 1) * Math.PI);
  const formulaAlpha = Math.pow(flash, 3.0) * (t > 0.25 && t < 0.75 ? 1 : 0);
  dom.formula.style.opacity = formulaAlpha.toFixed(3);

  // SVG sweep indicator line
  const showScan = t > 0.16 && t < 0.84;
  const scanX = Math.min(Math.max(sweep, 0.02), 0.98) * 1280;
  dom.scanLabel.style.opacity = showScan ? (flash * 0.92).toFixed(3) : '0';
  dom.scanSvgLine.setAttribute('x1', scanX.toFixed(1));
  dom.scanSvgLine.setAttribute('x2', scanX.toFixed(1));
  const labelGroup = dom.scanLabel.querySelector('rect');
  const labelText = dom.scanLabel.querySelector('text');
  const boxX = scanX > 1060 ? scanX - 154 : scanX + 12;
  labelGroup.setAttribute('x', boxX.toFixed(1));
  labelText.setAttribute('x', (boxX + 10).toFixed(1));

  // Bad pixel markers disappear as calibration sweep passes them
  for (const m of badMarkers) {
    const alive = Math.min(Math.max((m.xFrac - sweep + 0.06) / 0.08, 0), 1);
    const show = t < 0.9 ? alive : 0;
    m.g.style.opacity = show.toFixed(3);
  }

  buildHistogram(t);

  const stageIdx = t >= 0.72 ? 2 : t >= 0.28 ? 1 : 0;
  if (stageIdx !== activeStage) {
    activeStage = stageIdx;
    const s = STAGES[stageIdx];
    dom.statusChip.textContent = s.chip;
    dom.statusDot.style.background = s.dot;
    dom.statusDot.style.boxShadow = `0 0 10px ${s.dot}`;
    dom.kicker.textContent = s.kicker;
    dom.kicker.style.color = s.dot;
    dom.desc.textContent = s.desc;
    dom.steps.forEach((node, i) => node.classList.toggle('is-active', i === stageIdx));
  }
}

const proxy = { t: 0 };

function renderFrame() {
  renderer.render(scene, camera);
}

function updateProgress(val) {
  const clamped = Math.min(Math.max(val, 0), 1);
  uniforms.uProgress.value = clamped;
  applyUI(clamped);
  renderFrame();
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  renderFrame();
}

const loader = new THREE.TextureLoader();
let loaded = 0;
function onReady() {
  loaded += 1;
  if (loaded >= 2) updateProgress(proxy.t);
}

loader.load('/assets/abstract-01.jpg', (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  uniforms.uMap.value = tex;
  if (tex.image && tex.image.width && tex.image.height) {
    uniforms.uImgAspect.value = tex.image.width / tex.image.height;
  }
  onReady();
});

loader.load('/assets/noise.png', (tex) => {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms.uNoise.value = tex;
  onReady();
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
