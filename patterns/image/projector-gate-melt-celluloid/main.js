import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const MELT_INTENSITY = 1.0;
const BURN_RADIUS = 0.145;

const aperture = document.querySelector('[data-aperture]');
const spill = document.querySelector('[data-spill]');
const housing = document.querySelector('[data-housing]');
const tempEl = document.querySelector('[data-temp]');
const stateEl = document.querySelector('[data-state]');
const frameEl = document.querySelector('[data-frame]');
const captionEl = document.querySelector('[data-caption]');
const fillEl = document.querySelector('[data-fill]');
const codeLEl = document.querySelector('[data-code-l]');
const stepEls = [...document.querySelectorAll('[data-step]')];
const railTracks = [...document.querySelectorAll('[data-rail]')];

// Populate authentic 35mm sprocket perforations on both rails
railTracks.forEach((track) => {
  for (let i = 0; i < 12; i++) {
    const perf = document.createElement('div');
    perf.className = 'perf';
    track.appendChild(perf);
  }
});

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: reduceMotion ? 0.5 : 0 };

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
aperture.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const loadTex = (url) =>
  new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.NoColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.generateMipmaps = false;
        resolve(tex);
      },
      undefined,
      reject,
    );
  });

const [frameTex, noiseTex] = await Promise.all([
  loadTex('/assets/depth-color.jpg'),
  loadTex('/assets/noise.png'),
]);
noiseTex.wrapS = THREE.RepeatWrapping;
noiseTex.wrapT = THREE.RepeatWrapping;

