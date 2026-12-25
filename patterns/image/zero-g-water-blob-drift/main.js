import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const DISPERSION = 0.022;
const INVERSION_STRENGTH = 1.18;
const WOBBLE_AMPLITUDE = 0.024;

const canvas = document.getElementById('gl-canvas');
const valState = document.getElementById('val-state');
const valLobes = document.getElementById('val-lobes');
const barFill = document.getElementById('bar-fill');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const printTex = loader.load('/assets/abstract-07.jpg', () => render());
printTex.minFilter = THREE.LinearFilter;
printTex.magFilter = THREE.LinearFilter;

const uniforms = {
  uTex: { value: printTex },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uProgress: { value: 0.0 },
  uDispersion: { value: DISPERSION },
  uInversion: { value: INVERSION_STRENGTH },
  uWobbleAmp: { value: WOBBLE_AMPLITUDE },
  // Primary metaball lobes in UV space (x, y, radius, stretch)
  uLobeA: { value: new THREE.Vector4(0.92, 0.56, 0.044, 0.0) },
  uLobeB: { value: new THREE.Vector4(0.95, 0.56, 0.001, 0.0) },
  // Micro-satellite pinch-off droplets (x, y, radius, alpha)
  uSatA: { value: new THREE.Vector4(0.57, 0.49, 0.0, 0.0) },
  uSatB: { value: new THREE.Vector4(0.50, 0.42, 0.0, 0.0) },
  uMergeK: { value: 0.08 },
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

  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform float uProgress;
  uniform float uDispersion;
  uniform float uInversion;
  uniform float uWobbleAmp;
  uniform vec4 uLobeA;
  uniform vec4 uLobeB;
  uniform vec4 uSatA;
  uniform vec4 uSatB;
  uniform float uMergeK;

  varying vec2 vUv;

  float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / max(k, 0.0001);
    return min(a, b) - h * h * k * 0.25;
  }

  vec2 coverUv(vec2 uv, float texAspect, float viewAspect) {
    vec2 r = uv;
    if (viewAspect > texAspect) {
      float s = texAspect / viewAspect;
      r.y = (r.y - 0.5) * s + 0.5;
    } else {
      float s = viewAspect / texAspect;
      r.x = (r.x - 0.5) * s + 0.5;
    }
    return clamp(r, vec2(0.003), vec2(0.997));
  }

  // Aspect-corrected signed distance of a wobbling zero-g water spheroid + satellites
  float blobSdf(vec2 p, float viewAspect, out vec2 nearestCenter, out float nearestR) {
    float wobblePhase = uProgress * 9.5;

    // Lobe A
    vec2 da = vec2((p.x - uLobeA.x) * viewAspect, p.y - uLobeA.y);
    float angA = atan(da.y, da.x);
    float wobA = 1.0 + uWobbleAmp * 2.2 * (
      sin(angA * 2.0 + wobblePhase) * 0.55 +
      sin(angA * 3.0 - wobblePhase * 1.4) * 0.35 +
      cos(angA * 5.0 + wobblePhase * 0.8) * 0.14
    ) * smoothstep(0.0, 0.08, uLobeA.z);
    // Subtle elongation along diagonal drift axis
    float sA = mix(1.0, 1.18, uLobeA.w);
    vec2 daRot = vec2(da.x * 0.78 + da.y * 0.62, -da.x * 0.62 + da.y * 0.78);
    daRot.x /= sA;
    float dA = length(daRot) - uLobeA.z * wobA;

    // Lobe B
    vec2 db = vec2((p.x - uLobeB.x) * viewAspect, p.y - uLobeB.y);
    float angB = atan(db.y, db.x);
    float wobB = 1.0 + uWobbleAmp * 2.2 * (
      cos(angB * 2.0 - wobblePhase * 1.1) * 0.52 +
      sin(angB * 3.0 + wobblePhase * 1.5) * 0.36
    ) * smoothstep(0.0, 0.08, uLobeB.z);
    float sB = mix(1.0, 1.16, uLobeB.w);
    vec2 dbRot = vec2(db.x * 0.78 + db.y * 0.62, -db.x * 0.62 + db.y * 0.78);
    dbRot.x /= sB;
    float dB = length(dbRot) - uLobeB.z * wobB;

    float dMain = (uLobeB.z > 0.01) ? smin(dA, dB, uMergeK) : dA;

    // Pick weighted center for clean local optical lens inversion
    float wA = exp(-max(dA, 0.0) * 14.0) * uLobeA.z;
    float wB = exp(-max(dB, 0.0) * 14.0) * uLobeB.z;
    float wSum = max(wA + wB, 0.0001);
    nearestCenter = (uLobeA.xy * wA + uLobeB.xy * wB) / wSum;
    nearestR = max((uLobeA.z * wA + uLobeB.z * wB) / wSum, 0.04);

    // Plateau-Rayleigh micro-satellite droplets after pinch-off
    float dFinal = dMain;
    if (uSatA.z > 0.002) {
      vec2 ds1 = vec2((p.x - uSatA.x) * viewAspect, p.y - uSatA.y);
      float d1 = length(ds1) - uSatA.z;
      if (d1 < dFinal) {
        nearestCenter = uSatA.xy;
        nearestR = uSatA.z;
      }
      dFinal = smin(dFinal, d1, 0.018);
    }
    if (uSatB.z > 0.002) {
      vec2 ds2 = vec2((p.x - uSatB.x) * viewAspect, p.y - uSatB.y);
      float d2 = length(ds2) - uSatB.z;
      if (d2 < dFinal) {
        nearestCenter = uSatB.xy;
        nearestR = uSatB.z;
      }
      dFinal = smin(dFinal, d2, 0.016);
    }

    return dFinal;
  }

  // Smooth convex dome height profile
  float domeHeight(float sdfVal, float refR) {
    float inside = clamp(-sdfVal / max(refR, 0.02), 0.0, 1.0);
    return sqrt(max(1.0 - pow(1.0 - inside, 2.15), 0.0)) * refR;
  }

  void main() {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float texAspect = 16.0 / 10.0;

    // Base crisp archival print
    vec2 baseUv = coverUv(vUv, texAspect, viewAspect);
    vec3 printCol = texture2D(uTex, baseUv).rgb;

    // Evaluate soft floating shadow shifted slightly below-right (proves zero-g depth off print)
    vec2 shadowP = vUv + vec2(-0.022 / viewAspect, 0.028);
    vec2 scDummy;
    float srDummy;
    float dShadow = blobSdf(shadowP, viewAspect, scDummy, srDummy);
    float shadowMask = (1.0 - smoothstep(-0.03, 0.075, dShadow)) * 0.28;
    // Bright subtle caustic heart focused inside the shadow!
    float causticCore = (1.0 - smoothstep(-0.01, 0.095, abs(dShadow + 0.055))) * smoothstep(0.0, 0.09, srDummy) * 0.14;
    vec3 underCol = printCol * (1.0 - shadowMask) + vec3(1.0, 0.96, 0.88) * causticCore;

    // Evaluate blob surface SDF & nearest optical lens axis
    vec2 lensCenter;
    float lensR;
    float d = blobSdf(vUv, viewAspect, lensCenter, lensR);

    float aa = 1.6 / max(uResolution.y, 1.0);
    float insideMask = 1.0 - smoothstep(-aa, aa * 1.4, d);

    vec3 outCol = underCol;

    if (insideMask > 0.001) {
      // Compute smooth 3D dome surface normal via finite differences
      float eps = 0.0032;
      vec2 cDum;
      float rDum;
      float hC = domeHeight(d, lensR);
      float hX = domeHeight(blobSdf(vUv + vec2(eps / viewAspect, 0.0), viewAspect, cDum, rDum), lensR);
      float hY = domeHeight(blobSdf(vUv + vec2(0.0, eps), viewAspect, cDum, rDum), lensR);
      vec3 norm = normalize(vec3((hC - hX) / eps * 1.45, (hC - hY) / eps * 1.45, 0.56));

      float depthNorm = clamp(-d / max(lensR, 0.02), 0.0, 1.0);
      float rim = 1.0 - smoothstep(0.0, 0.28, depthNorm);
      float thickRim = 1.0 - smoothstep(0.0, 0.11, depthNorm);

      // True spherical inverting & stretching optical refraction!
      vec2 rel = vUv - lensCenter;
      vec2 relNorm = vec2(rel.x * viewAspect, rel.y) / max(lensR, 0.025);
      float radSq = dot(relNorm, relNorm);

      // Inside a thick water sphere, rays cross at focal plane => image inverts and magnifies/stretches
      float invBlend = uInversion * (0.64 + 0.46 * smoothstep(0.0, 0.72, depthNorm));
      vec2 invDir = -rel * invBlend * (0.95 + 0.28 * radSq) - norm.xy * vec2(0.06 / viewAspect, 0.06);

      // Subtle triple-channel chromatic dispersion strongest near the thick meniscus rim
      float dispAmt = uDispersion * (0.35 + 1.85 * rim);
      vec2 dispVec = norm.xy * vec2(dispAmt / viewAspect, dispAmt);

      vec2 uvR = coverUv(lensCenter + invDir + dispVec, texAspect, viewAspect);
      vec2 uvG = coverUv(lensCenter + invDir, texAspect, viewAspect);
      vec2 uvB = coverUv(lensCenter + invDir - dispVec, texAspect, viewAspect);

      vec3 refrCol = vec3(
        texture2D(uTex, uvR).r,
        texture2D(uTex, uvG).g,
        texture2D(uTex, uvB).b
      );

      // Very subtle cool aquatic crystal tint & internal contrast boost
      refrCol = mix(refrCol, refrCol * vec3(0.95, 1.01, 1.04), 0.28);
      refrCol = (refrCol - 0.5) * 1.08 + 0.5;

      // Fresnel rim reflection (glassy internal reflection around curved meniscus)
      vec3 viewDir = vec3(0.0, 0.0, 1.0);
      float fresnel = pow(1.0 - max(dot(norm, viewDir), 0.0), 3.1);

      // Crisp studio softbox curved highlights hugging upper-left meniscus curve
      vec3 keyLight = normalize(vec3(-0.62, 0.68, 0.38));
      vec3 halfKey = normalize(keyLight + viewDir);
      float specKey = pow(max(dot(norm, halfKey), 0.0), 96.0);
      float softWindow = smoothstep(0.86, 0.96, dot(norm, normalize(vec3(-0.60, 0.64, 0.46))));

      vec3 bounceLight = normalize(vec3(0.68, -0.62, 0.38));
      float specBounce = pow(max(dot(norm, normalize(bounceLight + viewDir)), 0.0), 56.0);

      // Dark subtle glass refraction contour right inside perimeter for crisp tactile thickness
      vec3 lensCol = refrCol;
      lensCol *= 1.0 - thickRim * 0.28;
      // Sky-cream Fresnel sheen wrapping around the meniscus
      lensCol = mix(lensCol, vec3(0.95, 0.98, 1.0), clamp(fresnel * 0.72, 0.0, 0.78));
      // Warm orange-amber internal caustic bounce from the print edge
      lensCol += vec3(0.98, 0.84, 0.68) * rim * fresnel * 0.24;
      // Razor-sharp curved studio window specular highlights!
      lensCol += vec3(1.0, 0.99, 0.97) * (specKey * 1.05 + softWindow * 0.58);
      lensCol += vec3(0.84, 0.94, 1.0) * specBounce * 0.45;
      // Crisp hair-thin bright meniscus rim edge
      lensCol += vec3(1.0, 1.0, 1.0) * smoothstep(0.016, 0.0, abs(d + 0.0025)) * 0.42;

      outCol = mix(underCol, lensCol, insideMask);
    }

    // Subtle archival paper grain
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    outCol += (grain - 0.5) * 0.012;

    gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
);
scene.add(quad);

