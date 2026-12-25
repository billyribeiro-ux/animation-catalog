import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const FOXING_PEAK = 0.5;
const COLONY_SCALE = 11.5;
const GHOST_STRENGTH = 0.34;
const PLATE_URL = '/assets/abstract-07.jpg';

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const dotEl = document.querySelector('[data-dot]');
const coverEl = document.querySelector('[data-cover]');
const bathEl = document.querySelector('[data-bath]');
const fillEl = document.querySelector('[data-fill]');
const noteEl = document.querySelector('[data-note]');
const hintEl = document.querySelector('[data-hint]');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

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

  uniform sampler2D uPlate;
  uniform vec2 uRes;
  uniform float uProgress;
  uniform float uColonyScale;
  uniform float uGhostStrength;
  uniform float uPlateAspect;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec2 hash22(vec2 p) {
    float n = hash21(p);
    return vec2(n, hash21(p + n + 19.19));
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += amp * vnoise(p);
      p = rot * p * 2.07 + vec2(13.1, 7.7);
      amp *= 0.49;
    }
    return v;
  }

  // Cellular distance giving organic spore centers and surrounding halos
  vec2 sporeCells(vec2 p) {
    vec2 g = floor(p);
    vec2 f = fract(p);
    float d1 = 8.0;
    float cellSeed = 0.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        vec2 r = hash22(g + o);
        vec2 diff = o + r * 0.88 + 0.06 - f;
        float dist = length(diff);
        if (dist < d1) {
          d1 = dist;
          cellSeed = hash21(g + o + 31.7);
        }
      }
    }
    return vec2(d1, cellSeed);
  }

  float sdBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }

  void main() {
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 screen = (vUv - 0.5) * vec2(aspect, 1.0);

    // Rich dark walnut conservation desk backdrop
    float deskVig = length(screen * vec2(0.62, 0.92));
    vec3 deskBase = mix(vec3(0.145, 0.122, 0.104), vec3(0.062, 0.053, 0.047), smoothstep(0.12, 1.05, deskVig));
    float deskGrain = fbm(vUv * vec2(18.0, 9.0)) * 0.018 + hash21(floor(vUv * uRes * 0.5)) * 0.01;
    vec3 desk = deskBase + deskGrain - 0.01;

    // Subtle brass desk registration crosshair hairline on empty left/right margins
    float plateCenterX = aspect > 0.95 ? 0.165 * aspect : 0.0;
    float plateCenterY = aspect > 0.95 ? 0.0 : -0.09;
    float sheetH = aspect > 0.95 ? 0.395 : 0.31;
    float sheetW = min(sheetH * 1.42, aspect * (aspect > 0.95 ? 0.31 : 0.44));
    sheetH = sheetW / 1.42;

    vec2 sheetHalf = vec2(sheetW, sheetH);
    vec2 pSheet = screen - vec2(plateCenterX, plateCenterY);

    // Gentle physical sheet lift during conservation bloom
    float bloomPhase = smoothstep(0.02, 0.48, uProgress) * (1.0 - smoothstep(0.56, 0.98, uProgress));
    float washProgress = smoothstep(0.50, 0.98, uProgress);
    float sheetLift = 1.0 + bloomPhase * 0.012;
    vec2 pLift = pSheet / sheetLift;

    // Subtle deckled paper edge perturbation
    float edgeWobble = (fbm(pLift * 28.0 + 4.3) - 0.5) * 0.0042 + (vnoise(pLift * 95.0) - 0.5) * 0.0014;
    float dSheet = sdBox(pLift, sheetHalf) + edgeWobble;

    // Realistic layered soft drop shadow on the baize desk
    vec2 shOff = vec2(-0.016, 0.020) * (1.0 + bloomPhase * 0.4);
    float dShadow = sdBox(pSheet + shOff, sheetHalf * sheetLift);
    float shadowWide = 1.0 - smoothstep(-0.015, 0.068, dShadow);
    float shadowTight = 1.0 - smoothstep(-0.004, 0.018, dShadow);
    desk *= 1.0 - shadowWide * 0.52 - shadowTight * 0.30;

    // Subtle paper-side thickness highlight
    float edgeMask = 1.0 - smoothstep(-0.0015, 0.0018, dSheet);

    if (edgeMask <= 0.001) {
      // Subtle ambient desk sheen near the upper-left light
      float pool = 1.0 - smoothstep(0.0, 1.2, length(pSheet - vec2(-0.22, 0.25)));
      desk += vec3(0.045, 0.036, 0.024) * pool * (0.65 + 0.35 * washProgress);
      gl_FragColor = vec4(desk, 1.0);
      return;
    }

    // Sheet-normalized UVs in [0, 1]
    vec2 sUv = (pLift / sheetHalf) * 0.5 + 0.5;
    vec2 centered = sUv - 0.5;

    // Generous cotton-rag margins so foxing colonies read dramatically on ivory
    vec2 margin = vec2(0.115, 0.14);
    vec2 artMin = margin;
    vec2 artMax = 1.0 - margin;
    vec2 artUv = (sUv - artMin) / (artMax - artMin);
    float insideArt = step(0.0, artUv.x) * step(artUv.x, 1.0) * step(0.0, artUv.y) * step(artUv.y, 1.0);

    // Paper fiber micro-texture
    float fiberA = fbm(sUv * vec2(52.0, 38.0));
    float fiberB = vnoise(sUv * vec2(170.0, 28.0)) * 0.5 + vnoise(sUv * vec2(32.0, 160.0)) * 0.5;
    float paperGrain = (fiberA - 0.5) * 0.045 + (fiberB - 0.5) * 0.026;

    // Age phase progression:
    // 0.00 -> clean ivory rag sheet
    // 0.50 -> maximum rust-brown colony bloom invading margins & inner plate
    // 1.00 -> conservation-washed brighter buffered ivory with faint ghost marks
    float ageIn = smoothstep(0.04, 0.49, uProgress);
    float ageFactor = ageIn * (1.0 - washProgress);

    // Base paper tones for the three archival states
    vec3 ivoryClean = vec3(0.946, 0.916, 0.858);
    vec3 ivoryAged = vec3(0.865, 0.790, 0.658);
    vec3 ivoryRestored = vec3(0.922, 0.908, 0.884);
    vec3 paperCol = mix(ivoryClean, ivoryAged, ageIn);
    paperCol = mix(paperCol, ivoryRestored, washProgress);
    paperCol += paperGrain;

    // Subtle damp tide-line staining creeping from outer edges during aging
    float edgeDist = min(min(sUv.x, 1.0 - sUv.x), min(sUv.y, 1.0 - sUv.y));
    float warpN = fbm(sUv * 6.5 + vec2(2.4, 8.1));
    float tideBand = 1.0 - smoothstep(0.02, 0.24 + warpN * 0.14, edgeDist);
    float tideLine = (1.0 - smoothstep(0.0, 0.006, abs(edgeDist - (0.09 + warpN * 0.085)))) * 0.48;
    paperCol = mix(paperCol, paperCol * vec3(0.82, 0.68, 0.50), tideBand * ageFactor * 0.55);
    paperCol = mix(paperCol, paperCol * vec3(0.76, 0.60, 0.44), tideLine * ageFactor * 0.65);

    // Faint tide ghost left on restored sheet
    float tideGhost = (tideBand * 0.22 + tideLine * 0.35) * washProgress * uGhostStrength;
    paperCol = mix(paperCol, vec3(0.80, 0.71, 0.58), tideGhost);

    // Subtle blind-debossed platemark border just outside the printed image
    vec2 plateBoxHalf = (artMax - artMin) * 0.5 + vec2(0.014, 0.018);
    float dPlateMark = sdBox(centered, plateBoxHalf);
    float plateShadow = 1.0 - smoothstep(0.0, 0.004, abs(dPlateMark - 0.001));
    float plateHi = 1.0 - smoothstep(0.0, 0.003, abs(dPlateMark + 0.002));
    paperCol -= plateShadow * 0.045;
    paperCol += plateHi * 0.028;

    // Sample lithograph artwork (cover fit inside the inner plate rectangle)
    vec3 sheetCol = paperCol;
    if (insideArt > 0.5) {
      float boxAspect = ((artMax.x - artMin.x) * sheetW) / ((artMax.y - artMin.y) * sheetH);
      vec2 covUv = artUv - 0.5;
      if (boxAspect > uPlateAspect) {
        covUv.y *= uPlateAspect / boxAspect;
      } else {
        covUv.x *= boxAspect / uPlateAspect;
      }
      covUv += 0.5;
      vec3 ink = texture2D(uPlate, clamp(covUv, 0.002, 0.998)).rgb;
      // Blend ink subtly into cotton rag texture so it prints like a real lithograph
      vec3 printed = ink * (paperCol / vec3(0.935, 0.908, 0.856));
      // Slight yellowing / contrast loss during aging, crisp gentle revival on wash
      printed = mix(printed, printed * vec3(0.94, 0.86, 0.74) + vec3(0.04, 0.02, 0.0), ageFactor * 0.25);
      printed = mix(printed, ink * 0.985 + paperGrain * 0.55, washProgress * 0.65);
      sheetCol = printed;
    }

    // Build multi-scale organic foxing colonies
    vec2 warp = vec2(fbm(sUv * 4.8 + 1.2), fbm(sUv * 4.8 + 9.4)) - 0.5;
    vec2 fUv = sUv * vec2(1.42, 1.0) + warp * 0.095;

    // Large colonization clusters biased strongly toward the four margins
    float clusterField = fbm(sUv * vec2(4.2, 3.1) + warp * 0.45);
    float cornerBias = (1.0 - smoothstep(0.04, 0.46, edgeDist)) * 0.88 + 0.24 * (1.0 - smoothstep(0.25, 0.65, length(centered)));
    float growth = ageIn;
    // As scroll approaches 0.5, colonies push from margins into the printed plate
    float inwardThreshold = mix(1.06, 0.30, pow(growth, 0.85));
    float colonyZone = 1.0 - smoothstep(inwardThreshold - 0.22, inwardThreshold, 1.0 - (cornerBias * 0.82 + clusterField * 0.62));

    // Three scales of cellular foxing specks (macro blooms, mid dots, fine pinpricks)
    vec2 cMacro = sporeCells(fUv * (uColonyScale * 0.58) + vec2(3.1, 7.2));
    vec2 cMid   = sporeCells(fUv * uColonyScale + vec2(12.4, 2.8));
    vec2 cFine  = sporeCells(fUv * (uColonyScale * 2.25) + vec2(5.7, 15.3));

    float speckMacroR = mix(0.08, 0.34, cMacro.y) * colonyZone;
    float speckMidR   = mix(0.06, 0.26, cMid.y)   * smoothstep(0.10, 0.72, colonyZone + 0.14);
    float speckFineR  = mix(0.04, 0.19, cFine.y)  * smoothstep(0.05, 0.65, colonyZone + 0.22);

    // Organic feathered alpha per scale
    float nEdge = (fbm(sUv * 36.0) - 0.5) * 0.085;
    float haloMacro = 1.0 - smoothstep(speckMacroR * 0.22, speckMacroR * 1.48 + 0.02, cMacro.x + nEdge);
    float coreMacro = 1.0 - smoothstep(speckMacroR * 0.04, speckMacroR * 0.58, cMacro.x + nEdge * 0.5);

    float haloMid   = 1.0 - smoothstep(speckMidR * 0.18, speckMidR * 1.32 + 0.015, cMid.x + nEdge * 0.7);
    float coreMid   = 1.0 - smoothstep(speckMidR * 0.02, speckMidR * 0.48, cMid.x + nEdge * 0.35);

    float coreFine  = 1.0 - smoothstep(speckFineR * 0.04, speckFineR * 0.72, cFine.x);

    // Active rust-brown pigment field (heaviest at p = 0.50)
    float activeMask = clamp(
      max(max(haloMacro * 0.85, haloMid * 0.78), coreFine * 0.75) * ageFactor,
      0.0,
      1.0
    );
    float activeCore = clamp(
      max(max(coreMacro, coreMid * 0.92), coreFine * 0.72) * ageFactor,
      0.0,
      1.0
    );

    // Rich botanical rust palette: amber halo -> burnt sienna -> dark iron umber nucleus
    vec3 colHalo   = vec3(0.68, 0.40, 0.17);
    vec3 colRust   = vec3(0.45, 0.19, 0.065);
    vec3 colUmber  = vec3(0.24, 0.092, 0.032);

    vec3 stainCol = mix(colHalo, colRust, clamp(activeCore * 1.15 + haloMid * 0.35, 0.0, 1.0));
    stainCol = mix(stainCol, colUmber, smoothstep(0.35, 0.95, coreMacro + coreMid * 0.45));

    // Apply dense rust blooms with multiply-like darkening so underlying ink shows organically
    float inkAtten = mix(1.0, 0.82, insideArt);
    sheetCol = mix(sheetCol, sheetCol * (0.28 + 0.72 * stainCol / vec3(0.62, 0.42, 0.25)), activeMask * 0.74 * inkAtten);
    sheetCol = mix(sheetCol, stainCol, activeCore * 0.86);

    // Conservation wash sweep front (moves diagonally top-left to bottom-right between 0.50 and 0.92)
    float sweepCoord = sUv.x * 0.72 + (1.0 - sUv.y) * 0.28 + (warpN - 0.5) * 0.12;
    float sweepPos = mix(-0.18, 1.24, smoothstep(0.50, 0.94, uProgress));
    float washSheen = (1.0 - smoothstep(0.0, 0.11, abs(sweepCoord - sweepPos))) * step(0.505, uProgress) * (1.0 - smoothstep(0.90, 0.99, uProgress));
    sheetCol += vec3(0.10, 0.13, 0.15) * washSheen * 0.55;

    // Ghost marks left on the restored sheet (p = 1.0): unmistakably delicate pale sepia rings
    // & bleached centers where the largest colonies once sat — clearly distinct from clean p = 0!
    float ghostWave = smoothstep(0.54, 0.92, uProgress);
    float ghostRingMacro = smoothstep(speckMacroR * 0.45, speckMacroR * 0.95, cMacro.x + nEdge * 0.5)
                         * (1.0 - smoothstep(speckMacroR * 0.95, speckMacroR * 1.48, cMacro.x + nEdge * 0.5));
    float ghostRingMid = smoothstep(speckMidR * 0.35, speckMidR * 0.85, cMid.x)
                       * (1.0 - smoothstep(speckMidR * 0.85, speckMidR * 1.32, cMid.x));
    float ghostFill = (haloMacro * 0.46 + haloMid * 0.32 + ghostRingMacro * 0.95 + ghostRingMid * 0.65) * colonyZone;
    // Also a few tiny pale pinprick ghosts across the upper-right and bottom-left margins
    float pinGhost = coreMid * 0.55 * colonyZone;
    float ghostAlpha = clamp((ghostFill * 0.56 + pinGhost * 0.34) * uGhostStrength * ghostWave, 0.0, 0.34);

    vec3 ghostCol = mix(vec3(0.80, 0.68, 0.53), vec3(0.68, 0.54, 0.40), ghostRingMacro + pinGhost * 0.5);
    sheetCol = mix(sheetCol, ghostCol, ghostAlpha * mix(1.0, 0.55, insideArt));

    // Faint archival pencil plate mark on lower ivory margin
    float edgeBevel = smoothstep(-0.012, 0.0, dSheet);
    sheetCol *= 1.0 - edgeBevel * 0.08;

    // Gentle overhead museum raking light
    float lightFalloff = 1.0 + 0.045 * (0.5 - sUv.x) + 0.035 * (sUv.y - 0.5);
    sheetCol *= lightFalloff;

    // Slight paper border crispness
    float finalEdge = 1.0 - smoothstep(-0.002, 0.0018, dSheet);
    vec3 outCol = mix(desk, sheetCol, finalEdge);

    // Subtle filmic grain
    outCol += (hash21(vUv * uRes + uProgress * 17.0) - 0.5) * 0.008;

    gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
  }
