/**
 * Overlapping offset concentric ring gratings producing sweeping optical moire beats.
 *
 * Two primary carbon-ink circular gratings with slightly detuned pitch (1 : 1.04) and a
 * subtle vermilion harmonic plate orbit continuously across a light gallery ground. Exact
 * analytical screen-space derivatives anti-alias every ring cleanly so macroscopic hyperbolic
 * and elliptic beat bands glide smoothly without shimmering noise.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RING_FREQ = 24.0; // concentric ring cycles across half the viewport height
const PITCH_RATIO = 1.04; // slight frequency detuning between grating A and grating B
const LINE_DUTY = 0.245; // half-duty fraction of each dark ring (0.25 = 50% ink coverage)
const ORBIT_SPEED = 0.85; // angular velocity of the orbiting grating centers
const PHASE_DRIFT = 0.9; // radial phase travel speed in cycles per second
const DPR_CAP = 1.25; // pixel ratio cap for razor-sharp concentric edges
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const sepLabel = document.querySelector('[data-sep]');
const beatLabel = document.querySelector('[data-beat]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const resolution = new THREE.Vector2();
const centerA = new THREE.Vector2();
const centerB = new THREE.Vector2();
const centerC = new THREE.Vector2();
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
  uniform vec2 uCenterA;
  uniform vec2 uCenterB;
  uniform vec2 uCenterC;
  uniform float uRingFreq;
  uniform float uPitchRatio;
  uniform float uLineDuty;
  uniform float uPhaseDrift;

  // Anti-aliased concentric circular grating using exact analytical radial derivative.
  float ringGrating(vec2 p, vec2 center, float freq, float phaseShift, float duty, float px) {
    float r = length(p - center);
    float cyc = r * freq - phaseShift;
    float edge = abs(fract(cyc) - 0.5);
    float aa = max(freq * px * 1.4, 0.018);
    // Soften the tiny singularity right at r = 0.
    float coreFade = smoothstep(0.0, 0.85 / freq, r);
    return (1.0 - smoothstep(duty - aa, duty + aa, edge)) * coreFade;
  }

  float reticle(vec2 p, vec2 center, float px) {
    vec2 d = p - center;
    float r = length(d);
    float ring = smoothstep(px * 2.2, px * 0.4, abs(r - 0.022));
    float crossX = smoothstep(px * 1.6, px * 0.3, abs(d.y)) * smoothstep(0.042, 0.01, abs(d.x)) * step(0.009, abs(d.x));
    float crossY = smoothstep(px * 1.6, px * 0.3, abs(d.x)) * smoothstep(0.042, 0.01, abs(d.y)) * step(0.009, abs(d.y));
    float dotC = smoothstep(px * 5.0, px * 2.2, r);
    return clamp(ring + crossX + crossY + dotC, 0.0, 1.0);
  }

  void main() {
    float minDim = min(uResolution.x, uResolution.y);
    float px = 1.0 / minDim;

    vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / minDim;

    float gA = ringGrating(p, uCenterA, uRingFreq, uTime * uPhaseDrift, uLineDuty, px);
    float gB = ringGrating(p, uCenterB, uRingFreq * uPitchRatio, -uTime * uPhaseDrift * 0.65, uLineDuty, px);
    float gC = ringGrating(p, uCenterC, uRingFreq * 0.52, uTime * uPhaseDrift * 0.4, 0.14, px);

    // Physical dual-transparency optical combination: rings darken ink wherever either plate blocks light.
    float inkMask = 1.0 - (1.0 - gA * 0.90) * (1.0 - gB * 0.90);

    // Compute constructive/destructive beat envelope between A and B for subtle vermilion overprint.
    float rA = length(p - uCenterA) * uRingFreq - uTime * uPhaseDrift;
    float rB = length(p - uCenterB) * (uRingFreq * uPitchRatio) + uTime * uPhaseDrift * 0.65;
    float beatZone = 0.5 + 0.5 * cos((rA - rB) * 6.2831853);
    float redOverprint = gC * (0.28 + 0.62 * smoothstep(0.45, 0.92, beatZone));

    vec3 paper = vec3(0.961, 0.949, 0.918);
    vec3 carbon = vec3(0.075, 0.082, 0.102);
    vec3 vermilion = vec3(0.84, 0.22, 0.13);

    // Gentle gallery lighting gradient across the paper sheet.
    vec3 col = paper * (1.0 - 0.04 * dot(p, p));
    col = mix(col, vermilion, redOverprint * 0.72);
    col = mix(col, carbon, inkMask * 0.93);

    // Precision optical center markers on the two primary emitters.
    float markA = reticle(p, uCenterA, px);
    float markB = reticle(p, uCenterB, px);
    col = mix(col, vermilion, clamp(markA + markB, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uResolution: { value: resolution },
  uTime: { value: 0 },
  uCenterA: { value: centerA },
  uCenterB: { value: centerB },
  uCenterC: { value: centerC },
  uRingFreq: { value: RING_FREQ },
  uPitchRatio: { value: PITCH_RATIO },
  uLineDuty: { value: LINE_DUTY },
  uPhaseDrift: { value: PHASE_DRIFT },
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
  const t = 0.65 + elapsedSeconds * scale;
  pointer.lerp(targetPointer, 0.08);

  const s = t * ORBIT_SPEED;
  // Wide figure-8 and orbital trajectories so hyperbolic moire fans sweep clearly across frames.
  centerA.set(0.12 + 0.34 * Math.cos(s) + pointer.x * 0.15, 0.04 + 0.22 * Math.sin(s * 1.45) + pointer.y * 0.15);
  centerB.set(0.18 - 0.32 * Math.cos(s * 0.78 + 1.1), -0.02 + 0.26 * Math.sin(s * 1.12 + 0.4));
  centerC.set(0.08 + 0.42 * Math.sin(s * 0.62), 0.14 * Math.cos(s * 0.95));

  uniforms.uTime.value = t;

  if (sepLabel) {
    sepLabel.textContent = centerA.distanceTo(centerB).toFixed(3);
  }
  if (beatLabel) {
    const deg = (((Math.atan2(centerA.y - centerB.y, centerA.x - centerB.x) * 180) / Math.PI + 360) % 360).toFixed(1);
    beatLabel.textContent = `${deg.padStart(5, '0')}°`;
  }

  renderer.render(scene, camera);
}

renderFrame(0);

function frame(now) {
  renderFrame((now - startWall) * 0.001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
