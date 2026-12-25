import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Renderer, Program, Mesh, Triangle, Texture } from 'ogl';

gsap.registerPlugin(ScrollTrigger);

const STROKE_COUNT = 5;
const BRUSH_WIDTH = 0.165;
const BLEED_SPREAD = 0.085;
const MAX_DPR = 1.5;

const canvas = document.getElementById('gl-canvas');
const frame = document.getElementById('plate-frame');
const brushEl = document.getElementById('brush');
const pctEl = document.getElementById('readout-pct');
const stateEl = document.getElementById('readout-state');
const passEl = document.getElementById('meta-pass');
const fillEl = document.getElementById('progress-fill');
const stepEls = Array.from(document.querySelectorAll('.step'));

const VERT = /* glsl */ `
  attribute vec2 position;
  attribute vec2 uv;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  uniform sampler2D tPhoto;
  uniform sampler2D tNoise;
  uniform float uProgress;
  uniform float uBrushW;
  uniform float uBleed;
  uniform vec2 uRes;

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Evaluate one broad hake brush stroke with bristle streaks and wet bleed at the end
  vec3 strokeMask(vec2 uv, float yCenter, float tilt, float startP, float endP, float seed) {
    float raw = clamp((uProgress - startP) / (endP - startP), 0.0, 1.0);
    // Slight ease out so the stroke lands deliberately
    float head = mix(raw, 1.0 - pow(1.0 - raw, 1.65), 0.35);

    vec2 p = uv;
    p.y -= yCenter + (uv.x - 0.5) * tilt;

    float nLow = texture2D(tNoise, vec2(uv.x * 1.4 + seed, uv.y * 2.1 + seed * 0.7)).r;
    float nFine = texture2D(tNoise, vec2(uv.x * 5.2 + seed * 1.9, uv.y * 14.0 + seed)).r;
    float nGrain = texture2D(tNoise, vec2(uv.x * 2.8 + seed * 0.4, uv.y * 3.1)).r;

    // Slight organic edge wander along stroke borders
    float edgeWarp = (nLow - 0.5) * 0.058 + (nFine - 0.5) * 0.018;
    float halfH = uBrushW + edgeWarp;
    float dy = abs(p.y);

    // Bristle striations across the brush width
    float bristleWave = sin((p.y + seed * 0.3) * 195.0 + nLow * 6.0) * 0.5 + 0.5;
    float bristleGap = smoothstep(0.08, 0.72, bristleWave + nFine * 0.45);
    float bandMask = 1.0 - smoothstep(halfH * 0.66, halfH, dy);
    float inside = bandMask * (0.78 + 0.22 * bristleGap);

    // Active sweep coordinate: sweep cleanly past both edges so no saw-tooth notches remain at rest
    float activeGate = smoothstep(0.001, 0.035, raw);
    float xStart = -0.06 + (nLow - 0.5) * 0.025;
    float xEnd = mix(xStart, 1.14, head);
    // Feather the leading bristle edge unevenly
    float frontJitter = (nFine - 0.5) * 0.055 + (bristleWave - 0.5) * 0.048 + (nLow - 0.5) * 0.065;
    float xDist = xEnd - (uv.x + frontJitter);

    float strokeBody = smoothstep(-0.018, 0.045, xDist) * activeGate;
    float discharged = clamp(inside * strokeBody, 0.0, 1.0);

    // Wet capillary bleed halos right behind the brush end & along upper/lower margins
    float fadeDry = 1.0 - smoothstep(0.76, 1.0, raw);
    float frontBleed = exp(-pow((xDist - 0.012) / uBleed, 2.0)) * bandMask * activeGate * fadeDry;
    // Capillary pooling right at the scalloped wet edge where bleach reacts with indigo
    float edgeBleed = smoothstep(halfH * 0.58, halfH * 0.94, dy) * (1.0 - smoothstep(halfH * 0.94, halfH * 1.16, dy));
    edgeBleed *= smoothstep(-0.01, 0.04, xDist) * activeGate;

    float tideLine = edgeBleed * (0.38 + 0.62 * nGrain) * (0.45 + 0.55 * fadeDry);
    float wet = clamp(frontBleed * (0.65 + 0.7 * nGrain) + edgeBleed * fadeDry * 0.52, 0.0, 1.0);

    // Feathering halo just ahead of the wet bristle tip
    float halo = smoothstep(-0.05, 0.0, xDist) * (1.0 - smoothstep(0.0, 0.05, xDist)) * (1.0 - smoothstep(halfH * 0.7, halfH * 1.25, dy)) * activeGate * fadeDry;
    wet = max(wet, halo * 0.75);

    return vec3(discharged, wet, tideLine);
  }

  void main() {
    vec2 uv = vUv;

    // Sample rag paper texture at two scales for crisp cotton fiber grain
    float fiberA = texture2D(tNoise, uv * vec2(2.6, 1.7)).r;
    float fiberB = texture2D(tNoise, uv * vec2(8.5, 5.4) + 0.37).r;
    float paperTooth = (fiberA * 0.62 + fiberB * 0.38) - 0.5;

    // Source photograph (cover-fit already matched to 16:10 plate)
    vec3 photo = texture2D(tPhoto, uv).rgb;
    float lum = luma(photo);

    // High-contrast reverse discharge value: highlights strip cleanly to white,
    // shadows retain rich dyed Prussian-indigo body
    float tone = smoothstep(0.08, 0.88, lum);
    float lift = pow(tone, 0.86);

    // Dyed dark indigo-charcoal rag stock (before bleach lands)
    vec3 indigoDeep = vec3(0.055, 0.082, 0.138);
    vec3 indigoMid = vec3(0.115, 0.168, 0.258);
    vec3 dyedPlate = mix(indigoDeep, indigoMid, lum * 0.38 + 0.12);
    dyedPlate += paperTooth * 0.055;
    // Slight dark edge burn on uncut dyed sheet
    vec2 edgeD = min(uv, 1.0 - uv);
    float vignette = smoothstep(0.0, 0.09, min(edgeD.x, edgeD.y));
    dyedPlate *= mix(0.82, 1.0, vignette);

    // Bleached discharge palette: warm bone cream where bleach lifts the pigment,
    // subtle sepia-ochre tint in midtones, deep unbleached indigo in dark valleys
    vec3 creamWhite = vec3(0.96, 0.94, 0.88);
    vec3 warmBleach = vec3(0.89, 0.78, 0.64);
    vec3 slateIndigo = vec3(0.11, 0.16, 0.25);

    vec3 dischargedCol = mix(slateIndigo, warmBleach, smoothstep(0.06, 0.56, lift));
    dischargedCol = mix(dischargedCol, creamWhite, smoothstep(0.46, 0.92, lift));
    // Hint of original photograph warmth surviving the strip
    dischargedCol = mix(dischargedCol, photo * 1.12, 0.16);
    dischargedCol += paperTooth * 0.05;

    // Combine 5 overlapping horizontal strokes (top -> bottom)
    vec3 s0 = strokeMask(uv, 0.90, -0.022, 0.03, 0.30, 0.11);
    vec3 s1 = strokeMask(uv, 0.70,  0.018, 0.19, 0.48, 0.37);
    vec3 s2 = strokeMask(uv, 0.50, -0.016, 0.35, 0.66, 0.63);
    vec3 s3 = strokeMask(uv, 0.30,  0.020, 0.53, 0.84, 0.82);
    vec3 s4 = strokeMask(uv, 0.10, -0.018, 0.69, 0.97, 0.95);

    float dischargeAmt = max(max(max(s0.x, s1.x), max(s2.x, s3.x)), s4.x);
    float wetFront = max(max(max(s0.y, s1.y), max(s2.y, s3.y)), s4.y);
    float tide = max(max(max(s0.z, s1.z), max(s2.z, s3.z)), s4.z);

    // Slight capillary expansion around the wet edge softens discharge into dye
    float organicMix = smoothstep(0.05, 0.85, dischargeAmt + paperTooth * 0.08 * dischargeAmt);

    // Chemical oxidation ring: sodium hypochlorite flashes indigo -> warm amber-rust
    // before resolving to pure bleached bone white
    vec3 oxidAmber = vec3(0.86, 0.49, 0.21);
    vec3 oxidDark = vec3(0.035, 0.055, 0.10);

    vec3 col = mix(dyedPlate, dischargedCol, organicMix);

    // Darkened wet indigo soaking rim just outside the brushed zone
    float wetRing = wetFront * (1.0 - smoothstep(0.45, 0.95, dischargeAmt));
    col = mix(col, oxidDark, wetRing * 0.62);

    // Glowing amber oxidation bleed right along the wet brush edge
    float amberBand = wetFront * smoothstep(0.18, 0.72, dischargeAmt) * (1.0 - smoothstep(0.84, 1.0, dischargeAmt));
    col = mix(col, oxidAmber, amberBand * 0.72);

    // Dried capillary tide-lines where overlapping passes met
    col = mix(col, mix(oxidAmber, oxidDark, 0.48), tide * 0.26 * (1.0 - smoothstep(0.95, 1.0, uProgress) * 0.25));

    // Tiny round bleached micro-droplets kicked off by the wet bristle ends
    vec2 dropGrid = uv * vec2(150.0, 96.0);
    float dropId = hash21(floor(dropGrid));
    float dropDist = length(fract(dropGrid) - 0.5);
    float dropShape = 1.0 - smoothstep(0.14, 0.28, dropDist);
    float dropZone = smoothstep(0.08, 0.62, wetFront) * (1.0 - dischargeAmt);
    if (dropId > 0.985 && dropZone > 0.18) {
      col = mix(col, warmBleach, 0.72 * dropZone * dropShape);
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

// Stroke metadata matching shader positions for the physical brush SVG overlay
const STROKES = [
  { y: 0.90, tilt: -0.022, start: 0.03, end: 0.30 },
  { y: 0.70, tilt: 0.018, start: 0.19, end: 0.48 },
  { y: 0.50, tilt: -0.016, start: 0.35, end: 0.66 },
  { y: 0.30, tilt: 0.020, start: 0.53, end: 0.84 },
  { y: 0.10, tilt: -0.018, start: 0.69, end: 0.97 },
];

const renderer = new Renderer({
  canvas,
  alpha: false,
  antialias: true,
  dpr: Math.min(window.devicePixelRatio || 1, MAX_DPR),
});
const gl = renderer.gl;
gl.clearColor(0.055, 0.082, 0.138, 1);

function makeFallbackTexture(r, g, b, repeat = false) {
  const tex = new Texture(gl, {
    image: new Uint8Array([r, g, b, 255]),
    width: 1,
    height: 1,
    generateMipmaps: false,
    minFilter: gl.LINEAR,
    magFilter: gl.LINEAR,
    wrapS: repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    wrapT: repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
  });
  return tex;
}

const photoTex = makeFallbackTexture(18, 26, 44, false);
const noiseTex = makeFallbackTexture(128, 128, 128, true);

const geometry = new Triangle(gl);
const program = new Program(gl, {
  vertex: VERT,
  fragment: FRAG,
  uniforms: {
    tPhoto: { value: photoTex },
    tNoise: { value: noiseTex },
    uProgress: { value: 0 },
    uBrushW: { value: BRUSH_WIDTH },
    uBleed: { value: BLEED_SPREAD },
    uRes: { value: [840, 525] },
  },
});

const mesh = new Mesh(gl, { geometry, program });
const proxy = { p: 0 };

function resize() {
  const rect = frame.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  renderer.setSize(w, h);
  program.uniforms.uRes.value = [w, h];
  render();
}

function updateBrushOverlay(p) {
  // Find the most prominent active stroke mid-flight
  let active = null;
  let activeRaw = 0;
  for (let i = STROKES.length - 1; i >= 0; i--) {
    const s = STROKES[i];
    if (p >= s.start && p <= s.end) {
      active = s;
      activeRaw = (p - s.start) / (s.end - s.start);
      break;
    }
  }

  if (!active || p < 0.04 || p > 0.965) {
    brushEl.style.opacity = '0';
    return;
  }

  const head = activeRaw * 0.65 + (1 - Math.pow(1 - activeRaw, 1.65)) * 0.35;
  const xPct = (-0.06 + (1.14 - -0.06) * head) * 100;
  // Convert UV Y (0 bottom, 1 top) to CSS top %
  const yUv = active.y + (xPct / 100 - 0.5) * active.tilt;
  const yPct = (1 - yUv) * 100;

  const alpha =
    Math.min(1, activeRaw / 0.14) * Math.min(1, (1 - activeRaw) / 0.12) * Math.min(1, (0.965 - p) / 0.08);
  const wobble = Math.sin(p * 42) * 1.8 - 2.5;

  brushEl.style.left = `${xPct.toFixed(2)}%`;
  brushEl.style.top = `${yPct.toFixed(2)}%`;
  brushEl.style.transform = `translate(-14%, -50%) rotate(${wobble.toFixed(2)}deg)`;
  brushEl.style.opacity = Math.max(0, Math.min(1, alpha)).toFixed(3);
}

function updateUI(p) {
  const pct = Math.round(p * 100);
  pctEl.textContent = `${pct}%`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;

  let activeStep = 0;
  let stateText = 'Dyed';
  if (p >= 0.86) {
    activeStep = 2;
    stateText = 'Stripped';
  } else if (p >= 0.06) {
    activeStep = 1;
    stateText = 'Wet Bleed';
  }

  stateEl.textContent = stateText;
  stepEls.forEach((el, idx) => {
    el.classList.toggle('active', idx === activeStep);
  });

  let completedPasses = 0;
  for (const s of STROKES) {
    if (p >= s.start + 0.02) completedPasses++;
  }
  passEl.textContent = `Pass ${completedPasses} / ${STROKES.length}`;
}

function render() {
  const p = Math.max(0, Math.min(1, proxy.p));
  program.uniforms.uProgress.value = p;
  renderer.render({ scene: mesh });
  updateBrushOverlay(p);
  updateUI(p);
}

function loadImageTexture(src, tex) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      tex.image = img;
      tex.needsUpdate = true;
      resolve();
    };
    img.onerror = () => resolve();
    img.src = src;
  });
}

window.addEventListener('resize', resize);
resize();

Promise.all([
  loadImageTexture('/assets/depth-color.jpg', photoTex),
  loadImageTexture('/assets/noise.png', noiseTex),
]).then(() => {
  render();
});

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: prefersReduced ? false : 0.65,
  },
  onUpdate: render,
});

// Ensure first frame renders accurately even before scroll events
render();
