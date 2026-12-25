import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('glCanvas');
const phasePill = document.getElementById('phasePill');
const tempVal = document.getElementById('tempVal');
const phaseFill = document.getElementById('phaseFill');
const velVal = document.getElementById('velVal');
const iceVal = document.getElementById('iceVal');
const sprayVal = document.getElementById('sprayVal');
const scrollCue = document.getElementById('scrollCue');
const lblFlow = document.getElementById('lblFlow');
const lblLock = document.getElementById('lblLock');
const lblThaw = document.getElementById('lblThaw');
const subtitle = document.getElementById('subtitle');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const photoTex = loader.load('/assets/abstract-05.jpg');
photoTex.colorSpace = THREE.SRGBColorSpace;
photoTex.minFilter = THREE.LinearFilter;
photoTex.magFilter = THREE.LinearFilter;

const noiseTex = loader.load('/assets/noise.png');
noiseTex.wrapS = THREE.RepeatWrapping;
noiseTex.wrapT = THREE.RepeatWrapping;
noiseTex.minFilter = THREE.LinearFilter;
noiseTex.magFilter = THREE.LinearFilter;

const uniforms = {
  uPhoto: { value: photoTex },
  uNoise: { value: noiseTex },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgAspect: { value: 1600 / 1000 },
  uProgress: { value: 0.0 },
  uTime: { value: 0.0 },
  uFreeze: { value: 0.0 },
  uThaw: { value: 0.0 },
  uFlowPhase: { value: 0.0 },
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

  uniform sampler2D uPhoto;
  uniform sampler2D uNoise;
  uniform vec2 uResolution;
  uniform float uImgAspect;
  uniform float uProgress;
  uniform float uTime;
  uniform float uFreeze;
  uniform float uThaw;
  uniform float uFlowPhase;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec2 hash22(vec2 p) {
    float n = hash21(p);
    return vec2(n, hash21(p + n + 19.19));
  }

  // Faceted Voronoi returning (edgeDist, cellId)
  vec3 voronoiCrystal(vec2 p) {
    vec2 n = floor(p);
    vec2 f = fract(p);
    float d1 = 8.0;
    float d2 = 8.0;
    float cid = 0.0;
    vec2 bestOffset = vec2(0.0);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g) * 0.85 + 0.075;
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          cid = hash21(n + g + 3.7);
          bestOffset = r;
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
    return vec3(sqrt(d2) - sqrt(d1), cid, atan(bestOffset.y, bestOffset.x));
  }

  vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
    vec2 outUv = uv;
    if (viewAspect > imgAspect) {
      float scale = imgAspect / viewAspect;
      outUv.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = viewAspect / imgAspect;
      outUv.x = (uv.x - 0.5) * scale + 0.5;
    }
    return outUv;
  }

  // Static frozen spray droplets layer
  float sprayLayer(vec2 uv, float density, float seed, float radiusMax) {
    vec2 grid = uv * vec2(density * 1.75, density);
    vec2 id = floor(grid);
    vec2 f = fract(grid) - 0.5;
    float rnd = hash21(id + seed);
    vec2 jitter = (hash22(id + seed * 3.1) - 0.5) * 0.62;
    float d = length(f - jitter);
    float rad = mix(0.055, radiusMax, fract(rnd * 17.3));
    float exists = step(0.66, rnd);
    return exists * (1.0 - smoothstep(rad * 0.35, rad, d));
  }

  // Realistic small teardrop beads + delicate thin trailing streak during thaw
  float dripBeads(vec2 uv, float cols, float speed, float seed) {
    float cx = uv.x * cols;
    float id = floor(cx);
    float fx = fract(cx) - 0.5;
    float rnd = hash21(vec2(id, seed));
    float fallRate = mix(0.45, 1.15, rnd);
    float yPos = fract(-uv.y * mix(1.4, 2.5, rnd) - uTime * speed * fallRate - rnd * 7.0);
    // Compact plump droplet head
    float dyHead = (yPos - 0.36) * 14.0;
    float dxHead = fx / mix(0.08, 0.14, rnd);
    float head = (1.0 - smoothstep(0.55, 1.0, length(vec2(dxHead, dyHead)))) * step(0.46, rnd);
    // Subtle translucent thin wet wake above the droplet
    float wake = smoothstep(0.18, 0.36, yPos) * (1.0 - smoothstep(0.36, 0.42, yPos))
               * (1.0 - smoothstep(0.0, 0.045, abs(fx))) * 0.28 * step(0.46, rnd);
    return max(head, wake);
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 pUv = coverUv(vUv, viewAspect, uImgAspect);

    // Base warm canyon photograph
    vec3 baseCol = texture2D(uPhoto, clamp(pUv, 0.0, 1.0)).rgb;

    // Slight cool/winter grade shift during freeze, golden wet richness during thaw
    vec3 winterTint = mix(baseCol, baseCol * vec3(0.76, 0.88, 1.08), uFreeze * 0.72);
    vec3 warmThaw = mix(winterTint, pow(max(winterTint, vec3(0.001)), vec3(1.16)) * vec3(1.14, 1.0, 0.90), uThaw * 0.65);

    // Waterfall channel centered right-of-headline (x around 0.62)
    float centerX = 0.62;
    float halfWidth = 0.255;
    float nEdgeL = texture2D(uNoise, vec2(vUv.x * 2.2, vUv.y * 1.4 - uFlowPhase * 0.35)).r;
    float nEdgeR = texture2D(uNoise, vec2(vUv.x * 2.2 + 0.4, vUv.y * 1.4 - uFlowPhase * 0.35)).r;

    float spread = 0.03 + (1.0 - vUv.y) * 0.045;
    float distX = abs(vUv.x - centerX);
    float edgeWobble = (nEdgeL - 0.5) * 0.065 + (nEdgeR - 0.5) * 0.03;
    float fallMask = 1.0 - smoothstep(halfWidth + spread - 0.055 + edgeWobble, halfWidth + spread + 0.045 + edgeWobble, distX);

    // Vertical bounds: slight lip at very top (0.94), plunge mist at bottom
    float topLip = smoothstep(0.985, 0.88, vUv.y);
    float sheetMask = fallMask * topLip;

    // Freeze widens icy frost rim slightly over canyon rock
    float frostRimMask = (1.0 - smoothstep(halfWidth + spread + 0.01, halfWidth + spread + 0.14, distX)) * uFreeze;
    float frostNoise = texture2D(uNoise, vUv * vec2(8.0, 5.0)).r;
    float frostRim = clamp((frostRimMask - sheetMask * 0.8) * smoothstep(0.32, 0.78, frostNoise) * 1.4, 0.0, 1.0);

    // ---- 1. FALLING WATER MOTION-BLUR STREAKS ----
    float flowScroll = uFlowPhase;
    float s1 = texture2D(uNoise, vec2(vUv.x * 16.0, vUv.y * 0.85 + flowScroll * 1.0)).r;
    float s2 = texture2D(uNoise, vec2(vUv.x * 34.0 + 0.37, vUv.y * 1.35 + flowScroll * 1.45)).r;
    float s3 = texture2D(uNoise, vec2(vUv.x * 68.0 + 0.71, vUv.y * 2.1 + flowScroll * 1.9)).r;
    float streaks = smoothstep(0.24, 0.88, s1 * 0.45 + s2 * 0.35 + s3 * 0.2);

    // Motion-blurred silky vertical refraction of the warm canyon behind the water
    vec2 flowRefract = vec2((s2 - 0.5) * 0.022, (s1 - 0.5) * 0.045);
    vec3 blurSum = vec3(0.0);
    for (int k = -2; k <= 2; k++) {
      float offY = float(k) * 0.026 * (1.0 - uFreeze * 0.92);
      blurSum += texture2D(uPhoto, clamp(pUv + flowRefract + vec2(0.0, offY), 0.0, 1.0)).rgb;
    }
    vec3 blurredRock = blurSum / 5.0;

    // Aerated top crest foam and rising base mist
    float crestFoam = smoothstep(0.76, 0.92, vUv.y) * smoothstep(0.99, 0.92, vUv.y) * (0.55 + 0.65 * s2);
    float mistNoise = texture2D(uNoise, vec2(vUv.x * 3.8 + uTime * 0.03, vUv.y * 3.0 - uTime * 0.06)).r;
    float plungeMist = smoothstep(0.32, 0.02, vUv.y) * (1.0 - smoothstep(0.18, 0.48, distX)) * (0.45 + 0.75 * mistNoise);

    vec3 waterTint = mix(vec3(0.58, 0.82, 0.90), vec3(0.94, 0.98, 1.0), streaks * 0.78 + crestFoam * 0.6);
    vec3 fallingCol = mix(blurredRock * vec3(0.84, 0.94, 1.02), waterTint, 0.42 + streaks * 0.40 + crestFoam * 0.35);

    // ---- 2. FROZEN CRYSTALLINE GLACIAL ICE (VERTICALLY FLUTED COLUMNS) ----
    vec2 iceScale = vec2(vUv.x * 24.0 * viewAspect, vUv.y * 4.2);
    vec3 vBig = voronoiCrystal(iceScale);
    vec3 vFine = voronoiCrystal(vec2(vUv.x * 38.0 * viewAspect, vUv.y * 11.5) + 7.1);

    // Vertically fluted waterfall ribs frozen solid inside glacial ice
    float ribsA = texture2D(uNoise, vec2(vUv.x * 19.0, vUv.y * 0.95)).r;
    float ribsB = texture2D(uNoise, vec2(vUv.x * 46.0 + 0.25, vUv.y * 1.85)).r;
    float ribsC = texture2D(uNoise, vec2(vUv.x * 84.0 + 0.61, vUv.y * 3.2)).r;
    float frozenRibs = smoothstep(0.22, 0.86, ribsA * 0.5 + ribsB * 0.34 + ribsC * 0.16);

    // Natural angular facet shading (subtle vertical organ-pipe ridges)
    float facetLight = 0.5 + 0.5 * cos(vBig.z - 0.9);
    float fineFacet = 0.5 + 0.5 * cos(vFine.z + 1.1);
    float crackMask = smoothstep(0.32, 0.78, ribsA);
    float crackLine = ((1.0 - smoothstep(0.0, 0.042, vBig.x)) * 0.65 + (1.0 - smoothstep(0.0, 0.032, vFine.x)) * 0.38) * (0.35 + 0.65 * crackMask);

    // Deep refraction of canyon rock behind thick frozen ice sheets
    vec2 iceRefract = vec2((ribsB - 0.5) * 0.025 + cos(vBig.z) * 0.012, (ribsA - 0.5) * 0.02);
    vec3 iceBg = texture2D(uPhoto, clamp(pUv + iceRefract, 0.0, 1.0)).rgb * vec3(0.46, 0.72, 0.96);

    vec3 iceDeep = vec3(0.10, 0.38, 0.62);
    vec3 iceMid = vec3(0.54, 0.84, 0.97);
    vec3 icePeak = vec3(0.95, 0.99, 1.0);

    vec3 iceBody = mix(iceBg, mix(iceDeep, iceMid, frozenRibs * 0.68 + facetLight * 0.32), 0.70);
    // Razor diamond glints & frozen crest foam caught solid
    float specGlint = pow(clamp(frozenRibs * 0.65 + facetLight * 0.45, 0.0, 1.0), 9.0) * 0.85;
    float glintDots = pow(clamp(smoothstep(0.62, 0.96, s3) * fineFacet, 0.0, 1.0), 5.0) * 1.15;
    float frozenCrest = smoothstep(0.75, 0.91, vUv.y) * smoothstep(0.99, 0.91, vUv.y) * (0.5 + 0.5 * ribsB);
    vec3 iceCol = iceBody + icePeak * (crackLine * 0.58 + specGlint + glintDots + frozenCrest * 0.52);

    // Static frozen spray droplets suspended around flanks and base
    float sprayHalo = (1.0 - smoothstep(halfWidth - 0.04, halfWidth + 0.25, distX)) * smoothstep(0.02, 0.22, vUv.y);
    float staticSpray = (sprayLayer(vUv, 28.0, 1.7, 0.16) + sprayLayer(vUv, 48.0, 9.3, 0.14) * 0.9) * sprayHalo;
    float baseSpray = sprayLayer(vUv, 34.0, 4.1, 0.19) * smoothstep(0.36, 0.04, vUv.y) * (1.0 - smoothstep(0.08, 0.42, distX));
    float allSpray = clamp(staticSpray + baseSpray, 0.0, 1.0);

    // ---- 3. THAW: TRANSLUCENT MELTING ICICLES + GLOSSY RIVULETS & DROPS ----
    float icicleColA = texture2D(uNoise, vec2(vUv.x * 16.0, 0.22)).r;
    float icicleColB = texture2D(uNoise, vec2(vUv.x * 40.0 + 0.2, 0.55)).r;
    float icicleLen = mix(0.42, 0.82, pow(icicleColA, 1.15) * 0.65 + icicleColB * 0.35);
    float icicleSoft = smoothstep(icicleLen - 0.07, icicleLen + 0.04, vUv.y);
    float icicleMask = icicleSoft * fallMask * smoothstep(0.985, 0.88, vUv.y);
    float icicleFlute = smoothstep(0.24, 0.90, ribsB * 0.65 + ribsC * 0.35);
    vec3 icicleCol = mix(mix(iceBg * 1.15, iceDeep * 1.25, 0.45), icePeak, 0.28 + icicleFlute * 0.54 + crackLine * 0.26);

    // Glossy translucent meltwater rivulets running smoothly down warm rock
    float rivNoise = texture2D(uNoise, vec2(vUv.x * 24.0, vUv.y * 0.65 + uTime * 0.24)).r;
    float rivFine = texture2D(uNoise, vec2(vUv.x * 54.0 + 0.3, vUv.y * 1.35 + uTime * 0.42)).r;
    float rivStream = smoothstep(0.48, 0.82, rivNoise * 0.62 + rivFine * 0.38);
    float rivMask = rivStream * fallMask * (1.0 - icicleMask * 0.65);
    float wetSpec = pow(clamp(rivFine * rivNoise, 0.0, 1.0), 3.0) * 1.35;
    vec3 rivCol = mix(warmThaw * vec3(0.56, 0.64, 0.72), vec3(0.96, 0.95, 0.92), 0.22 + wetSpec * 0.68);

    // Compact glistening falling teardrop beads below melting icicles
    float drops = max(dripBeads(vUv, 22.0, 0.32, 2.3), dripBeads(vUv, 36.0, 0.44, 8.7)) * fallMask * (1.0 - icicleMask * 0.7);
    vec3 dropCol = vec3(0.95, 0.99, 1.0);

    // Warm golden steam mist rising from thawed stone
    float thawMist = smoothstep(0.28, 0.02, vUv.y) * (1.0 - smoothstep(0.18, 0.46, distX)) * (0.4 + 0.6 * mistNoise);

    // ---- COMPOSITE THE 3 STATES ----
    vec3 col = warmThaw;

    // Wet darkened canyon edge immediately behind waterfall channel
    col = mix(col, col * vec3(0.70, 0.76, 0.82), sheetMask * (1.0 - uThaw * 0.55) * 0.45);

    // Phase 1: Falling silky water blur
    float fallAmt = (1.0 - uFreeze) * (1.0 - uThaw);
    col = mix(col, fallingCol, sheetMask * fallAmt);
    col = mix(col, vec3(0.90, 0.96, 1.0), plungeMist * 0.58 * fallAmt);

    // Phase 2: Frozen solid faceted glacial ice curtain
    float iceAmt = uFreeze * (1.0 - uThaw);
    col = mix(col, iceCol, sheetMask * iceAmt);
    // Frosted rock rim creeping outward
    col = mix(col, vec3(0.84, 0.94, 1.0), frostRim * 0.58);
    // Crisp suspended static spray droplets
    col = mix(col, vec3(0.96, 0.99, 1.0), allSpray * 0.92 * iceAmt);

    // Phase 3: Thawing icicles + dripping rivulets + falling beads + warm steam
    col = mix(col, rivCol, rivMask * 0.82 * uThaw);
    col = mix(col, icicleCol, icicleMask * 0.94 * uThaw);
    col = mix(col, dropCol, drops * 0.95 * uThaw);
    col = mix(col, vec3(1.0, 0.90, 0.78), thawMist * 0.42 * uThaw);

    // Subtle crisp optical vignette
    float vig = smoothstep(0.98, 0.36, length((vUv - vec2(0.56, 0.5)) * vec2(1.05, 1.15)));
    col *= mix(0.72, 1.04, vig);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

const proxy = { p: 0 };

function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function updatePhase(p) {
  uniforms.uProgress.value = p;

  // At p = 0.0 -> freeze = 0, thaw = 0 (Falling blur)
  // At p = 0.5 -> freeze = 1, thaw = 0 (Frozen cascade)
  // At p = 1.0 -> freeze = 0, thaw = 1 (Thaw dripping)
  const freeze = smooth(0.12, 0.44, p) * (1.0 - smooth(0.56, 0.86, p));
  const thaw = smooth(0.56, 0.92, p);

  uniforms.uFreeze.value = freeze;
  uniforms.uThaw.value = thaw;

  phaseFill.style.width = `${(p * 100).toFixed(1)}%`;
  scrollCue.style.opacity = `${1 - smooth(0.06, 0.3, p)}`;

  lblFlow.classList.toggle('on', p < 0.32);
  lblLock.classList.toggle('on', p >= 0.32 && p < 0.7);
  lblThaw.classList.toggle('on', p >= 0.7);

  if (freeze > 0.65) {
    phasePill.textContent = '02 · Frozen Cascade';
    phasePill.style.color = '#d9f4ff';
    tempVal.textContent = '-14.2°C';
    velVal.textContent = '0.0 m/s';
    iceVal.textContent = `${Math.round(freeze * 100)}%`;
    sprayVal.textContent = 'Locked Static';
    subtitle.textContent = 'Motion locks mid-air: sharp crystalline facets, fracture veins, and suspended ice droplets hold dead still.';
  } else if (thaw > 0.55) {
    phasePill.textContent = '03 · Thaw & Drip';
    phasePill.style.color = '#ffc398';
    tempVal.textContent = '+6.8°C';
    velVal.textContent = '5.9 m/s';
    iceVal.textContent = `${Math.round((1 - thaw) * 40 + 18)}%`;
    sprayVal.textContent = 'Melting Drops';
    subtitle.textContent = 'Warmth fractures the ice curtain into hanging icicles, heavy beaded droplets, and glossy meltwater streams.';
  } else {
    phasePill.textContent = '01 · Falling Blur';
    phasePill.style.color = '#9de2ff';
    tempVal.textContent = '+11.4°C';
    velVal.textContent = '8.4 m/s';
    iceVal.textContent = `${Math.round(freeze * 100)}%`;
    sprayVal.textContent = 'Motion Blur';
    subtitle.textContent = 'A torrential waterfall pours over canyon stone, locks into faceted crystal ice, then fractures back into dripping meltwater.';
  }
}

let lastT = performance.now();
let flowPhase = 0;

function tick(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;

  uniforms.uTime.value += dt;
  const speed = (1.0 - uniforms.uFreeze.value) * (0.48 + 0.18 * uniforms.uThaw.value);
  flowPhase += dt * speed;
  uniforms.uFlowPhase.value = flowPhase;

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}

window.addEventListener('resize', handleResize);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
updatePhase(0);
if (reduceMotion) {
  updatePhase(0.5);
  renderer.render(scene, camera);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => updatePhase(proxy.p),
  });
  requestAnimationFrame(tick);
}
