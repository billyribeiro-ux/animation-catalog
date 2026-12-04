/**
 * Five-fold Penrose quasicrystal interference shader in burnished gold and sumi ink.
 *
 * Five unit wavevectors spaced by 72 degrees (2*pi/5) interfere at both a fundamental
 * frequency and its golden-ratio harmonic (phi = 1.618034). Driving a perpendicular phason
 * shift transforms the aperiodic stars and decagonal rosettes smoothly without translational
 * repetition. Exact analytic gradients normalize contour widths and light the gilded relief.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_FREQ = 30.0; // spatial frequency of the five-fold plane wave lattice
const PHASE_SPEED = 1.45; // radians per second of perpendicular phason phase drift
const ROTATE_SPEED = 0.085; // gentle rotation speed of the five-fold symmetry axes
const HARMONIC_MIX = 0.24; // blend weight of the golden-ratio (phi) secondary harmonic
const DPR_CAP = 1.25; // pixel ratio cap for crisp anti-aliased gold filigree
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phasonLabel = document.querySelector('[data-phason]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const resolution = new THREE.Vector2();
const pointer = new THREE.Vector2();
const targetPointer = new THREE.Vector2();

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uWaveFreq;
  uniform float uPhaseSpeed;
  uniform float uRotateSpeed;
  uniform float uHarmonicMix;
  uniform vec2 uPointer;

  const float PHI = 1.6180339887;
  const float STEP_ANGLE = 1.2566370614; // 2 * pi / 5

  // Evaluate 5-fold quasicrystal sum and its exact 2D gradient (returned as vec3(val, gx, gy)).
  vec3 fiveFoldField(vec2 p, float freq, float phaseShift) {
    float val = 0.0;
    vec2 grad = vec2(0.0);

    for (int m = 0; m < 5; m++) {
      float a = float(m) * STEP_ANGLE;
      vec2 k = vec2(cos(a), sin(a));
      float arg = freq * dot(k, p) + phaseShift;
      val += cos(arg);
      grad -= sin(arg) * k * freq;
    }
    return vec3(val, grad) * 0.2;
  }

  void main() {
    float minDim = min(uResolution.x, uResolution.y);
    float px = 1.0 / minDim;

    vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / minDim;

    // Gentle rotation + subtle pointer parallax in symmetry space.
    float rot = uTime * uRotateSpeed + uPointer.x * 0.16;
    float ca = cos(rot);
    float sa = sin(rot);
    vec2 q = mat2(ca, -sa, sa, ca) * (p - uPointer * 0.06);

    float phason = uTime * uPhaseSpeed;

    // Primary 5-fold field + golden-ratio harmonic field for rich Penrose subdivision detail.
    vec3 f1 = fiveFoldField(q, uWaveFreq, phason);
    vec3 f2 = fiveFoldField(q, uWaveFreq * PHI, -phason * PHI + 0.55);

    float height = mix(f1.x, f2.x, uHarmonicMix);
    vec2 grad = mix(f1.yz, f2.yz, uHarmonicMix);
    float gLen = max(length(grad), 0.35);

    // Sculpted metallic normal from exact wave gradient.
    vec3 normal = normalize(vec3(-grad * 0.032, 1.0));
    vec3 lightDir1 = normalize(vec3(cos(uTime * 0.65) * 0.6, sin(uTime * 0.65) * 0.6, 0.78));
    vec3 lightDir2 = normalize(vec3(-0.55, 0.45, 0.72));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);

    float diff1 = max(dot(normal, lightDir1), 0.0);
    float spec1 = pow(max(dot(reflect(-lightDir1, normal), viewDir), 0.0), 22.0);
    float spec2 = pow(max(dot(reflect(-lightDir2, normal), viewDir), 0.0), 14.0);

    // Crisp two-tone plate: burnished gold leaf against carved sumi ink, split at field zero.
    float aaWidth = px * gLen * 1.6;
    float goldSide = smoothstep(-aaWidth, aaWidth, height);

    vec3 sumiDeep = vec3(0.026, 0.028, 0.038);
    vec3 sumiMid = vec3(0.082, 0.078, 0.088);
    vec3 antiqueBronze = vec3(0.44, 0.31, 0.13);
    vec3 goldLeaf = vec3(0.88, 0.68, 0.30);
    vec3 champagne = vec3(1.0, 0.92, 0.70);

    // Brushed metallic response across the gold regions.
    vec3 goldTone = mix(antiqueBronze, goldLeaf, 0.40 + 0.60 * diff1);
    goldTone = mix(goldTone, champagne, clamp(spec1 * 0.9 + spec2 * 0.22, 0.0, 0.85));

    // Fine phi-harmonic pinstripes engraved inside the gold leaf.
    float gLenH = max(length(f2.yz), 0.35);
    float distHarm = abs(f2.x) / gLenH;
    float pinstripe = smoothstep(px * 1.8, px * 0.5, distHarm);
    goldTone = mix(goldTone, antiqueBronze * 0.85, pinstripe * 0.38);

    // Carved lacquer relief on the ink side.
    vec3 inkTone = mix(sumiDeep, sumiMid, clamp(0.5 + 0.6 * height, 0.0, 1.0));
    inkTone += vec3(0.30, 0.23, 0.12) * spec1 * 0.20;

    vec3 col = mix(inkTone, goldTone, goldSide);

    // Champagne hairline riding the gold/ink boundary.
    float distEdge = abs(height) / gLen;
    float edgeLine = smoothstep(px * 2.6, px * 0.6, distEdge);
    col += champagne * edgeLine * 0.42;

    // Luminous star nodes where all five primary waves peak together.
    float peakStar = smoothstep(0.62, 0.92, f1.x);
    col += champagne * peakStar * (0.45 + 0.40 * spec1);

    // Edge vignette keeps attention centered on the decagonal golden lattice.
    float vig = 1.0 - 0.30 * dot(p, p);
    col *= clamp(vig, 0.56, 1.0);
    col = col / (1.0 + col * 0.18);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uResolution: { value: resolution },
  uTime: { value: 0.9 },
  uWaveFreq: { value: WAVE_FREQ },
  uPhaseSpeed: { value: PHASE_SPEED },
  uRotateSpeed: { value: ROTATE_SPEED },
  uHarmonicMix: { value: HARMONIC_MIX },
  uPointer: { value: pointer },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
  depthWrite: false,
  depthTest: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.getDrawingBufferSize(resolution);
}

window.addEventListener('resize', resize);
window.addEventListener('pointermove', (event) => {
  targetPointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  targetPointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
});

resize();

const startWall = performance.now();
function renderFrame(elapsedSeconds) {
  const scale = reduced ? 0.18 : 1.0;
  const t = 0.9 + elapsedSeconds * scale;
  pointer.lerp(targetPointer, 0.08);
  uniforms.uTime.value = t;

  if (phasonLabel) {
    const rad = ((t * PHASE_SPEED) % (Math.PI * 2)).toFixed(2);
    phasonLabel.textContent = `${rad} rad`;
  }

  renderer.render(scene, camera);
}

renderFrame(0);

function frame(now) {
  renderFrame((now - startWall) * 0.001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
