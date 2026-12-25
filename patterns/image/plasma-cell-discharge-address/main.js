import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const CELL_COLS = 72;
const CELL_ROWS = 42;
const TOTAL_CELLS = CELL_COLS * CELL_ROWS;

const aperture = document.getElementById('aperture');
const canvas = document.getElementById('glCanvas');

const elSustain = document.getElementById('sustainVal');
const elIonized = document.getElementById('ionizedVal');
const elCells = document.getElementById('cellsVal');
const elProgress = document.getElementById('progressFill');
const elState = document.getElementById('stateBadge');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const texLoader = new THREE.TextureLoader();
const photoTex = texLoader.load('/assets/abstract-08.jpg', () => {
  renderAtProgress(proxy.p);
});
photoTex.colorSpace = THREE.SRGBColorSpace;
photoTex.minFilter = THREE.LinearFilter;
photoTex.magFilter = THREE.LinearFilter;
photoTex.wrapS = THREE.ClampToEdgeWrapping;
photoTex.wrapT = THREE.ClampToEdgeWrapping;

const uniforms = {
  uMap: { value: photoTex },
  uProgress: { value: 0.0 },
  uRes: { value: new THREE.Vector2(1200, 580) },
  uGrid: { value: new THREE.Vector2(CELL_COLS, CELL_ROWS) },
  uImgAspect: { value: 1600 / 1000 },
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
    uniform sampler2D uMap;
    uniform float uProgress;
    uniform vec2 uRes;
    uniform vec2 uGrid;
    uniform float uImgAspect;
    varying vec2 vUv;

    float hash21(vec2 n) {
      n = fract(n * vec2(123.34, 456.21));
      n += dot(n, n + 45.32);
      return fract(n.x * n.y);
    }

    vec2 coverUv(vec2 uv, float panelAspect, float imgAspect) {
      vec2 s = vec2(1.0);
      if (panelAspect > imgAspect) {
        s.y = imgAspect / panelAspect;
      } else {
        s.x = panelAspect / imgAspect;
      }
      return (uv - 0.5) * s + 0.5;
    }

    // Rounded pill distance inside subpixel well
    float pillMask(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    void main() {
      float p = clamp(uProgress, 0.0, 1.0);
      float panelAspect = uRes.x / max(uRes.y, 1.0);

      // Cell triad grid
      vec2 cellCoord = vUv * uGrid;
      vec2 cellId = floor(cellCoord);
      vec2 cellF = fract(cellCoord);

      vec2 cellCenterUv = (cellId + 0.5) / uGrid;
      vec2 imgUv = coverUv(cellCenterUv, panelAspect, uImgAspect);
      vec3 imgRgb = texture2D(uMap, clamp(imgUv, 0.002, 0.998)).rgb;

      // Boost vividness slightly so mosaic tiles sing inside dark barrier ribs
      float lumaVal = dot(imgRgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 boosted = clamp(mix(vec3(lumaVal), imgRgb, 1.24) * 1.18 + 0.04, 0.0, 1.0);

      // Three subpixel RGB stadium phosphor wells per plasma cell
      float subX = cellF.x * 3.0;
      float subIdx = floor(subX); // 0 = R, 1 = G, 2 = B
      vec2 subF = vec2(fract(subX) - 0.5, cellF.y - 0.5);

      float dWell = pillMask(subF, vec2(0.36, 0.37), 0.14);
      float well = 1.0 - smoothstep(-0.04, 0.05, dWell);
      float wellCore = exp(-dot(subF * vec2(1.9, 1.6), subF * vec2(1.9, 1.6)) * 2.4);

      // Barrier ribs between cells and horizontal sustain bus lines
      float ribX = step(cellF.x, 0.065) + step(0.935, cellF.x);
      float ribY = step(cellF.y, 0.09) + step(0.91, cellF.y);
      float rib = clamp(ribX + ribY, 0.0, 1.0);
      float busLine = smoothstep(0.06, 0.0, abs(cellF.y - 0.5)) * 0.28;

      // Address waves sweeping diagonally left->right with organic curvature
      float rnd = hash21(cellId);
      float waveCurve = sin(cellCenterUv.y * 9.0) * 0.055 + cos(cellCenterUv.y * 4.2) * 0.04;
      float coord = cellCenterUv.x * 0.84 + (1.0 - cellCenterUv.y) * 0.16 + waveCurve + (rnd - 0.5) * 0.032;

      float front = mix(-0.18, 1.22, p);
      float dist = front - coord; // positive behind wave, negative ahead

      // Sustain settles the cell into the image behind the wave
      float addressed = smoothstep(-0.05, 0.16, dist);

      // Intense violet gas discharge waves peaking during mid-address
      float waveGate = smoothstep(0.02, 0.11, p) * (1.0 - smoothstep(0.88, 0.99, p));
      float strikePrimary = exp(-pow(dist * 11.5, 2.0)) * waveGate;
      float strikeSecondary = exp(-pow((dist - 0.17) * 18.0, 2.0)) * waveGate * 0.72;
      float strikePre = exp(-pow((dist + 0.11) * 20.0, 2.0)) * waveGate * 0.42;

      // High-frequency cell breakdown spark inside the strike front
      float spark = smoothstep(0.28, 0.92, hash21(cellId + floor(p * 36.0)));
      float uvFlash = (strikePrimary * (0.75 + 0.55 * spark) + strikeSecondary * (0.6 + 0.4 * spark));

      // Dead glass surface (crisp dark architectural ribs + studio glass reflection)
      float diagSheen = exp(-pow((vUv.x * 0.75 + vUv.y * 0.55 - 0.62) * 3.8, 2.0));
      float diagSheen2 = exp(-pow((vUv.x * 0.75 + vUv.y * 0.55 - 0.34) * 11.0, 2.0));
      vec3 glassBase = vec3(0.035, 0.03, 0.055)
        + vec3(0.085, 0.075, 0.13) * diagSheen
        + vec3(0.11, 0.1, 0.17) * diagSheen2 * 0.42;
      vec3 ribCol = vec3(0.068, 0.058, 0.105) + vec3(0.11, 0.095, 0.16) * diagSheen * 0.6;
      vec3 deadPixel = mix(glassBase * (0.85 + well * 0.25) + vec3(0.03, 0.025, 0.05) * busLine, ribCol, rib);

      // Tiny standby violet pilot prime strip on far left edge when p == 0
      float pilotEdge = exp(-cellCenterUv.x * 26.0) * (1.0 - smoothstep(0.0, 0.18, p)) * (0.45 + 0.55 * sin(cellCenterUv.y * 60.0));
      deadPixel += vec3(0.42, 0.18, 0.78) * pilotEdge * well * 0.65;

      // Subpixel phosphor RGB tint
      vec3 subMask = vec3(
        step(subIdx, 0.5),
        step(0.5, subIdx) * step(subIdx, 1.5),
        step(1.5, subIdx)
      );

      // Phosphor emission (subpixel wells + slight full-cell glow bleed so full plate reads richly)
      float sustainStrength = addressed * (0.94 + 0.18 * smoothstep(0.75, 1.0, p));
      vec3 subEmissive = boosted * subMask * 1.85;
      // Soft phosphor crosstalk blend so colors don't look overly dark or noisy from afar
      vec3 cellBlend = mix(subEmissive, boosted * 1.18, 0.48);
      vec3 sustained = cellBlend * well * (0.72 + wellCore * 0.62) * sustainStrength;

      // Faint barrier rib illumination from neighboring glowing phosphor wells
      vec3 ribGlow = boosted * 0.18 * sustainStrength;
      vec3 litCell = mix(sustained, ribCol * 0.55 + ribGlow, rib * 0.88);

      // Add UV phosphor overdrive directly behind the strike crest
      vec3 uvOverdrive = (boosted * 0.75 + vec3(0.72, 0.48, 1.0) * 0.85) * strikeSecondary * well * 1.1;

      // Intense xenon-neon violet plasma discharge flash right at the strike wavefront
      vec3 plasmaArc = vec3(0.56, 0.18, 1.0) * (uvFlash * 0.95 + strikePre * 0.55)
        + vec3(0.88, 0.72, 1.0) * pow(uvFlash, 1.55) * 1.15
        + vec3(1.0, 0.97, 1.0) * smoothstep(0.62, 1.0, uvFlash) * 0.85;

      // Combine dead glass, sustained phosphor, and violet discharge bloom
      vec3 col = mix(deadPixel, litCell, addressed);
      col += uvOverdrive * 0.72;
      col += plasmaArc * (0.45 + well * 0.85);

      // Soft ambient plasma scatter halo across surrounding cells at mid-address
      col += vec3(0.38, 0.12, 0.72) * (strikePrimary * 0.34 + strikePre * 0.18);

      // Delicate front cover glass reflection overlay (always present, fainter when fully bright)
      float glassFade = mix(0.62, 0.18, p);
      col += (vec3(0.11, 0.1, 0.18) * diagSheen + vec3(0.14, 0.13, 0.22) * diagSheen2 * 0.38) * glassFade;

      // Crisp inner bezel vignette
      vec2 edge = abs(vUv - 0.5) * 2.0;
      float vig = 1.0 - smoothstep(0.86, 1.03, max(edge.x, edge.y)) * 0.34;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function renderAtProgress(pRaw) {
  const p = Math.max(0, Math.min(1, pRaw));
  uniforms.uProgress.value = p;

  const sustainV = Math.round(p * 180);
  const ionizedPct = Math.round(Math.pow(p, 0.92) * 100);
  const cellsLit = Math.round(Math.pow(p, 0.92) * TOTAL_CELLS);

  elSustain.textContent = `${String(sustainV).padStart(3, '0')} V`;
  elIonized.textContent = `${String(ionizedPct).padStart(2, '0')}%`;
  elCells.textContent = `${String(cellsLit).padStart(4, '0')} / ${TOTAL_CELLS}`;
  elProgress.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.12) {
    elState.textContent = 'Dead Glass';
  } else if (p < 0.88) {
    elState.textContent = 'UV Strike Addressing';
  } else {
    elState.textContent = 'Sustain Locked';
  }

  renderer.render(scene, camera);
}

function handleResize() {
  const rect = aperture.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(w, h);
  renderAtProgress(proxy.p);
}

const proxy = { p: 0 };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

handleResize();
window.addEventListener('resize', handleResize);

if (reducedMotion) {
  proxy.p = 1;
  renderAtProgress(1);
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
    onUpdate: () => renderAtProgress(proxy.p),
  });
}
