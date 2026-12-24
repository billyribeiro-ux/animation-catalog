/**
 * Kaleidoscope Prism Tunnel Scroll.
 *
 * A hexagonal dihedral mirror-prism tunnel built in a Three.js fragment shader. Scrolling
 * advances the camera through layered stained-glass geometric shards while twisting the
 * 6-fold symmetry plane and opening the radial aperture from a tight folded core to a
 * full-frame prism bloom.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SYMMETRY_FOLDS = 6.0;
const FLIGHT_DEPTH = 4.2;
const TWIST_TURNS = Math.PI * 1.15;
const DRIFT_SPEED = 0.14;
// ---------------------------------------------------------------------------------------------

const CHAPTERS = [
  {
    stage: '01 · Folded Core',
    heading: 'Prism Chamber',
    copy: 'Six obsidian mirrors fold stained cobalt, coral, and gold shards tightly around the vanishing point.',
  },
  {
    stage: '02 · Expanding Facets',
    heading: 'Mirror Flight',
    copy: 'Forward travel twists the hexagonal symmetry plane as bevelled glass planes separate and refract.',
  },
  {
    stage: '03 · Wide Prism Bloom',
    heading: 'Chromatic Aperture',
    copy: 'Full-frame stained facets bloom outward across obsidian ribs in cobalt, coral, and burnished gold.',
  },
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stageEl = document.querySelector('.stage');
const twistEl = document.querySelector('[data-twist]');
const depthEl = document.querySelector('[data-depth]');
const stageLabelEl = document.querySelector('[data-stage]');
const headingEl = document.querySelector('[data-heading]');
const copyEl = document.querySelector('[data-copy]');
const bloomEl = document.querySelector('[data-bloom]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uProgress: { value: 0 },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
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

  uniform float uTime;
  uniform float uProgress;
  uniform vec2 uResolution;

  const float TWO_PI = 6.28318530718;
  const float FOLDS = ${SYMMETRY_FOLDS.toFixed(1)};

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  // Hexagonal signed distance in 2D
  float sdHex(vec2 p, float r) {
    const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
    p = abs(p);
    p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
    p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
    return length(p) * sign(p.y);
  }

  // Fold coordinates into a 6-fold dihedral kaleidoscope wedge
  vec2 kaleidoFold(vec2 p, float twist) {
    p = rot2(twist) * p;
    float ang = atan(p.y, p.x);
    float sector = TWO_PI / FOLDS;
    ang = mod(ang, sector);
    ang = abs(ang - sector * 0.5);
    return vec2(cos(ang), sin(ang)) * length(p);
  }

  // Faceted stained-glass shard field inside one tunnel slice
  vec4 shardLayer(vec2 p, float sliceId, float bloom) {
    // Rotate each slice slightly for layered depth
    p = rot2(sliceId * 0.42 + bloom * 0.35) * p;

    // Triangular / diamond bevelled shard tiling inside the mirrored wedge
    vec2 cellScale = vec2(2.6, 2.2);
    vec2 g = p * cellScale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;

    // Skewed crystalline shard planes
    float d1 = abs(f.x * 0.85 + f.y * 0.52) - 0.24;
    float d2 = abs(f.x * 0.48 - f.y * 0.88) - 0.20;
    float shardDist = max(d1, d2);

    // Pick stained-glass hue from obsidian / cobalt / coral / gold palette
    float h = fract(sin(dot(id + sliceId * 7.13, vec2(127.1, 311.7))) * 43758.5453);
    vec3 cobalt = vec3(0.11, 0.40, 0.98);
    vec3 coral  = vec3(0.98, 0.34, 0.29);
    vec3 gold   = vec3(0.96, 0.74, 0.26);
    vec3 ice    = vec3(0.45, 0.74, 1.00);

    vec3 glassCol = h < 0.36 ? cobalt : (h < 0.68 ? coral : (h < 0.90 ? gold : ice));

    // Facet interior shading + crisp lead-came specular bevel
    float fill = smoothstep(0.03, -0.02, shardDist);
    float bevel = exp(-abs(shardDist) * 42.0);
    float facetGrad = 0.58 + 0.42 * sin(f.x * 5.0 - f.y * 4.0 + sliceId);

    // Radial ring mask so shards expand outward as bloom increases
    float rad = length(p);
    float ringInner = mix(0.06, 0.14, bloom);
    float ringOuter = mix(0.42, 1.38, bloom);
    float ringMask = smoothstep(ringInner, ringInner + 0.08, rad) * smoothstep(ringOuter, ringOuter - 0.22, rad);

    vec3 col = glassCol * fill * facetGrad * 0.95 + mix(gold, vec3(1.0), 0.45) * bevel * 0.75;
    float alpha = clamp((fill * 0.85 + bevel * 0.7) * ringMask, 0.0, 1.0);
    return vec4(col, alpha);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
    // Lift vanishing point slightly above bottom title band for balanced 1280x720 composition
    vec2 p = (vUv - vec2(0.5, 0.55)) * aspect * 2.0;

    float prog = clamp(uProgress, 0.0, 1.0);
    float t = uTime * ${DRIFT_SPEED.toFixed(2)};
    float twist = prog * ${TWIST_TURNS.toFixed(3)} + t * 0.22;
    float flight = prog * ${FLIGHT_DEPTH.toFixed(2)} + t * 0.18;

    // Deep obsidian base with subtle radial chamber glow
    float r = length(p);
    vec3 obsidian = vec3(0.025, 0.027, 0.048);
    vec3 col = obsidian;

    // Folded hexagonal tunnel ribs receding to the vanishing point
    vec2 kBase = kaleidoFold(p, twist * 0.5);
    float hexR = sdHex(rot2(twist * 0.5) * p, 0.0);
    float tunnelDepth = 0.95 / (hexR + 0.16) + flight * 1.4;
    float ribLines = smoothstep(0.92, 0.99, abs(sin(tunnelDepth * 3.14159)));
    float spokeAngle = abs(sin((atan(p.y, p.x) + twist * 0.5) * FOLDS * 0.5));
    float mirrorSeam = smoothstep(0.03, 0.0, spokeAngle) * smoothstep(0.06, 0.25, r);

    // Subtle cobalt/gold reflection on the obsidian mirror walls
    vec3 wallTint = mix(vec3(0.06, 0.14, 0.34), vec3(0.28, 0.12, 0.18), 0.5 + 0.5 * sin(tunnelDepth * 0.8));
    col += wallTint * (0.28 + 0.42 * prog) * smoothstep(1.65, 0.08, r);
    col += vec3(0.96, 0.75, 0.32) * ribLines * (0.16 + 0.22 * prog) * smoothstep(1.5, 0.12, r);
    col += vec3(0.62, 0.78, 1.0) * mirrorSeam * (0.18 + 0.15 * prog);

    // Accumulate 6 layered kaleidoscope shard planes flying past the camera
    float apertureScale = mix(2.35, 0.76, prog);
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float z = fract(fi / 6.0 - flight * 0.22);
      float depthScale = mix(0.28, 2.55, z) * apertureScale;
      float depthFade = smoothstep(0.0, 0.22, z) * smoothstep(1.0, 0.68, z);

      vec2 kp = kaleidoFold(p * depthScale, twist + fi * 0.26);
      vec4 shard = shardLayer(kp, fi + floor(flight * 0.22 + fi / 6.0), prog);

      col += shard.rgb * shard.a * depthFade * mix(0.62, 1.05, prog);
    }

    // Central hexagonal prism core jewel
    float coreSize = mix(0.14, 0.32, prog);
    float coreHex = sdHex(rot2(twist) * p, coreSize);
    float coreRim = exp(-abs(coreHex) * 34.0);
    float coreGlow = exp(-r * mix(6.5, 2.8, prog));
    col += vec3(0.98, 0.78, 0.36) * coreRim * 0.85;
    col += mix(vec3(0.18, 0.52, 1.0), vec3(1.0, 0.45, 0.32), prog) * coreGlow * (0.55 + 0.4 * prog);

    // Outer hexagonal aperture vignette opens wide as scroll progresses
    float outerHex = sdHex(rot2(twist * 0.25) * p, mix(0.56, 1.55, prog));
    float apertureMask = smoothstep(0.32, -0.06, outerHex);
    col = mix(obsidian * 0.85, col, mix(0.28, 1.0, apertureMask));

    // Filmic tone curve
    col = col / (1.0 + col * 0.48);
    col = pow(max(col, 0.0), vec3(0.92));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
scene.add(quad);

function updateState(progress) {
  const p = Math.min(1, Math.max(0, progress));
  uniforms.uProgress.value = p;

  const deg = Math.round(p * (TWIST_TURNS * 180 / Math.PI));
  const meters = (p * 37.0).toFixed(1).padStart(4, '0');
  const bloomPct = Math.round(12 + p * 88);

  twistEl.textContent = `${String(deg).padStart(3, '0')}°`;
  depthEl.textContent = `${meters} M`;
  bloomEl.textContent = `${bloomPct}%`;
  fillEl.style.transform = `scaleX(${Math.max(0.06, p)})`;

  const idx = p < 0.34 ? 0 : p < 0.76 ? 1 : 2;
  const ch = CHAPTERS[idx];
  stageLabelEl.textContent = ch.stage;
  headingEl.textContent = ch.heading;
  copyEl.textContent = ch.copy;
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    updateState(self.progress);
    renderer.render(scene, camera);
  },
});

updateState(0);
renderer.render(scene, camera);

const startMs = performance.now();
function animate(nowMs) {
  if (!reducedMotion) {
    uniforms.uTime.value = (nowMs - startMs) / 1000;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  renderer.render(scene, camera);
});
