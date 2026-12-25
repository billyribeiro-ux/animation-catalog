import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const WARP_STRENGTH = 0.085;
const SMEAR_LENGTH = 0.19;
const FOG_SPEED = 0.14;
const IMAGE_URL = '/assets/depth-color.jpg';

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const dotEl = document.querySelector('[data-dot]');
const densityEl = document.querySelector('[data-density]');
const stepEl = document.querySelector('[data-step]');
const fillEl = document.querySelector('[data-fill]');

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

  uniform sampler2D uImage;
  uniform vec2 uRes;
  uniform float uImgAspect;
  uniform float uProgress;
  uniform float uTime;
  uniform float uWarpStrength;
  uniform float uSmearLength;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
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

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += amp * vnoise(p);
      p = rot * p * 2.04 + vec2(11.3, 4.7);
      amp *= 0.49;
    }
    return v;
  }

  vec2 coverUv(vec2 uv, float viewAspect, float texAspect) {
    vec2 c = uv - 0.5;
    if (viewAspect > texAspect) {
      c.y *= texAspect / viewAspect;
    } else {
      c.x *= viewAspect / texAspect;
    }
    return c + 0.5;
  }

  vec3 sampleProjected(vec2 uv, vec2 dir, float smearAmt, float viewAspect) {
    // 7-tap directional vapor smear along the falling drift vector
    vec3 acc = vec3(0.0);
    float wSum = 0.0;
    for (int i = -3; i <= 3; i++) {
      float fi = float(i) / 3.0;
      float w = exp(-fi * fi * 2.2);
      vec2 off = dir * fi * smearAmt;
      vec2 sUv = coverUv(uv + off, viewAspect, uImgAspect);
      vec2 rUv = clamp(sUv + dir * smearAmt * 0.16, 0.002, 0.998);
      vec2 bUv = clamp(sUv - dir * smearAmt * 0.16, 0.002, 0.998);
      vec2 gUv = clamp(sUv, 0.002, 0.998);
      vec3 col = vec3(
        texture2D(uImage, rUv).r,
        texture2D(uImage, gUv).g,
        texture2D(uImage, bUv).b
      );
      acc += col * w;
      wSum += w;
    }
    return acc / max(wSum, 0.001);
  }

  void main() {
    float viewAspect = uRes.x / max(uRes.y, 1.0);
    float p = clamp(uProgress, 0.0, 1.0);

    // Three unmistakable narrative envelopes:
    // p = 0.0 -> blank volumetric fog curtain
    // p = 0.5 -> vivid landscape image blooming inside sculpted smoke
    // p = 1.0 -> torn ribbons, vertical/diagonal smeared dissolve
    float bloomAmt = smoothstep(0.06, 0.46, p) * (1.0 - smoothstep(0.62, 0.98, p));
    float dissolveAmt = smoothstep(0.50, 1.0, p);

    // Falling curtain advection (deterministic from scroll + subtle gentle idle drift)
    float fall = uTime * 0.18 + p * 2.25;
    float lateral = p * 0.85;

    vec2 pSpace = vec2((vUv.x - 0.5) * viewAspect, vUv.y - 0.5);

    // Multi-layered domain-warped smoke plumes
    vec2 qBase = vec2(vUv.x * 3.1 * viewAspect - lateral * 0.35, vUv.y * 2.2 + fall * 0.65);
    vec2 q = vec2(fbm(qBase + vec2(1.4, 2.9)), fbm(qBase + vec2(6.8, -1.7)));
    vec2 rBase = vec2(vUv.x * 4.4 * viewAspect - lateral * 0.55, vUv.y * 3.2 + fall * 1.15) + (q - 0.5) * 1.55;
    float smokeDense = fbm(rBase);
    float smokeWisp = fbm(vec2(vUv.x * 6.8 * viewAspect - lateral * 0.9, vUv.y * 4.6 + fall * 1.65) + q * 1.25);

    // Vertical ribbon shredding as the curtain dissipates near p = 1.0
    float streakCoord = vUv.x * 8.5 * viewAspect - vUv.y * 2.1 - lateral * 1.15;
    float streaks = fbm(vec2(streakCoord, vUv.y * 1.45 + fall * 0.95));
    float fineStreaks = vnoise(vec2(streakCoord * 2.6 + q.x * 2.2, vUv.y * 2.1 + fall * 1.3));
    float shredMask = smoothstep(0.28, 0.84, streaks * 0.72 + fineStreaks * 0.34);

    // Soft curtain spatial falloff (heaviest across center screen, falling from overhead manifold)
    float curtainX = 1.0 - smoothstep(0.18, 0.78, abs(vUv.x - 0.5 - dissolveAmt * 0.06));
    float curtainY = smoothstep(0.02, 0.24, vUv.y) * (1.0 - smoothstep(0.88, 1.02, vUv.y));
    float manifoldGlow = smoothstep(0.55, 1.0, vUv.y) * (1.0 - smoothstep(0.0, 0.52, abs(vUv.x - 0.5)));

    // Combined vapor density per scroll stage
    float fogBlank = (0.34 + 0.68 * smokeDense * 0.82 + 0.32 * smokeWisp) * (0.48 + 0.52 * curtainX);
    float fogBloom = (0.28 + 0.84 * smoothstep(0.24, 0.82, smokeDense * 0.76 + smokeWisp * 0.36)) * (0.45 + 0.62 * curtainX);
    float fogDissolve = shredMask * smoothstep(0.20, 0.78, smokeWisp) * (0.62 + 0.55 * curtainX);

    float vapor = mix(fogBlank, fogBloom, smoothstep(0.08, 0.48, p));
    vapor = mix(vapor, fogDissolve * 0.92, dissolveAmt);
    vapor *= (0.55 + 0.45 * curtainY);

    // Subtle overhead projector beam cone (strongest in blank fog so frame 0 feels like a live stage)
    float beamWidth = mix(0.09, 0.62, 1.0 - vUv.y);
    float beamCone = 1.0 - smoothstep(beamWidth * 0.48, beamWidth, abs(vUv.x - 0.5));
    float beamVol = beamCone * smoothstep(0.08, 0.98, vUv.y) * (0.24 + 0.58 * smokeDense);

    // Dark auditorium base with soft cool vertical falloff
    vec3 voidCol = mix(vec3(0.022, 0.026, 0.036), vec3(0.055, 0.068, 0.090), smoothstep(0.0, 1.0, vUv.y) * 0.55);

    // Volumetric neutral theater fog scattering (cool slate-silver at blank fog)
    vec3 fogTint = mix(vec3(0.46, 0.53, 0.63), vec3(0.60, 0.64, 0.72), manifoldGlow * 0.65 + smokeWisp * 0.35);
    vec3 fogLight = fogTint * vapor * mix(0.84, 0.52, bloomAmt);
    fogLight += vec3(0.55, 0.62, 0.74) * beamVol * mix(0.46, 0.14, dissolveAmt);

    // Smoke-driven displacement & directional smear vector
    vec2 driftDir = normalize(vec2(0.55, -0.84));
    vec2 curlOffset = (q - 0.5) * 2.0 * uWarpStrength * (0.45 + 0.85 * dissolveAmt + 0.35 * (1.0 - smokeDense));
    vec2 slideOffset = vec2(-dissolveAmt * 0.11, dissolveAmt * 0.14);
    vec2 sampleUv = vUv + curlOffset + slideOffset;

    float smearAmt = mix(0.012, uSmearLength, pow(dissolveAmt, 1.1)) + (1.0 - smokeDense) * 0.018 * bloomAmt;
    vec3 projRaw = sampleProjected(sampleUv, driftDir, smearAmt, viewAspect);

    // Keep natural pastel tones from depth-color.jpg without clipping the golden sun
    vec3 projLifted = projRaw * mix(0.96, 1.04, dissolveAmt);
    // Cool-to-warm chromatic drift ghosting during dissolve
    float luma = dot(projRaw, vec3(0.299, 0.587, 0.114));
    vec3 projDissolveTint = mix(vec3(0.38, 0.48, 0.76), projLifted * vec3(1.12, 0.88, 0.76), smoothstep(0.22, 0.74, luma));
    vec3 projCol = mix(projLifted, projDissolveTint, dissolveAmt * 0.68);

    // Visibility mask: zero image at p=0, lush living bloom inside smoke at p=0.5, shredded ribbons at p=1.0
    float bloomMask = smoothstep(0.10, 0.45, p) * (1.0 - smoothstep(0.76, 1.0, p)) * 0.90;
    float dissolveMask = smoothstep(0.46, 0.86, p) * shredMask * smoothstep(0.18, 0.75, smokeDense * 0.65 + streaks * 0.65);

    // At p=0.5 image lives strongly inside thick smoke plumes; at p=1.0 ribbons remain unmistakably visible as smear
    float smokeCarrier = smoothstep(0.12, 0.78, vapor);
    float imgEnergy = bloomMask * (0.36 + 0.74 * smokeCarrier) + dissolveMask * 0.68;
    imgEnergy *= (0.48 + 0.58 * curtainX);
    imgEnergy = clamp(imgEnergy, 0.0, 1.05);

    // Soft additive blend so vapor carries the luminous projection without blowing out the sun
    vec3 outCol = voidCol + fogLight * mix(1.0, 0.44, bloomAmt);
    outCol += projCol * imgEnergy * mix(0.92, 0.76, dissolveAmt);

    // Subtle warm scatter glow where bright projected sun strikes dense vapor
    float scatterHalo = smoothstep(0.64, 0.98, luma) * smokeCarrier * (bloomAmt * 0.16 + dissolveMask * 0.14);
    outCol += vec3(1.0, 0.76, 0.54) * scatterHalo;

    // Gentle highlight shoulder roll-off
    outCol = outCol / (1.0 + outCol * 0.22);

    // Gentle edge vignette to anchor the auditorium frame
    float vig = length(pSpace * vec2(0.88, 1.05));
    outCol *= 1.0 - smoothstep(0.48, 1.08, vig) * 0.46;

    // Fine sensor film grain
    outCol += (hash21(vUv * uRes + uTime * 3.1) - 0.5) * 0.012;

    gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
  }
