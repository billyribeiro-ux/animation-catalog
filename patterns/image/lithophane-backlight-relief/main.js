/**
 * Lithophane Backlight Relief.
 *
 * A Three.js shader models a carved bisque porcelain slab whose thickness encodes a local
 * photograph. At 0% backlight, raking front light reveals the milky wax-white bas-relief;
 * as warm lamplight rises behind the slab, Beer-Lambert attenuation develops the full image
 * in luminous greyscale-ivory relief.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ABSORPTION_K = 2.85; // Beer-Lambert optical attenuation controlling backlit contrast
const RELIEF_NORMAL_SCALE = 3.2; // raking front-lit bas-relief shading strength
const WARMTH = 0.24; // warm lamplight ivory-amber shift in transmitted glow
const SUBSURFACE_BLUR = 0.008; // translucent bisque subsurface scatter offset
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvasWrap = document.querySelector('[data-canvas-wrap]');
const haloEl = document.querySelector('[data-halo]');
const lampEl = document.querySelector('[data-lamp]');
const kelvinEl = document.querySelector('[data-kelvin]');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');

// Build a height/thickness texture from /assets/depth-color.jpg (thick = dark photo areas,
// thin = bright luminous photo areas) plus a fallback landscape relief before load.
const reliefCanvas = document.createElement('canvas');
reliefCanvas.width = 640;
reliefCanvas.height = 440;
const rctx = reliefCanvas.getContext('2d');

function paintFallbackRelief() {
  const w = reliefCanvas.width;
  const h = reliefCanvas.height;
  const g = rctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#c8c8c8');
  g.addColorStop(0.5, '#727272');
  g.addColorStop(1, '#262626');
  rctx.fillStyle = g;
  rctx.fillRect(0, 0, w, h);
}

paintFallbackRelief();

const photoTex = new THREE.CanvasTexture(reliefCanvas);
photoTex.minFilter = THREE.LinearFilter;
photoTex.magFilter = THREE.LinearFilter;
photoTex.needsUpdate = true;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
canvasWrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uPhoto: { value: photoTex },
  uBacklight: { value: reduced ? 1.0 : 0.0 },
  uAbsorption: { value: ABSORPTION_K },
  uNormalScale: { value: RELIEF_NORMAL_SCALE },
  uWarmth: { value: WARMTH },
  uSubsurface: { value: SUBSURFACE_BLUR },
  uResolution: { value: new THREE.Vector2(640, 440) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uPhoto;
    uniform float uBacklight;
    uniform float uAbsorption;
    uniform float uNormalScale;
    uniform float uWarmth;
    uniform float uSubsurface;
    uniform vec2 uResolution;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    // Thickness map: 0.0 = thin carved valley (bright in photo), 1.0 = thick porcelain ridge (dark in photo)
    float thicknessAt(vec2 uv) {
      vec3 c = texture2D(uPhoto, clamp(uv, 0.002, 0.998)).rgb;
      float luma = dot(c, vec3(0.299, 0.587, 0.114));
      // Enhance tonal separation so ridges and luminous valleys read cleanly
      float shaped = smoothstep(0.06, 0.94, luma);
      return 1.0 - shaped;
    }

    void main() {
      vec2 texel = 1.0 / uResolution;
      float d = thicknessAt(vUv);

      // Compute bas-relief surface normal from thickness gradient
      float dL = thicknessAt(vUv - vec2(texel.x * 2.0, 0.0));
      float dR = thicknessAt(vUv + vec2(texel.x * 2.0, 0.0));
      float dD = thicknessAt(vUv - vec2(0.0, texel.y * 2.0));
      float dU = thicknessAt(vUv + vec2(0.0, texel.y * 2.0));
      vec3 normal = normalize(vec3((dL - dR) * uNormalScale, (dD - dU) * uNormalScale, 1.0));

      // Subtle beveled porcelain border frame inside the plaque
      float edgeX = min(vUv.x, 1.0 - vUv.x);
      float edgeY = min(vUv.y, 1.0 - vUv.y);
      float borderMask = 1.0 - smoothstep(0.025, 0.055, min(edgeX, edgeY));
      float effThickness = mix(d, 0.92, borderMask);

      // Fine unglazed bisque ceramic micro-grain
      float grain = (hash21(floor(vUv * uResolution * 0.85)) - 0.5) * 0.032;

      // 1. Front-lit milky wax-white porcelain relief (visible even at 0% backlight)
      vec3 frontLightDir = normalize(vec3(-0.62, 0.58, 0.52));
      float diff = max(dot(normal, frontLightDir), 0.0);
      vec3 halfVec = normalize(frontLightDir + vec3(0.0, 0.0, 1.0));
      float spec = pow(max(dot(normal, halfVec), 0.0), 18.0) * 0.16;

      vec3 porcelainBase = vec3(0.86, 0.835, 0.785);
      vec3 porcelainShadow = vec3(0.68, 0.65, 0.60);
      vec3 frontLit = mix(porcelainShadow, porcelainBase, 0.35 + diff * 0.65) + spec + grain;
      // Subtle ambient occlusion in deeper carved valleys
      frontLit *= 0.93 + effThickness * 0.09;

      // 2. Backlit Beer-Lambert optical transmission through translucent porcelain
      //    Thin valleys (low effThickness) transmit bright warm light; thick highs attenuate strongly.
      float lampFalloff = 1.0 - 0.28 * pow(length((vUv - vec2(0.5, 0.48)) * vec2(1.15, 1.25)), 1.7);
      lampFalloff = clamp(lampFalloff, 0.45, 1.0);

      // Soft subsurface scatter average around the pixel
      float s1 = thicknessAt(vUv + vec2(uSubsurface, 0.0));
      float s2 = thicknessAt(vUv - vec2(uSubsurface, 0.0));
      float s3 = thicknessAt(vUv + vec2(0.0, uSubsurface));
      float s4 = thicknessAt(vUv - vec2(0.0, uSubsurface));
      float dScatter = (effThickness * 2.0 + s1 + s2 + s3 + s4) / 6.0;

      float transDirect = exp(-uAbsorption * effThickness);
      float transScatter = exp(-uAbsorption * 0.72 * dScatter);
      float transmitted = mix(transDirect, transScatter, 0.28) * lampFalloff;

      // Warm glowing greyscale-ivory porcelain tint: radiant ivory lows, smoky warm-taupe highs
      vec3 warmGlow = vec3(1.0, 0.94 - uWarmth * 0.22, 0.84 - uWarmth * 0.45);
      vec3 thickTint = vec3(0.20, 0.18, 0.165);
      vec3 backlitColor = mix(thickTint, warmGlow * 1.08, transmitted);

      // Keep crisp relief micro-shading even under strong backlight so it feels like solid ceramic
      backlitColor += (diff - 0.5) * 0.09 * (0.4 + 0.6 * effThickness) + grain * 0.7;

      // Smoothly transition from front-lit milky porcelain slab (0%) to full backlit relief (100%)
      float lampCurve = smoothstep(0.0, 1.0, uBacklight);
      vec3 finalCol = mix(frontLit * (1.0 - lampCurve * 0.62), backlitColor, lampCurve);

      // At mid backlight, blend an extra warm subsurface amber bloom in the thinnest areas
      float midBloom = sin(lampCurve * 3.14159265) * 0.16 * transScatter;
      finalCol += vec3(0.95, 0.68, 0.34) * midBloom;

      // Subtle bevel edge darkening where porcelain seats in the walnut frame
      float frameShadow = smoothstep(0.0, 0.032, min(edgeX, edgeY));
      finalCol *= 0.78 + 0.22 * frameShadow;

      gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

let currentProgress = reduced ? 1 : 0;

function resize() {
  const rect = canvasWrap.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}

function renderState(progress) {
  currentProgress = Math.max(0, Math.min(1, progress));
  uniforms.uBacklight.value = currentProgress;

  // Warm lamplight spill on the dark atelier wall behind the stand
  haloEl.style.opacity = (currentProgress * 0.95).toFixed(3);

  const pct = Math.round(currentProgress * 100);
  lampEl.textContent = `${String(pct).padStart(2, '0')}%`;
  gsap.set(fillEl, { scaleX: currentProgress });

  if (currentProgress < 0.12) {
    kelvinEl.textContent = 'Ambient';
    stateEl.textContent = 'Milky Slab';
  } else if (currentProgress < 0.75) {
    const k = Math.round(2100 + currentProgress * 1050);
    kelvinEl.textContent = `${k} K`;
    stateEl.textContent = 'Rising Glow';
  } else {
    const k = Math.round(2100 + currentProgress * 1050);
    kelvinEl.textContent = `${k} K`;
    stateEl.textContent = 'Full Relief';
  }

  renderer.render(scene, camera);
}

resize();
renderState(currentProgress);

const photo = new Image();
photo.src = '/assets/depth-color.jpg';
photo.onload = () => {
  const w = reliefCanvas.width;
  const h = reliefCanvas.height;
  rctx.drawImage(photo, 0, 0, w, h);
  photoTex.needsUpdate = true;
  renderState(currentProgress);
};

if (!reduced) {
  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      renderState(self.progress);
    },
  });
}

window.addEventListener('resize', () => {
  resize();
  renderState(currentProgress);
});