const uniforms = {
  uTex: { value: frameTex },
  uNoise: { value: noiseTex },
  uMelt: { value: 0.0 },
  uCool: { value: 0.0 },
  uShiftY: { value: 0.0 },
  uFlicker: { value: 0.0 },
  uPlaneAspect: { value: 1.6 },
  uImageAspect: { value: frameTex.image.width / frameTex.image.height },
  uIntensity: { value: MELT_INTENSITY },
  uBurnRadius: { value: BURN_RADIUS },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uTex;
    uniform sampler2D uNoise;
    uniform float uMelt;
    uniform float uCool;
    uniform float uShiftY;
    uniform float uFlicker;
    uniform float uPlaneAspect;
    uniform float uImageAspect;
    uniform float uIntensity;
    uniform float uBurnRadius;
    varying vec2 vUv;

    vec2 coverUv(vec2 uv) {
      float ratio = uPlaneAspect / uImageAspect;
      vec2 outUv = uv;
      if (ratio > 1.0) {
        outUv.y = (outUv.y - 0.5) / ratio + 0.5;
      } else {
        outUv.x = (outUv.x - 0.5) * ratio + 0.5;
      }
      return outUv;
    }

    float fbmNoise(vec2 uv) {
      float a = texture2D(uNoise, uv * 1.1).r;
      float b = texture2D(uNoise, uv * 2.4 + vec2(0.37, 0.19)).r;
      float c = texture2D(uNoise, uv * 5.2 - vec2(0.14, 0.42)).r;
      return a * 0.56 + b * 0.30 + c * 0.14;
    }

    // Organic translucent heat bubble warped by noise (subtle amber bevel + fine specular glint)
    void applyBlister(vec2 uv, vec2 center, float rad, float strength, float noiseVal, inout vec2 warped, inout float spec, inout float ring, inout float tint) {
      vec2 d = (uv - center) * vec2(uPlaneAspect, 1.0);
      float distort = 1.0 + (noiseVal - 0.5) * 0.34;
      float dist = length(d) * distort;
      if (dist < rad * 1.16) {
        float t = clamp(dist / rad, 0.0, 1.0);
        float dome = sqrt(max(0.0, 1.0 - t * t));
        vec2 push = normalize(d + vec2(0.0001)) * (1.0 - t) * t * 0.14 * strength;
        warped -= push / vec2(uPlaneAspect, 1.0);

        float edge = smoothstep(0.84, 0.96, t) * (1.0 - smoothstep(0.96, 1.08, dist / rad));
        ring += edge * strength * 0.42;
        tint += (1.0 - smoothstep(0.0, 0.98, t)) * strength * 0.24;

        // Crisp subtle lamp highlight crescent
        vec2 lightPos = (d / rad) - vec2(-0.28, 0.30);
        float gloss = smoothstep(0.28, 0.03, length(lightPos)) * dome;
        spec += gloss * strength * 0.48;
      }
    }

    void main() {
      vec2 uv = vUv;
      float melt = clamp(uMelt, 0.0, 1.0);

      // Vertical film strip pull-down during rethread with black inter-frame bar only mid-travel
      float wrappedY = fract(uv.y + uShiftY);
      float travelEnv = smoothstep(0.01, 0.12, uShiftY) * smoothstep(0.99, 0.88, uShiftY);
      float frameGap = 0.0;
      if (travelEnv > 0.001) {
        float distEdge = min(wrappedY, 1.0 - wrappedY);
        frameGap = (1.0 - smoothstep(0.016, 0.044, distEdge)) * travelEnv;
      }
      vec2 fuv = vec2(uv.x, wrappedY);

      // Heat center biased near the hot projection sun slightly above center
      vec2 hotCenter = vec2(0.54, 0.54);
      vec2 aspectD = (fuv - hotCenter) * vec2(uPlaneAspect, 1.0);
      float distHot = length(aspectD);

      float nBase = fbmNoise(fuv * 1.35 + vec2(0.0, 0.16 * melt));
      float nFine = texture2D(uNoise, fuv * 4.8 + vec2(melt * 0.20, -melt * 0.38)).r;

      // Gravity viscous drip columns beneath the hot core
      float dripBand = texture2D(uNoise, vec2(fuv.x * 6.4 + 0.13, 0.28)).r;
      float dripSharp = pow(clamp(dripBand * 1.35 - 0.18, 0.0, 1.0), 2.4);
      float dripZone = smoothstep(0.80, 0.06, fuv.y) * smoothstep(0.68, 0.10, abs(fuv.x - hotCenter.x));
      float dripAmt = dripSharp * dripZone * melt * uIntensity;

      // Buckling wave + convex sag warp across celluloid plane
      vec2 buckled = fuv;
      float warpEnv = melt * uIntensity;
      buckled.x += sin(fuv.y * 13.0 + nBase * 7.2) * 0.056 * warpEnv * (0.45 + 0.85 * (1.0 - smoothstep(0.0, 0.92, distHot)));
      buckled.y += (nBase - 0.44) * 0.105 * warpEnv;
      // Gravity sag pulls film downward in warm melted streaks
      buckled.y += dripAmt * 0.42;
      // Radial curl inward/outward around aperture center
      vec2 radialDir = normalize(aspectD + vec2(0.0001));
      float curlWave = sin(distHot * 16.0 - nBase * 4.8) * smoothstep(0.88, 0.10, distHot);
      buckled += radialDir * curlWave * 0.036 * warpEnv / vec2(uPlaneAspect, 1.0);

      // Subtle organic emulsion blisters nestled inside the heat zone
      float blisterSpec = 0.0;
      float blisterRing = 0.0;
      float blisterTint = 0.0;
      float bPow = smoothstep(0.24, 0.90, melt) * smoothstep(0.85, 0.18, distHot);
      applyBlister(fuv, vec2(0.36, 0.58), 0.088, bPow, nBase, buckled, blisterSpec, blisterRing, blisterTint);
      applyBlister(fuv, vec2(0.71, 0.48), 0.096, bPow, nFine, buckled, blisterSpec, blisterRing, blisterTint);
      applyBlister(fuv, vec2(0.45, 0.34), 0.072, bPow, nFine, buckled, blisterSpec, blisterRing, blisterTint);
      applyBlister(fuv, vec2(0.65, 0.68), 0.068, bPow, nBase, buckled, blisterSpec, blisterRing, blisterTint);
      applyBlister(fuv, vec2(0.27, 0.44), 0.058, bPow, nBase, buckled, blisterSpec, blisterRing, blisterTint);
      applyBlister(fuv, vec2(0.76, 0.64), 0.052, bPow, nFine, buckled, blisterSpec, blisterRing, blisterTint);

      // Sample original film frame
      vec2 sampleUv = clamp(coverUv(buckled), vec2(0.002), vec2(0.998));
      vec3 imgCol = texture2D(uTex, sampleUv).rgb;

      // Subtle chromatic fringing where heat warps the celluloid layers unevenly
      if (melt > 0.02) {
        float fringe = 0.014 * melt * smoothstep(0.88, 0.14, distHot);
        imgCol.r = texture2D(uTex, clamp(coverUv(buckled + vec2(fringe, 0.0)), vec2(0.002), vec2(0.998))).r;
        imgCol.b = texture2D(uTex, clamp(coverUv(buckled - vec2(fringe, 0.0)), vec2(0.002), vec2(0.998))).b;
      }

      // Compute burn field: core oval + organic noise + trailing downward melt drips
      float burnField = distHot - (nBase - 0.5) * 0.34 - (nFine - 0.5) * 0.10;
      burnField -= dripAmt * 0.42;

      // Broad warm toasted sepia -> rich amber -> charred espresso browning curve
      float toastMask = smoothstep(0.96, 0.22, burnField - (1.0 - melt) * 0.65) * smoothstep(0.04, 0.60, melt);
      float brownMask = smoothstep(0.68, 0.14, burnField - (1.0 - melt) * 0.58) * smoothstep(0.10, 0.68, melt);
      float sootMask = smoothstep(uBurnRadius + 0.19, uBurnRadius + 0.015, burnField - (1.0 - melt) * 0.48) * smoothstep(0.28, 0.92, melt);

      float lumaVal = dot(imgCol, vec3(0.299, 0.587, 0.114));
      vec3 toastTone = mix(vec3(0.32, 0.14, 0.05), vec3(1.0, 0.72, 0.36), pow(lumaVal, 0.9));
      vec3 amberTone = mix(vec3(0.16, 0.05, 0.015), vec3(0.92, 0.44, 0.12), pow(lumaVal, 0.85));
      vec3 col = mix(imgCol, toastTone, toastMask * 0.46);
      col = mix(col, amberTone, brownMask * 0.78);
      col = mix(col, vec3(0.05, 0.02, 0.01), sootMask * 0.94);

      // Thick glossy dark caramel drip streaks glistening beneath melt edge
      float dripGloss = smoothstep(0.26, 0.68, dripAmt) * smoothstep(0.02, 0.24, melt);
      col = mix(col, vec3(0.22, 0.08, 0.02), dripGloss * 0.72);
      col += vec3(0.95, 0.52, 0.18) * smoothstep(0.50, 0.84, dripAmt) * 0.32 * melt;

      // Subtle translucent blister caramel tint, delicate edge shadow, crisp lamp glint
      col = mix(col, vec3(0.52, 0.22, 0.06), clamp(blisterTint, 0.0, 0.42));
      col = mix(col, vec3(0.10, 0.035, 0.012), clamp(blisterRing * 0.65, 0.0, 0.58));
      col += vec3(1.0, 0.86, 0.58) * blisterSpec * 0.62;

      // Incandescent burn-through opening revealing raw arc-lamp glare straight through the gate
      float holeEdge = uBurnRadius * smoothstep(0.30, 0.98, melt);
      float emberBand = smoothstep(holeEdge + 0.055, holeEdge + 0.008, burnField) * smoothstep(0.35, 0.9, melt);
      float holeMask = smoothstep(holeEdge + 0.014, holeEdge - 0.018, burnField) * smoothstep(0.45, 0.95, melt);

      // Crackling glowing orange-amber rim where cellulose carbonizes
      float emberSpark = 0.78 + 0.22 * sin(nFine * 24.0 + uFlicker * 9.0);
      vec3 emberCol = mix(vec3(0.96, 0.28, 0.04), vec3(1.0, 0.78, 0.28), emberBand) * emberSpark;
      col = mix(col, emberCol, emberBand * 0.96);

      // Blinding warm-white projector bulb interior
      float bulbFalloff = clamp(1.0 - distHot / max(0.06, holeEdge * 1.45), 0.0, 1.0);
      vec3 bulbCol = mix(vec3(1.0, 0.76, 0.34), vec3(1.0, 0.98, 0.92), bulbFalloff);
      col = mix(col, bulbCol, holeMask);

      // Warm steady tungsten cast at Stop 0 vs. crisp cool archival tint on recovered Stop 2 frame
      vec3 warmGrade = mix(col, col * vec3(1.06, 0.99, 0.90), (1.0 - uCool) * (1.0 - melt * 0.65));
      vec3 coolGrade = mix(warmGrade, warmGrade * vec3(0.88, 0.97, 1.12) + vec3(0.0, 0.02, 0.04), uCool);
      col = coolGrade;

      // Subtle heat flicker & optical projector gate vignette
      col *= 1.0 + uFlicker * 0.08 * melt;
      vec2 vigUv = (fuv - 0.5) * vec2(1.0, 1.0);
      float vig = smoothstep(0.84, 0.32, length(vigUv));
      col *= 0.76 + 0.24 * vig;

      // Fine film grain
      col += (nFine - 0.5) * (0.045 + 0.03 * melt);

      // Solid black inter-frame bar during rethread pull-down
      col = mix(col, vec3(0.02, 0.015, 0.012), frameGap);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function clamp(v, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function resize() {
  const rect = aperture.getBoundingClientRect();
  const w = Math.max(200, Math.round(rect.width));
  const h = Math.max(120, Math.round(rect.height));
  renderer.setSize(w, h, false);
  uniforms.uPlaneAspect.value = w / h;
  render();
}

function render() {
  const p = clamp(proxy.p, 0, 1);

  // Melt curve peaks cleanly right at p = 0.50 (buckling melt still), zero at 0.0 and 1.0
  let melt = 0;
  if (p < 0.5) {
    melt = smooth(0.05, 0.46, p);
  } else {
    melt = 1.0 - smooth(0.54, 0.88, p);
  }

  // Vertical film rethread pull-down advancing one full frame pitch between 0.62 and 0.94
  const rethread = smooth(0.62, 0.94, p);
  const coolAmt = smooth(0.76, 0.98, p);
  const flicker = Math.sin(p * 48.0) * Math.cos(p * 19.0);

  uniforms.uMelt.value = melt;
  uniforms.uCool.value = coolAmt;
  uniforms.uShiftY.value = rethread * 1.0;
  uniforms.uFlicker.value = flicker;

  renderer.render(scene, camera);

  // Sync physical sprocket strip translation with rethread pull-down
  const sprocketOffsetPx = rethread * 108;
  railTracks.forEach((track) => {
    track.style.transform = `translateY(${sprocketOffsetPx.toFixed(1)}px)`;
  });

  // Lamp spill & sprocket hole orange glow react directly to gate burn-through
  const spillAlpha = 0.1 + melt * 0.72;
  spill.style.opacity = spillAlpha.toFixed(3);
  housing.style.setProperty('--perf-glow', (0.06 + melt * 0.44).toFixed(3));

  // Progress bar & telemetry UI
  fillEl.style.width = `${(p * 100).toFixed(1)}%`;

  const tempC = Math.round(62 + melt * 286 + coolAmt * 6);
  tempEl.textContent = `${tempC} °C`;

  const frameNum = rethread > 0.5 ? '0143' : '0142';
  frameEl.textContent = frameNum;
  codeLEl.textContent = `5219 · ${frameNum}A`;

  let stateText = 'Steady Frame';
  let stateColor = '#ff9c38';
  let activeStep = 0;
  let caption = 'Fresh celluloid held flat against the steel aperture plate under steady tungsten illumination.';

  if (p >= 0.16 && p < 0.70) {
    stateText = melt > 0.72 ? 'Stalled Melt' : 'Thermal Buckle';
    stateColor = '#ff581f';
    activeStep = 1;
    caption = 'The stalled frame blisters, browns into sepia soot, drips downward, and burns open to the arc lamp.';
  } else if (p >= 0.70) {
    stateText = p > 0.90 ? 'Rethreaded' : 'Loop Advance';
    stateColor = '#8cc9e8';
    activeStep = 2;
    caption = 'The intermittent claw pulls the damaged frame clear, locking the next cool, razor-sharp image into gate.';
  }

  stateEl.textContent = stateText;
  stateEl.style.color = stateColor;
  captionEl.textContent = caption;
  stepEls.forEach((el, idx) => el.classList.toggle('is-active', idx === activeStep));
}

window.addEventListener('resize', resize);
resize();

if (!reduceMotion) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: render,
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
