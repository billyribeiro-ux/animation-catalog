/**
 * Pixel grid distortion plane: a full-bleed textured WebGL plane divided into a discrete
 * pixel-cell grid whose quantized UVs ripple outward from periodic shockwave impulses.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 48.0; // number of discrete distortion cells across the plane
const PULSE_PERIOD = 2.4; // seconds between periodic shockwave impulses
const WAVE_WIDTH = 0.16; // radial thickness of each expanding shockwave ring
const DISTORT_STRENGTH = 0.13; // maximum radial UV displacement per cell
const CHROMA_SPLIT = 0.018; // chromatic RGB offset along the shockwave crest
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const radiusEl = document.querySelector('[data-radius]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const loader = new THREE.TextureLoader();
const artwork = loader.load('/assets/abstract-02.jpg', () => {
  renderer.render(scene, camera);
});
artwork.colorSpace = THREE.SRGBColorSpace;
artwork.wrapS = THREE.MirroredRepeatWrapping;
artwork.wrapT = THREE.MirroredRepeatWrapping;

const material = new THREE.ShaderMaterial({
  uniforms: {
    uMap: { value: artwork },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uImgAspect: { value: 1600 / 1000 },
    uGridCols: { value: GRID_COLS },
    uPeriod: { value: PULSE_PERIOD },
    uWaveWidth: { value: WAVE_WIDTH },
    uStrength: { value: DISTORT_STRENGTH },
    uChroma: { value: CHROMA_SPLIT },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform float uTime;
    uniform vec2 uRes;
    uniform float uImgAspect;
    uniform float uGridCols;
    uniform float uPeriod;
    uniform float uWaveWidth;
    uniform float uStrength;
    uniform float uChroma;

    varying vec2 vUv;

    // Cover-fit UVs so the artwork never stretches on resize
    vec2 coverUv(vec2 uv, float viewAspect, float imgAspect) {
      vec2 s = vec2(1.0);
      if (viewAspect > imgAspect) {
        s.y = imgAspect / viewAspect;
      } else {
        s.x = viewAspect / imgAspect;
      }
      return (uv - 0.5) * s + 0.5;
    }

    // Evaluates one expanding circular shockwave envelope and outward displacement vector
    vec3 shockwave(vec2 aspectUv, vec2 origin, float phase, float width) {
      vec2 delta = aspectUv - origin;
      float dist = length(delta);
      vec2 dir = dist > 0.0001 ? delta / dist : vec2(0.0);
      float radius = phase * 1.45;
      float diff = dist - radius;
      float ring = exp(-(diff * diff) / (width * width));
      // Oscillatory shockwave ripple inside the expanding ring band
      float ripple = sin(diff * 28.0) * ring;
      float decay = smoothstep(0.0, 0.08, phase) * (1.0 - smoothstep(0.68, 1.0, phase));
      return vec3(dir * ripple * decay, ring * decay);
    }

    void main() {
      float viewAspect = uRes.x / max(uRes.y, 1.0);
      vec2 gridDims = vec2(uGridCols, floor(uGridCols / viewAspect));

      // Quantize UVs to cell centers so the distortion moves discrete pixel-grid tiles
      vec2 cellIndex = floor(vUv * gridDims);
      vec2 cellLocal = fract(vUv * gridDims);
      vec2 cellCenter = (cellIndex + 0.5) / gridDims;

      vec2 aspectCell = (cellCenter - 0.5) * vec2(viewAspect, 1.0);

      // Two staggered periodic shockwaves originating from alternating focal points
      float p1 = fract(uTime / uPeriod);
      float p2 = fract(uTime / uPeriod + 0.5);
      float idx1 = floor(uTime / uPeriod);
      float idx2 = floor(uTime / uPeriod + 0.5);

      vec2 o1 = vec2(sin(idx1 * 2.1) * 0.36, cos(idx1 * 1.7) * 0.16);
      vec2 o2 = vec2(cos(idx2 * 2.5) * 0.38, sin(idx2 * 1.9) * 0.18);

      vec3 sw1 = shockwave(aspectCell, o1, p1, uWaveWidth);
      vec3 sw2 = shockwave(aspectCell, o2, p2, uWaveWidth * 0.85);

      vec2 disp = (sw1.xy + sw2.xy) * uStrength;
      float energy = clamp(sw1.z + sw2.z, 0.0, 1.2);

      // Blend smoothly between crisp original UVs outside the wave and quantized grid cells inside
      vec2 baseUv = mix(vUv, cellCenter, clamp(energy * 0.92, 0.0, 0.92));
      vec2 distortedUv = coverUv(baseUv - disp, viewAspect, uImgAspect);

      // Chromatic aberration split along the radial displacement direction
      vec2 chromaOff = disp * (uChroma / max(uStrength, 0.001));
      float r = texture2D(uMap, distortedUv + chromaOff).r;
      float g = texture2D(uMap, distortedUv).g;
      float b = texture2D(uMap, distortedUv - chromaOff).b;
      vec3 col = vec3(r, g, b);

      // Crisp pixel-grid mortar lines revealed prominently as the shockwave sweeps through
      float borderX = smoothstep(0.0, 0.09, cellLocal.x) * smoothstep(1.0, 0.91, cellLocal.x);
      float borderY = smoothstep(0.0, 0.09, cellLocal.y) * smoothstep(1.0, 0.91, cellLocal.y);
      float cellOutline = 1.0 - borderX * borderY;

      col = mix(col, col * 0.52, cellOutline * (0.16 + 0.58 * energy));
      // Luminous warm crest highlight along the shockwave front
      col += vec3(1.0, 0.78, 0.52) * energy * (0.22 + 0.45 * cellOutline);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

const startMs = performance.now();

function renderFrame(nowMs) {
  const t = (nowMs - startMs) * 0.001 + 0.55;
  material.uniforms.uTime.value = t;
  const phase = (t / PULSE_PERIOD) % 1;
  radiusEl.textContent = `R ${(phase * 1.45).toFixed(2)}`;
  renderer.render(scene, camera);
}

renderFrame(startMs);
renderer.setAnimationLoop(renderFrame);
