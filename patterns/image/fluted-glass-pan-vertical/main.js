/**
 * Fluted glass pan vertical: a Three.js orthographic shader slides a translucent vertically
 * ribbed glass sheet smoothly across a photograph on scroll, bending image UVs through
 * cylindrical vertical flutes with subtle spectral separation, specular ridges, and edge shadow.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the fluted glass sheet lags behind scroll
const SHEET_WIDTH = 0.52; // normalized width of the sliding ribbed glass pane
const FLUTE_COUNT = 28.0; // number of vertical cylindrical ribs across the full frame
const REFRACT_AMT = 0.038; // horizontal UV refraction amplitude inside each flute
const CHROMA_SPLIT = 0.009; // subtle RGB dispersion across flute edges
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const posEl = document.querySelector('[data-pos]');
const pctEl = document.querySelector('[data-pct]');
const thumbEl = document.querySelector('[data-thumb]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uRes: { value: new THREE.Vector2(1, 1) },
  uImgRes: { value: new THREE.Vector2(1600, 1000) },
  uSheetCenter: { value: 0.28 },
  uSheetHalf: { value: SHEET_WIDTH * 0.5 },
  uFlutes: { value: FLUTE_COUNT },
  uRefract: { value: REFRACT_AMT },
  uChroma: { value: CHROMA_SPLIT },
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
  uniform vec2 uRes;
  uniform vec2 uImgRes;
  uniform float uSheetCenter;
  uniform float uSheetHalf;
  uniform float uFlutes;
  uniform float uRefract;
  uniform float uChroma;

  vec2 coverUv(vec2 uv) {
    float viewAspect = uRes.x / max(1.0, uRes.y);
    float imgAspect = uImgRes.x / max(1.0, uImgRes.y);
    vec2 s = vec2(1.0);
    if (viewAspect > imgAspect) s.y = imgAspect / viewAspect;
    else s.x = viewAspect / imgAspect;
    return (uv - 0.5) * s + 0.5;
  }

  vec3 readPhoto(vec2 uv) {
    return texture2D(uMap, clamp(coverUv(uv), 0.001, 0.999)).rgb;
  }

  void main() {
    vec3 clearCol = readPhoto(vUv);

    float relX = vUv.x - uSheetCenter;
    float edgeDist = abs(relX) - uSheetHalf;
    float inSheet = 1.0 - smoothstep(-0.003, 0.003, edgeDist);

    // Soft architectural drop shadow right outside the vertical glass borders.
    float outerShadow = exp(-max(0.0, edgeDist) / 0.018) * (1.0 - inSheet) * 0.28;

    // Cylindrical vertical ribs tied to the sliding sheet coordinates.
    float flutePhase = fract((relX + uSheetHalf) * uFlutes);
    float fluteNorm = flutePhase * 2.0 - 1.0; // -1..+1 across each vertical rib
    float curveSlope = sin(fluteNorm * 3.14159265);
    float ridge = pow(max(0.0, 1.0 - abs(fluteNorm - 0.18) * 1.45), 3.0);
    float groove = pow(abs(fluteNorm), 5.0);

    // Subtle frosted blur + horizontal cylindrical refraction inside each vertical rib.
    vec2 baseShift = vec2(curveSlope * uRefract, 0.0);
    float blurStep = 0.0045;
    vec3 refrR = (
      readPhoto(vUv + baseShift + vec2(uChroma, blurStep)) +
      readPhoto(vUv + baseShift + vec2(uChroma, -blurStep)) +
      readPhoto(vUv + baseShift + vec2(uChroma, 0.0))
    ) / 3.0;
    vec3 refrG = (
      readPhoto(vUv + baseShift + vec2(0.0, blurStep)) +
      readPhoto(vUv + baseShift + vec2(0.0, -blurStep)) +
      readPhoto(vUv + baseShift)
    ) / 3.0;
    vec3 refrB = (
      readPhoto(vUv + baseShift - vec2(uChroma, -blurStep)) +
      readPhoto(vUv + baseShift - vec2(uChroma, blurStep)) +
      readPhoto(vUv + baseShift - vec2(uChroma, 0.0))
    ) / 3.0;

    vec3 glassCol = vec3(refrR.r, refrG.g, refrB.b);

    // Frosted milky tint, bright vertical specular ridges, and dark flute valleys.
    glassCol = mix(glassCol, vec3(0.92, 0.94, 0.96), 0.09);
    glassCol += vec3(0.96, 0.98, 1.0) * ridge * 0.20;
    glassCol -= vec3(0.14, 0.16, 0.20) * groove * 0.42;

    // Crisp beveled glass left and right vertical edges.
    float bezel = exp(-pow(edgeDist / 0.0035, 2.0));
    vec3 col = mix(clearCol * (1.0 - outerShadow), glassCol, inSheet);
    col += vec3(0.95, 0.97, 1.0) * bezel * 0.42;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(mesh);

const state = { progress: 0 };

function draw() {
  const p = state.progress;
  const eased = p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2;
  const minCenter = 0.02 + SHEET_WIDTH * 0.5;
  const maxCenter = 0.98 - SHEET_WIDTH * 0.5;
  uniforms.uSheetCenter.value = minCenter + (maxCenter - minCenter) * eased;

  posEl.textContent = p < 0.3 ? 'LEFT' : p > 0.7 ? 'RIGHT' : 'CENTER';
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  thumbEl.style.transform = `translateX(${(eased * 92).toFixed(1)}%)`;
  renderer.render(scene, camera);
}

function resize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(w, h);
  draw();
}

const loader = new THREE.TextureLoader();
loader.load('/assets/abstract-01.jpg', (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.NoColorSpace;
  uniforms.uMap.value = tex;
  if (tex.image) uniforms.uImgRes.value.set(tex.image.width, tex.image.height);
  draw();
});

resize();
new ResizeObserver(resize).observe(stage);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: draw,
}, 0);
