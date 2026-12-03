/**
 * Chromatic prism refract bar: a Three.js orthographic shader sweeps a narrow glass prism bar
 * diagonally across an image on scroll, casting crisp spectral RGB refraction streaks.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the prism bar lags behind scroll
const BAR_WIDTH = 0.13; // normalized half-width of the glass prism bar
const BAR_ANGLE = 0.63; // diagonal sweep angle in radians (~36 deg)
const DISPERSION = 0.042; // spectral RGB offset strength across the prism
const STREAK_DECAY = 0.16; // soft spectral wake width outside the glass edges
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const sweepEl = document.querySelector('[data-sweep]');
const badgeEl = document.querySelector('[data-badge]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uMap: { value: null },
  uRes: { value: new THREE.Vector2(1, 1) },
  uImgRes: { value: new THREE.Vector2(1600, 1000) },
  uBarPos: { value: -0.34 },
  uBarWidth: { value: BAR_WIDTH },
  uAngle: { value: BAR_ANGLE },
  uDispersion: { value: DISPERSION },
  uStreakDecay: { value: STREAK_DECAY },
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
  uniform float uBarPos;
  uniform float uBarWidth;
  uniform float uAngle;
  uniform float uDispersion;
  uniform float uStreakDecay;

  vec2 coverUv(vec2 uv) {
    float viewAspect = uRes.x / max(1.0, uRes.y);
    float imgAspect = uImgRes.x / max(1.0, uImgRes.y);
    vec2 s = vec2(1.0);
    if (viewAspect > imgAspect) {
      s.y = imgAspect / viewAspect;
    } else {
      s.x = viewAspect / imgAspect;
    }
    return (uv - 0.5) * s + 0.5;
  }

  vec3 readTex(vec2 uv) {
    return texture2D(uMap, clamp(coverUv(uv), 0.001, 0.999)).rgb;
  }

  void main() {
    float aspect = uRes.x / max(1.0, uRes.y);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    vec2 normalDir = vec2(cos(uAngle), sin(uAngle));
    vec2 tangentDir = vec2(-normalDir.y, normalDir.x);

    float dist = dot(p, normalDir) - uBarPos * aspect * 0.72;
    float absDist = abs(dist);
    float edgeMask = 1.0 - smoothstep(uBarWidth - 0.006, uBarWidth + 0.006, absDist);

    // Subtle spectral streak halo outside the bar borders.
    float streakEnv = exp(-max(0.0, absDist - uBarWidth) / uStreakDecay) * (1.0 - edgeMask);
    float normLocal = clamp(dist / max(0.001, uBarWidth), -1.0, 1.0);

    // Cylindrical glass refraction bends rays inward near the bar bevels.
    float lensCurve = sin(normLocal * 3.14159265) * 0.036;
    float ripple = sin(dot(p, tangentDir) * 28.0) * 0.003 * edgeMask;
    vec2 refractShift = normalDir * (lensCurve + ripple) * edgeMask;

    // Five-tap spectral dispersion inside the bar plus crisp streak echoes right outside it.
    float spread = uDispersion * (edgeMask * (0.65 + 0.55 * abs(normLocal)) + streakEnv * 0.58);
    vec2 dispVec = normalDir * spread;

    vec3 colBase = readTex(vUv);
    float cR = readTex(vUv + refractShift + dispVec * 1.25).r;
    float cY = readTex(vUv + refractShift + dispVec * 0.55).r * 0.5 + readTex(vUv + refractShift + dispVec * 0.55).g * 0.5;
    float cG = readTex(vUv + refractShift).g;
    float cC = readTex(vUv + refractShift - dispVec * 0.55).g * 0.5 + readTex(vUv + refractShift - dispVec * 0.55).b * 0.5;
    float cB = readTex(vUv + refractShift - dispVec * 1.25).b;

    vec3 refracted = vec3(
      cR * 0.78 + cY * 0.22,
      cG * 0.68 + cY * 0.16 + cC * 0.16,
      cB * 0.78 + cC * 0.22
    );

    // Mix refracted body inside glass bar and subtle prismatic flare outside it.
    vec3 color = mix(colBase, refracted * 1.12, edgeMask);
    color = mix(color, max(color, refracted * 1.06), streakEnv * 0.52);

    // Crisp beveled glass edge highlights and internal sheen.
    float rimOuter = exp(-pow((absDist - uBarWidth) / 0.007, 2.0));
    float rimInner = exp(-pow((absDist - uBarWidth * 0.82) / 0.012, 2.0)) * edgeMask;
    float specTint = smoothstep(-0.8, 0.9, dot(p, tangentDir));
    vec3 spectralEdge = mix(vec3(0.45, 0.85, 1.0), vec3(1.0, 0.52, 0.38), step(0.0, dist));

    color += vec3(0.95, 0.97, 1.0) * rimOuter * (0.48 + 0.25 * specTint);
    color += spectralEdge * rimInner * 0.34;
    color += vec3(0.10, 0.13, 0.18) * edgeMask * (0.25 + 0.4 * (1.0 - abs(normLocal)));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(mesh);

const state = { progress: 0 };

function draw() {
  const pos = -0.34 + state.progress * 0.68;
  uniforms.uBarPos.value = pos;
  sweepEl.textContent = `${String(Math.round(state.progress * 100)).padStart(2, '0')}%`;
  badgeEl.textContent = `BAR POS · ${pos >= 0 ? '+' : ''}${pos.toFixed(2)}`;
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
loader.load('/assets/abstract-07.jpg', (tex) => {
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
