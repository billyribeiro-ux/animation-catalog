/**
 * Multi-scale Truchet quarter-circle arc weave in a full-screen WebGL fragment shader.
 *
 * Seamless scale matching uses a dual-rail coarse tile (concentric quarter-circles of radius
 * 0.25 and 0.75 meeting every edge at 0.25 and 0.75) paired with 2x2 subdivided fine tiles
 * whose single quarter-circle arcs (radius 0.25 in coarse units) meet those exact edge points.
 * Where the two outer 0.75 arcs intersect inside a coarse tile, alternating over/under depth
 * shading creates a continuous woven circuit with traveling luminous signal pulses.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SCALE = 3.8; // number of coarse Truchet cells across the viewport height
const SUBDIV_PROB = 0.44; // fraction of coarse cells subdivided into 2x2 half-scale tiles
const TRACE_WIDTH = 0.056; // half-width of each glowing circuit rail in coarse cell units
const PAN_SPEED_X = 0.46; // horizontal drift speed in coarse cells per second
const PAN_SPEED_Y = 0.24; // vertical drift speed in coarse cells per second
const PULSE_SPEED = 3.4; // speed of glowing signal surges racing along the arcs
const DPR_CAP = 1.0; // pixel ratio cap for smooth software WebGL rendering
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const posLabel = document.querySelector('[data-pos]');
const pulseLabel = document.querySelector('[data-pulse]');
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
  uniform vec2 uPan;
  uniform float uGridScale;
  uniform float uSubdivProb;
  uniform float uTraceWidth;
  uniform float uPulseSpeed;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  // Render a single glowing braided trace band with metallic core, halo and drop occlusion.
  void drawRibbon(
    float dist,
    float arcCoord,
    float energyWave,
    float px,
    float warmMix,
    inout vec3 col
  ) {
    float w = uTraceWidth;
    // Soft ambient occlusion shadow cast onto whatever lies underneath this ribbon.
    float shadow = 1.0 - 0.82 * smoothstep(w * 2.15, w * 0.72, dist);
    col *= shadow;

    // Outer insulating dark border + emissive edge halo.
    float outerHalo = exp(-max(dist - w, 0.0) * 24.0) * (0.28 + 0.42 * energyWave);
    vec3 tealGlow = vec3(0.14, 0.86, 0.78);
    vec3 amberGlow = vec3(1.0, 0.68, 0.28);
    vec3 accent = mix(tealGlow, amberGlow, warmMix);
    col += accent * outerHalo;

    // Crisp trace body.
    float body = smoothstep(w + px * 1.4, w - px * 1.4, dist);
    if (body > 0.001) {
      float profile = clamp(1.0 - dist / w, 0.0, 1.0);
      float ridge = pow(profile, 0.65);
      float coreFilament = smoothstep(w * 0.42, w * 0.06, dist);

      // Anodized dark-teal copper trace illuminated by traveling energy surges.
      vec3 baseCopper = mix(vec3(0.05, 0.16, 0.18), vec3(0.12, 0.44, 0.44), ridge);
      vec3 litTrace = mix(baseCopper, accent * 1.15, 0.25 + 0.72 * energyWave * ridge);

      // Hot luminous plasma centerline carrying data pulses.
      float pulseDash = pow(0.5 + 0.5 * sin(arcCoord * 5.0 - uTime * uPulseSpeed), 4.0);
      vec3 hotCore = mix(vec3(0.75, 1.0, 0.96), vec3(1.0, 0.92, 0.74), warmMix);
      litTrace += hotCore * coreFilament * (0.38 + 0.95 * energyWave * (0.45 + 0.55 * pulseDash));

      // Subtle bevel rim highlight along the edges of the ribbon.
      float rim = smoothstep(w * 0.22, 0.0, abs(dist - w * 0.78));
      litTrace += accent * rim * 0.22;

      col = mix(col, litTrace, body);
    }
  }

  // Subtle background micro-layer of half-scale ghost circuits for parallax depth.
  float microLayer(vec2 p) {
    vec2 g = p * 2.0;
    vec2 id = floor(g);
    vec2 f = fract(g);
    if (hash21(id + 41.7) > 0.5) f.x = 1.0 - f.x;
    float d = min(abs(length(f) - 0.5), abs(length(f - 1.0) - 0.5));
    return smoothstep(0.06, 0.015, d);
  }

  void main() {
    float minDim = min(uResolution.x, uResolution.y);
    float px = uGridScale / minDim;

    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / minDim;
    vec2 p = uv * uGridScale + uPan;

    // Deep anodized silicon substrate with delicate PCB drafting grid and recessed micro-circuit.
    vec3 col = vec3(0.026, 0.041, 0.054);
    vec2 gridDist = abs(fract(p * 4.0) - 0.5);
    float fineGrid = smoothstep(0.495, 0.46, max(gridDist.x, gridDist.y));
    col += vec3(0.014, 0.032, 0.038) * (1.0 - fineGrid);

    float ghost = microLayer(p * 0.75 - uPan * 0.25);
    col += vec3(0.025, 0.085, 0.095) * ghost * 0.45;

    // Global traveling wave that harmonizes pulses across tile seams.
    float surgeA = 0.5 + 0.5 * sin(dot(p, vec2(1.45, 0.85)) - uTime * (uPulseSpeed * 0.75));
    float surgeB = 0.5 + 0.5 * sin(dot(p, vec2(-1.15, 1.35)) + uTime * (uPulseSpeed * 0.58));

    vec2 cid = floor(p);
    vec2 cf = fract(p);

    // Determine whether this coarse cell subdivides into 2x2 half-scale tiles.
    float cellRand = hash21(cid);
    float waveBias = 0.14 * sin(dot(cid, vec2(0.55, -0.4)) + uTime * 0.35);
    bool subdivided = (cellRand + waveBias) < uSubdivProb;

    if (subdivided) {
      // 2x2 fine tiles: each has a single quarter-circle rail meeting coarse edges at 0.25 & 0.75.
      vec2 fp = cf * 2.0;
      vec2 fid = cid * 2.0 + floor(fp);
      vec2 f = fract(fp);
      float fHash = hash21(fid + 13.7);
      if (fHash > 0.5) f.x = 1.0 - f.x;

      float d0 = abs(length(f) - 0.5) * 0.5;
      float d1 = abs(length(f - 1.0) - 0.5) * 0.5;

      float parity = mod(fid.x + fid.y, 2.0) < 0.5 ? 1.0 : -1.0;
      float a0 = atan(f.y, f.x) * parity;
      float a1 = atan(1.0 - f.y, 1.0 - f.x) * parity;

      // Subtle copper via pad at the center of each subdivided fine tile.
      float viaD = length(f - 0.5) * 0.5;
      float viaRing = smoothstep(0.042, 0.032, viaD) - smoothstep(0.022, 0.014, viaD);
      col += vec3(0.75, 0.54, 0.22) * viaRing * 0.45;

      float warm = step(0.74, hash21(fid + 71.1));
      if (d0 < d1) {
        drawRibbon(d0, a0 * 2.0 + fHash * 6.283, mix(surgeA, surgeB, 0.35), px, warm, col);
      } else {
        drawRibbon(d1, a1 * 2.0 + fHash * 6.283, mix(surgeB, surgeA, 0.35), px, warm, col);
      }
    } else {
      // Coarse tile: dual concentric rails (r = 0.25, r = 0.75) around (0,0) and (1,1).
      // The two outer r = 0.75 arcs intersect twice inside the tile, weaving over and under!
      vec2 f = cf;
      float cHash = hash21(cid + 29.4);
      if (cHash > 0.5) f.x = 1.0 - f.x;

      float dA_in = abs(length(f) - 0.25);
      float dA_out = abs(length(f) - 0.75);
      float dB_in = abs(length(f - 1.0) - 0.25);
      float dB_out = abs(length(f - 1.0) - 0.75);

      float parity = mod(cid.x + cid.y, 2.0) < 0.5 ? 1.0 : -1.0;
      float angA = atan(f.y, f.x) * parity;
      float angB = atan(1.0 - f.y, 1.0 - f.x) * parity;

      // Inner non-crossing corner arcs drawn first.
      drawRibbon(dA_in, angA * 2.0 + cHash * 6.283, surgeA, px, 0.0, col);
      drawRibbon(dB_in, angB * 2.0 + cHash * 6.283, surgeB, px, 0.0, col);

      // Alternating over/under weave across the diagonal f.x = f.y so the two outer arcs braid cleanly!
      float warmA = step(0.62, cHash);
      float warmB = 1.0 - warmA * 0.7;
      if (f.x > f.y) {
        drawRibbon(dB_out, angB * 3.0 + 1.5, surgeB, px, warmB * 0.85, col);
        drawRibbon(dA_out, angA * 3.0, surgeA, px, warmA * 0.85, col);
      } else {
        drawRibbon(dA_out, angA * 3.0, surgeA, px, warmA * 0.85, col);
        drawRibbon(dB_out, angB * 3.0 + 1.5, surgeB, px, warmB * 0.85, col);
      }
    }

    // Subtle specular sheen across the board and gentle edge tone compression.
    float vig = 1.0 - 0.24 * dot(uv, uv);
    col *= clamp(vig, 0.65, 1.0);
    col = col / (1.0 + col * 0.24);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uResolution: { value: resolution },
  uTime: { value: 0 },
  uPan: { value: new THREE.Vector2(1.2, 0.8) },
  uGridScale: { value: GRID_SCALE },
  uSubdivProb: { value: SUBDIV_PROB },
  uTraceWidth: { value: TRACE_WIDTH },
  uPulseSpeed: { value: PULSE_SPEED },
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
  const scale = reduced ? 0.16 : 1.0;
  const t = elapsedSeconds * scale;
  pointer.lerp(targetPointer, 0.08);

  const px = 1.2 + t * PAN_SPEED_X + pointer.x * 0.35;
  const py = 0.8 + t * PAN_SPEED_Y + pointer.y * 0.35;
  uniforms.uTime.value = t;
  uniforms.uPan.value.set(px, py);

  if (posLabel) {
    posLabel.textContent = `${px.toFixed(1).padStart(4, '0')}, ${py.toFixed(1).padStart(4, '0')}`;
  }
  if (pulseLabel) {
    const hz = (PULSE_SPEED / (Math.PI * 2) + 0.12 * Math.sin(t * 2.2)).toFixed(2);
    pulseLabel.textContent = `${hz} Hz`;
  }

  renderer.render(scene, camera);
}

renderFrame(0);

function frame(now) {
  renderFrame((now - startWall) * 0.001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