`;

const fallbackTex = new THREE.DataTexture(new Uint8Array([32, 36, 48, 255]), 1, 1);
fallbackTex.needsUpdate = true;

const uniforms = {
  uImage: { value: fallbackTex },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uImgAspect: { value: 1.6 },
  uProgress: { value: 0 },
  uTime: { value: 0 },
  uWarpStrength: { value: WARP_STRENGTH },
  uSmearLength: { value: SMEAR_LENGTH },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function updateReadout(p) {
  const density = Math.round(
    p <= 0.5
      ? gsap.utils.interpolate(92, 78, p * 2)
      : gsap.utils.interpolate(78, 24, (p - 0.5) * 2)
  );
  densityEl.textContent = `${density}%`;
  stepEl.textContent = `Curtain · ${String(Math.round(p * 100)).padStart(2, '0')}%`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;

  if (p < 0.25) {
    phaseEl.textContent = 'Blank Fog';
    dotEl.style.background = '#9fb0c4';
  } else if (p < 0.74) {
    phaseEl.textContent = 'In-Vapor Bloom';
    dotEl.style.background = '#ffc59b';
  } else {
    phaseEl.textContent = 'Dissolving Smear';
    dotEl.style.background = '#9888d6';
  }
}

const proxy = { p: 0 };

function render() {
  renderer.render(scene, camera);
}

function applyProgress(p) {
  uniforms.uProgress.value = p;
  updateReadout(p);
  render();
}

const loader = new THREE.TextureLoader();
loader.load(IMAGE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  uniforms.uImage.value = tex;
  if (tex.image && tex.image.width && tex.image.height) {
    uniforms.uImgAspect.value = tex.image.width / tex.image.height;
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

  // Gentle ambient vapor drift without fighting deterministic scroll stops
  const startTime = performance.now();
  function tick(now) {
    uniforms.uTime.value = ((now - startTime) / 1000) * FOG_SPEED;
    render();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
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