function render() {
  renderer.render(scene, camera);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function updateUI(p) {
  uniforms.uProgress.value = p;

  if (p <= 0.5) {
    // Phase 1: Small crystal droplet drifts in from lower-right amber-teal edge -> swells into giant wobbling lens mid-frame
    const t = easeInOutCubic(p * 2.0);
    const ax = 0.88 + (0.56 - 0.88) * t;
    const ay = 0.27 + (0.48 - 0.27) * t;
    const ar = 0.044 + (0.285 - 0.044) * t;

    uniforms.uLobeA.value.set(ax, ay, ar, t * 0.35);
    uniforms.uLobeB.value.set(ax + 0.06, ay + 0.05, 0.001 + t * 0.055, t * 0.25);
    uniforms.uSatA.value.set(0.57, 0.49, 0.0, 0.0);
    uniforms.uSatB.value.set(0.50, 0.42, 0.0, 0.0);
    uniforms.uMergeK.value = 0.14;
  } else {
    // Phase 2: Giant wobbling lens stretches, pinches via Plateau-Rayleigh instability, and splits into two receding spheres!
    const t = easeInOutCubic((p - 0.5) * 2.0);
    const stretch = Math.sin(t * Math.PI);

    // Lobe A (upper-right receding half)
    const ax = 0.56 + (0.78 - 0.56) * t;
    const ay = 0.48 + (0.65 - 0.48) * t;
    const ar = 0.285 + (0.148 - 0.285) * t;

    // Lobe B (lower-left receding half — clear of top-left editorial headline!)
    const bx = 0.56 + (0.34 - 0.56) * t;
    const by = 0.48 + (0.27 - 0.48) * t;
    const br = 0.19 + (0.138 - 0.19) * t;

    // Pinching metaball bridge snaps sharply after t > 0.38
    const mergeK = Math.max(0.012, 0.14 * Math.pow(1.0 - t, 1.8));

    uniforms.uLobeA.value.set(ax, ay, ar, stretch * 0.85);
    uniforms.uLobeB.value.set(bx, by, br, stretch * 0.85);
    uniforms.uMergeK.value = mergeK;

    // Micro-satellite droplets emerge in the snapped bridge gap
    const satVis = Math.max(0, (t - 0.42) / 0.58);
    uniforms.uSatA.value.set(0.59, 0.49, 0.029 * satVis, satVis);
    uniforms.uSatB.value.set(0.51, 0.41, 0.018 * satVis, satVis);
  }

  if (p < 0.2) {
    valState.textContent = 'Clear Plate';
    valLobes.textContent = '1';
  } else if (p < 0.7) {
    valState.textContent = 'Swollen Lens';
    valLobes.textContent = '1';
  } else {
    valState.textContent = 'Split & Drift';
    valLobes.textContent = '2';
  }

  barFill.style.transform = `scaleX(${p.toFixed(3)})`;
  render();
}

updateUI(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  updateUI(0.5);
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
    onUpdate: () => updateUI(proxy.p),
  });
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  render();
});
