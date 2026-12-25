import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const MAX_DPR = 1.5;

const stage = document.getElementById('stage');
const levelEl = document.getElementById('tide-level');
const stateEl = document.getElementById('state-label');
const pctEl = document.getElementById('tide-pct');

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();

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

  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform vec2 uImageSize;
  uniform float uProgress;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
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

  float fbm4(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * vnoise(p);
      p = p * 2.03 + vec2(7.3, 19.1);
      a *= 0.5;
    }
    return s;
  }

  vec2 coverUv(vec2 uv) {
    float screenAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = uImageSize.x / max(uImageSize.y, 1.0);
    vec2 scale = vec2(1.0);
    if (screenAspect > imgAspect) {
      scale.y = imgAspect / screenAspect;
    } else {
      scale.x = screenAspect / imgAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = vUv;
    vec2 imgUv = coverUv(uv);

    // Anisotropic cotton-rag paper fibers (strong vertical grain + cross weft)
    float fiberVert = vnoise(vec2(uv.x * aspect * 175.0, uv.y * 18.0)) * 0.6
                    + vnoise(vec2(uv.x * aspect * 390.0, uv.y * 34.0)) * 0.4;
    float fiberCross = vnoise(vec2(uv.x * aspect * 38.0, uv.y * 190.0));
    float paperTooth = (fiberVert * 0.65 + fiberCross * 0.35) - 0.5;

    // Ragged capillary front geometry:
    // At p=0: lower edge stands wet (~0.11)
    // At p=0.5: dramatic feathered tide across mid-sheet (~0.52)
    // At p=1.0: soaked rich all the way past top (~1.16)
    float baseHeight = mix(0.11, 1.15, p);

    float macroWave = sin(uv.x * 5.4 + 0.7) * 0.048
                    + sin(uv.x * 11.2 - 1.4) * 0.024
                    + (fbm4(vec2(uv.x * aspect * 3.0, 1.7 + p * 0.25)) - 0.5) * 0.16;

    // Tall slender vertical wicking fingers pulled along cotton fibers
    float wickingCols = (fbm4(vec2(uv.x * aspect * 18.5, 4.1)) - 0.5) * 0.15;
    float wickingFine = (fbm4(vec2(uv.x * aspect * 58.0, uv.y * 2.2 + 9.3)) - 0.5) * 0.085;
    float featherEdge = (vnoise(vec2(uv.x * aspect * 145.0, uv.y * 9.0)) - 0.5) * 0.042;

    float tideEdgeScale = smoothstep(0.0, 0.12, p) * 0.45 + 0.55;
    // Fade raggedness down once tide leaves top edge so p=1.0 is soaked evenly rich
    float topFinish = 1.0 - smoothstep(0.86, 1.0, p) * 0.72;
    float frontY = baseHeight + (macroWave + wickingCols + wickingFine + featherEdge) * tideEdgeScale * topFinish;

    float dist = uv.y - frontY;

    // Wet saturation mask (below frontY is soaked)
    float wetMask = 1.0 - smoothstep(-0.032, 0.014, dist);
    // Feathered secondary capillary creep just ahead of the saturated rim
    float dampHalo = (1.0 - smoothstep(-0.01, 0.075, dist)) * (1.0 - wetMask * 0.7);
    // Classic mineral backrun / darkened tide-line ring
    float tideRim = exp(-pow((dist + 0.016) / 0.024, 2.0)) * (1.0 - smoothstep(0.88, 1.0, p));

    // Upward pigment bleed distortion inside the advancing capillary zone
    float bleedZone = exp(-pow((dist + 0.045) / 0.085, 2.0)) * (0.4 + 0.6 * fiberVert);
    vec2 bleedOffset = vec2(
      (fiberVert - 0.5) * 0.008 * bleedZone,
      -0.024 * bleedZone * (1.0 - smoothstep(0.88, 1.0, p))
    );
    vec2 wetSampleUv = clamp(imgUv + bleedOffset, 0.002, 0.998);

    vec3 rawDry = texture2D(uTex, imgUv).rgb;
    vec3 rawWet = texture2D(uTex, wetSampleUv).rgb;

    // Dry state: pale sun-bleached matte cotton rag print (chalky, desaturated, airy)
    float dryLuma = dot(rawDry, vec3(0.299, 0.587, 0.114));
    vec3 dryCol = mix(vec3(dryLuma), rawDry, 0.34);
    dryCol = mix(dryCol, vec3(0.92, 0.87, 0.78), 0.56);
    dryCol += paperTooth * 0.055;

    // Wet soaked state: deeply saturated, darkened by water replacing air inside fibers
    float wetLuma = dot(rawWet, vec3(0.299, 0.587, 0.114));
    vec3 richCol = mix(vec3(wetLuma), rawWet, 1.44);
    // Deepen midtones & shadows for rich wet terracotta/espresso look
    richCol = pow(clamp(richCol, 0.0, 1.0), vec3(1.26)) * 0.86;
    // Slight warm crimson-umber capillary richness
    richCol *= vec3(1.03, 0.96, 0.92);
    // Wet cotton sheen along fiber ridges
    richCol += fiberVert * 0.026;

    // Slight subtle vertical dye streak inside the wet field
    float dyeStreak = (vnoise(vec2(uv.x * aspect * 72.0, uv.y * 5.0)) - 0.5) * 0.045;
    richCol *= 1.0 + dyeStreak;

    // Combine dry -> damp halo -> backrun pigment rim -> rich soaked sheet
    vec3 col = dryCol;
    col = mix(col, col * vec3(0.86, 0.82, 0.77), dampHalo * 0.52);
    col = mix(col, richCol, wetMask);

    // Concentrated dark mineral pigment along the feathered capillary tide line
    vec3 rimPigment = richCol * vec3(0.62, 0.44, 0.36);
    col = mix(col, rimPigment, tideRim * 0.58);

    // Subtle soft glistening edge highlight right behind the advancing wet lip
    float wetLipSheen = exp(-pow((dist + 0.032) / 0.015, 2.0)) * fiberVert * (1.0 - smoothstep(0.88, 1.0, p));
    col += vec3(0.98, 0.90, 0.78) * wetLipSheen * 0.14;

    // Standing shallow water bath along bottom edge (uv.y < 0.052)
    float waterLine = 0.048 + sin(uv.x * 16.0 + p * 6.0) * 0.0022;
    if (uv.y < waterLine) {
      float reflY = clamp(waterLine + (waterLine - uv.y) * 1.15, 0.0, 1.0);
      float ripple = sin(uv.y * 260.0 + uv.x * 22.0 + p * 12.0) * 0.006;
      vec2 rUv = coverUv(vec2(uv.x + ripple, reflY));
      vec3 refl = texture2D(uTex, clamp(rUv, 0.002, 0.998)).rgb;
      refl = pow(clamp(refl, 0.0, 1.0), vec3(1.3)) * 0.42;
      float depthShade = mix(0.65, 1.0, uv.y / max(waterLine, 0.001));
      vec3 waterCol = mix(vec3(0.08, 0.06, 0.05), refl * vec3(1.06, 0.95, 0.88), 0.72) * depthShade;
      // Subtle bright horizontal shimmer ripple inside bath
      float sheen = smoothstep(0.86, 0.99, sin(uv.y * 340.0 + vnoise(vec2(uv.x * 18.0, p * 4.0)) * 5.0));
      waterCol += vec3(0.92, 0.84, 0.74) * sheen * 0.12;
      col = waterCol;
    }

    // Bright capillary meniscus line where the print stands in water
    float meniscus = exp(-pow((uv.y - waterLine) / 0.0035, 2.0));
    col += vec3(0.98, 0.92, 0.82) * meniscus * 0.42;

    // Gentle archival edge vignette
    float vig = 1.0 - smoothstep(0.55, 1.18, length((uv - vec2(0.5, 0.48)) * vec2(1.15, 1.0)));
    col *= mix(0.82, 1.0, vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uTex: { value: null },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImageSize: { value: new THREE.Vector2(1600, 1000) },
  uProgress: { value: 0 },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

const proxy = { p: 0 };
let textureReady = false;

function updateHud(p) {
  const tidePct = Math.round(10 + p * 90);
  pctEl.textContent = `${String(tidePct).padStart(2, '0')}%`;
  levelEl.style.height = `${Math.max(8, Math.min(100, tidePct))}%`;

  if (p < 0.24) {
    stateEl.textContent = 'Dry Edge';
  } else if (p < 0.78) {
    stateEl.textContent = 'Wicking Up';
  } else {
    stateEl.textContent = 'Soaked Rich';
  }
}

function render(p) {
  uniforms.uProgress.value = p;
  updateHud(p);
  if (textureReady) {
    renderer.render(scene, camera);
  }
}

function resize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  render(proxy.p);
}

window.addEventListener('resize', resize);

loader.load('/assets/abstract-05.jpg', (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  uniforms.uTex.value = tex;
  if (tex.image && tex.image.width && tex.image.height) {
    uniforms.uImageSize.value.set(tex.image.width, tex.image.height);
  }
  textureReady = true;
  resize();
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  window.addEventListener(
    'scroll',
    () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      proxy.p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
      render(proxy.p);
    },
    { passive: true },
  );
  render(0);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}