`;

const fallbackTex = new THREE.DataTexture(new Uint8Array([242, 236, 224, 255]), 1, 1);
fallbackTex.needsUpdate = true;

const uniforms = {
  uPlate: { value: fallbackTex },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uProgress: { value: 0 },
  uColonyScale: { value: COLONY_SCALE },
  uGhostStrength: { value: GHOST_STRENGTH },
  uPlateAspect: { value: 1.6 },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function render() {
  renderer.render(scene, camera);
}

function updateReadout(p) {
  const peak = Math.sin(Math.min(Math.max(p, 0), 1) * Math.PI);
  const coverPct = p <= 0.5
    ? Math.round(gsap.utils.clamp(0, 1, p / FOXING_PEAK) * 72)
    : Math.round(gsap.utils.interpolate(72, 11, (p - FOXING_PEAK) / (1 - FOXING_PEAK)));
  const bathPct = Math.round(gsap.utils.clamp(0, 1, (p - 0.5) / 0.46) * 100);

  coverEl.textContent = p > 0.85 ? `${coverPct}% ghost` : `${coverPct}%`;
  bathEl.textContent = `${bathPct}%`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
  hintEl.style.opacity = `${Math.max(0, 1 - p * 4).toFixed(3)}`;

  if (p < 0.24) {
    phaseEl.textContent = 'Clean Ivory';
    dotEl.style.background = '#e5dcc9';
    noteEl.textContent = 'Rag pH 7.4 · unbleached archival sheet';
  } else if (p < 0.76) {
    phaseEl.textContent = 'Colony Bloom';
    dotEl.style.background = '#b85b27';
    noteEl.textContent = `Iron-oxide spores · ${Math.round(peak * 100)}% active margin spread`;
  } else {
    phaseEl.textContent = 'Restored Sheet';
    dotEl.style.background = '#9ec0b5';
    noteEl.textContent = 'Deacidified bath · faint sepia ghost rings retained';
  }
}

const proxy = { p: 0 };

function applyProgress(p) {
  uniforms.uProgress.value = p;
  updateReadout(p);
  render();
}

const loader = new THREE.TextureLoader();
loader.load(PLATE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms.uPlate.value = tex;
  if (tex.image && tex.image.width && tex.image.height) {
    uniforms.uPlateAspect.value = tex.image.width / tex.image.height;
  }
  applyProgress(proxy.p);
});

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (prefersReduced) {
  applyProgress(0.5);
  window.addEventListener('scroll', () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    proxy.p = gsap.utils.clamp(0, 1, window.scrollY / maxScroll);
    applyProgress(proxy.p);
  }, { passive: true });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => applyProgress(proxy.p),
  });
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h);
  uniforms.uRes.value.set(w, h);
  render();
});

applyProgress(0);
