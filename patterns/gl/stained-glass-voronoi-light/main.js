/**
 * Stained Glass Voronoi Light.
 *
 * A cathedral rose window rendered via a single full-viewport WebGL fragment shader:
 * - Concentric Gothic stone tracery framing radial + Voronoi stained-glass cells
 * - Crisp dark lead cames computed from Voronoi F2 - F1 edge distances with glass bevels
 * - Textured antique glass with seed-bubble streaks and jewel-tone quadrants
 * - Pointer-driven warm sunbeam sweeping behind the window, igniting ruby/amber and
 *   sapphire/emerald panes with transmitted bloom
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_RADIUS = 0.44; // normalized radius of the warm sunbeam behind the glass
const BEAM_SMOOTH = 0.16; // pointer easing factor per frame
const CELL_DENSITY = 11.5; // Voronoi stained-glass tessellation scale
const LEAD_WIDTH = 0.068; // thickness of dark lead cames between glass panes
const BLOOM_STRENGTH = 0.92; // transmitted sunbeam halo intensity
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const targetEl = document.querySelector('[data-target]');
const beamEl = document.querySelector('[data-beam]');
const luxEl = document.querySelector('[data-lux]');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uLightPos: { value: new THREE.Vector2(0.65, 0.5) },
  uBeamIntensity: { value: 0.0 },
  uTime: { value: 0.0 },
  uBeamRadius: { value: BEAM_RADIUS },
  uCellDensity: { value: CELL_DENSITY },
  uLeadWidth: { value: LEAD_WIDTH },
  uBloomStrength: { value: BLOOM_STRENGTH },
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
    precision highp float;

    uniform vec2 uResolution;
    uniform vec2 uLightPos;
    uniform float uBeamIntensity;
    uniform float uTime;
    uniform float uBeamRadius;
    uniform float uCellDensity;
    uniform float uLeadWidth;
    uniform float uBloomStrength;

    varying vec2 vUv;

    const float TAU = 6.28318530718;

    vec2 hash22(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.xx + p3.yz) * p3.zy);
    }

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    // 2-pass Voronoi returning: x = edge distance (F2 - F1), y = cell center dist, zw = cell ID
    vec4 voronoiGlass(vec2 x) {
      vec2 n = floor(x);
      vec2 f = fract(x);

      vec2 mg, mr;
      float md = 8.0;
      vec2 bestId = vec2(0.0);

      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = hash22(n + g);
          o = 0.16 + 0.68 * o;
          vec2 r = g + o - f;
          float d = dot(r, r);
          if (d < md) {
            md = d;
            mr = r;
            mg = g;
            bestId = n + g;
          }
        }
      }

      float edgeDist = 8.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = mg + vec2(float(i), float(j));
          vec2 o = hash22(n + g);
          o = 0.16 + 0.68 * o;
          vec2 r = g + o - f;
          if (dot(mr - r, mr - r) > 0.00001) {
            edgeDist = min(edgeDist, dot(0.5 * (mr + r), normalize(r - mr)));
          }
        }
      }

      return vec4(edgeDist, sqrt(md), bestId);
    }

    // Jewel-tone cathedral palette organized across quadrants of the rose window:
    // Center & upper-right -> ruby, carmine, amber-gold; lower-left -> sapphire, cobalt, emerald
    vec3 jewelPalette(vec2 cellPos, float cellRand) {
      float angle = atan(cellPos.y, cellPos.x); // -pi to pi
      float radius = length(cellPos);

      // Warm ruby/amber zone around center and upper/right petals;
      // Cool sapphire/emerald zone around lower-left & outer-left lancets
      float coolBias = smoothstep(-0.25, 0.35, -cellPos.x * 0.72 - cellPos.y * 0.52);

      vec3 ruby     = vec3(0.86, 0.10, 0.20);
      vec3 crimson  = vec3(0.72, 0.07, 0.28);
      vec3 amber    = vec3(0.98, 0.58, 0.09);
      vec3 honey    = vec3(0.99, 0.76, 0.20);

      vec3 sapphire = vec3(0.10, 0.34, 0.94);
      vec3 cobalt   = vec3(0.16, 0.50, 0.96);
      vec3 emerald  = vec3(0.06, 0.74, 0.44);
      vec3 teal     = vec3(0.08, 0.68, 0.74);
      vec3 amethyst = vec3(0.54, 0.18, 0.84);

      vec3 warmCol;
      if (cellRand < 0.36) warmCol = ruby;
      else if (cellRand < 0.62) warmCol = amber;
      else if (cellRand < 0.82) warmCol = honey;
      else warmCol = crimson;

      vec3 coolCol;
      if (cellRand < 0.38) coolCol = sapphire;
      else if (cellRand < 0.68) coolCol = emerald;
      else if (cellRand < 0.86) coolCol = cobalt;
      else coolCol = teal;

      // Central oculus glows rich gold & ruby
      float oculus = 1.0 - smoothstep(0.12, 0.28, radius);
      vec3 jewel = mix(warmCol, coolCol, coolBias * (1.0 - oculus * 0.85));

      // Occasional amethyst jewel accents in the outer petals
      if (cellRand > 0.89 && radius > 0.42) {
        jewel = mix(jewel, amethyst, 0.75);
      }

      // Slight radial hue modulation per petal
      float petalShift = 0.08 * sin(angle * 12.0);
      return clamp(jewel + vec3(petalShift, -petalShift * 0.4, petalShift * 0.5), 0.04, 1.0);
    }

    void main() {
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 roseCenter = aspect > 1.15 ? vec2(0.64, 0.50) : vec2(0.50, 0.54);

      vec2 p = (vUv - roseCenter) * vec2(aspect, 1.0);
      float roseRadius = aspect > 1.15 ? 0.445 : 0.42;
      vec2 rp = p / roseRadius; // normalized rose coords (-1..1 inside rose)
      float r = length(rp);
      float theta = atan(rp.y, rp.x);

      // Sunbeam position in rose space
      vec2 lightP = (uLightPos - roseCenter) * vec2(aspect, 1.0) / roseRadius;
      float beamDist = length(rp - lightP);

      // Gothic stone masonry outside the rose window
      vec2 stoneUv = vUv * vec2(aspect * 7.0, 7.0);
      float stoneN = vnoise(stoneUv * 3.5) * 0.6 + vnoise(stoneUv * 9.0) * 0.4;
      float mortarX = smoothstep(0.02, 0.05, abs(fract(stoneUv.x + 0.5 * floor(stoneUv.y)) - 0.5));
      float mortarY = smoothstep(0.02, 0.05, abs(fract(stoneUv.y) - 0.5));
      vec3 stoneCol = vec3(0.052, 0.058, 0.078) * (0.72 + stoneN * 0.45) * mix(0.65, 1.0, mortarX * mortarY);

      // Subtle warm spill on carved stone ring when sunbeam nears edge
      float stoneSpill = exp(-beamDist * 2.1) * uBeamIntensity * 0.18;
      stoneCol += vec3(0.55, 0.36, 0.16) * stoneSpill;

      // Circular stone outer molding around the rose
      float outerRing = smoothstep(1.02, 0.99, r);
      float stoneFrame = smoothstep(1.08, 1.03, r) * (1.0 - smoothstep(0.995, 0.965, r));
      float carvedHighlight = smoothstep(0.995, 0.975, r) * smoothstep(0.955, 0.975, r);

      // Voronoi stained-glass cells inside the rose
      vec4 vor = voronoiGlass(rp * uCellDensity);
      float edgeDist = vor.x;
      vec2 cellId = vor.zw;
      vec2 cellCenter = (cellId + 0.5) / uCellDensity;
      float cellRand = hash21(cellId + 17.3);

      // Gothic concentric tracery rings and 12 radial stone mullions
      float ring1 = abs(r - 0.24);
      float ring2 = abs(r - 0.56);
      float ring3 = abs(r - 0.84);
      float spokeAngle = abs(fract((theta / TAU) * 12.0 + 0.5) - 0.5) * (TAU / 12.0) * r;
      float subSpoke = abs(fract((theta / TAU) * 24.0 + 0.5) - 0.5) * (TAU / 24.0) * r;

      float tracery = 1.0;
      tracery = min(tracery, smoothstep(0.018, 0.030, ring1));
      tracery = min(tracery, smoothstep(0.020, 0.034, ring2));
      tracery = min(tracery, smoothstep(0.018, 0.030, ring3));
      tracery = min(tracery, smoothstep(0.014, 0.026, spokeAngle) + (1.0 - smoothstep(0.22, 0.26, r)));
      tracery = min(tracery, smoothstep(0.010, 0.020, subSpoke) + (1.0 - smoothstep(0.54, 0.58, r)));
      tracery = clamp(tracery, 0.0, 1.0);

      // Lead came mask from Voronoi edge distance
      float leadMask = smoothstep(uLeadWidth * 0.72, uLeadWidth * 1.35, edgeDist);
      float bevel = smoothstep(uLeadWidth * 1.1, uLeadWidth * 2.4, edgeDist) * (1.0 - smoothstep(uLeadWidth * 2.4, uLeadWidth * 4.5, edgeDist));

      // Antique hand-blown glass texture (wavy reamy striations + tiny seed bubbles)
      float ream = vnoise(rp * 22.0 + cellId * 3.1) * 0.65 + vnoise(rp * 52.0 - cellId) * 0.35;
      float seedBubble = smoothstep(0.84, 0.96, vnoise(rp * 85.0 + cellId * 7.0));
      float thicknessDark = 0.76 + 0.24 * smoothstep(0.0, 0.45, edgeDist);

      vec3 jewel = jewelPalette(cellCenter, cellRand);

      // Cool twilight ambient transmission (visible and rich before hover)
      float twilightGrad = 0.68 + 0.32 * (0.5 + 0.5 * (-rp.x * 0.4 + rp.y * 0.7));
      vec3 twilightTint = vec3(0.26, 0.36, 0.58);
      vec3 glassTwilight = jewel * twilightTint * (0.62 + ream * 0.42) * twilightGrad;
      glassTwilight += vec3(0.08, 0.13, 0.24) * (0.55 + ream * 0.35);

      // Warm sunbeam passing behind the window
      float beamCore = exp(-pow(beamDist / uBeamRadius, 2.0));
      float beamHalo = exp(-pow(beamDist / (uBeamRadius * 1.85), 2.0));
      float sunRays = 0.88 + 0.12 * sin(atan(rp.y - lightP.y, rp.x - lightP.x) * 14.0 + uTime * 0.5);

      // Ignited transmitted jewel light
      vec3 sunWarm = vec3(1.18, 0.94, 0.64);
      vec3 glassLit = jewel * sunWarm * (1.35 + ream * 0.55 + seedBubble * 0.35);
      // Hot golden center where sunbeam directly pierces the pane
      glassLit += mix(jewel, vec3(1.0, 0.92, 0.72), 0.52) * beamCore * 0.85;

      float transmit = clamp(beamCore * 1.15 + beamHalo * 0.45, 0.0, 1.25) * uBeamIntensity * sunRays;
      vec3 glassCol = mix(glassTwilight, glassLit, clamp(transmit, 0.0, 1.0));
      glassCol *= thicknessDark;

      // Specular glint along beveled glass edges facing the sunbeam
      glassCol += vec3(1.0, 0.86, 0.58) * bevel * (0.08 + transmit * 0.48);

      // Lead charcoal cames & carved stone tracery
      vec3 leadCol = vec3(0.032, 0.035, 0.045) + vec3(0.14, 0.10, 0.06) * beamHalo * uBeamIntensity * 0.35;
      vec3 roseCol = mix(leadCol, glassCol, leadMask * tracery);

      // Subtle atmospheric bloom over the rose where the sunbeam crosses
      vec3 bloomTint = mix(jewel, vec3(1.0, 0.82, 0.48), 0.48);
      roseCol += bloomTint * beamHalo * beamCore * uBeamIntensity * uBloomStrength * 0.36;

      // Composite rose inside cathedral stone wall
      vec3 col = mix(stoneCol, roseCol, outerRing);
      col = mix(col, vec3(0.085, 0.088, 0.105) * (0.85 + stoneN * 0.3), stoneFrame * 0.9);
      col += vec3(0.32, 0.28, 0.22) * carvedHighlight * (0.35 + uBeamIntensity * 0.55);

      // Gentle vignette
      float vig = 1.0 - smoothstep(0.65, 1.35, length(vUv - 0.5) * 1.45);
      col *= 0.82 + 0.18 * vig;

      // Filmic shoulder
      col = col / (col + vec3(0.85)) * 1.32;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

// --- Pointer sunbeam state --------------------------------------------------------------------
const targetPos = new THREE.Vector2(0.64, 0.5);
const currentPos = new THREE.Vector2(0.64, 0.5);
let targetIntensity = 0.0;
let currentIntensity = 0.0;

function updateHud(nx, ny, intensity) {
  if (intensity < 0.15) {
    beamEl.textContent = 'Cool Twilight Glass';
    luxEl.textContent = '18% Ambient';
    return;
  }
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const cx = aspect > 1.15 ? 0.64 : 0.5;
  const isCoolSide = nx < cx - 0.03 && ny < 0.48;
  beamEl.textContent = isCoolSide ? 'Sapphire & Emerald Arc' : 'Ruby & Amber Arc';
  const pct = Math.round(18 + intensity * 78);
  luxEl.textContent = `${pct}% Transmitted`;
}

function handlePointer(event) {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const nx = THREE.MathUtils.clamp(event.clientX / w, 0, 1);
  const ny = THREE.MathUtils.clamp(1 - event.clientY / h, 0, 1);
  targetPos.set(nx, ny);
  targetIntensity = 1.0;
  if (reduced) {
    currentPos.copy(targetPos);
    currentIntensity = targetIntensity;
    uniforms.uLightPos.value.copy(currentPos);
    uniforms.uBeamIntensity.value = currentIntensity;
    updateHud(currentPos.x, currentPos.y, currentIntensity);
    renderer.render(scene, camera);
  }
}

targetEl.addEventListener('pointerenter', handlePointer);
targetEl.addEventListener('pointermove', handlePointer);
targetEl.addEventListener('pointerleave', () => {
  targetIntensity = 0.0;
  if (reduced) {
    currentIntensity = 0.0;
    uniforms.uBeamIntensity.value = 0.0;
    updateHud(currentPos.x, currentPos.y, 0.0);
    renderer.render(scene, camera);
  }
});

// Synchronous initial frame (cool twilight glass)
renderer.render(scene, camera);

let startMs = null;
function animate(nowMs) {
  if (startMs === null) startMs = nowMs;
  uniforms.uTime.value = (nowMs - startMs) / 1000;

  currentPos.lerp(targetPos, BEAM_SMOOTH);
  currentIntensity += (targetIntensity - currentIntensity) * BEAM_SMOOTH;

  uniforms.uLightPos.value.copy(currentPos);
  uniforms.uBeamIntensity.value = currentIntensity;
  updateHud(currentPos.x, currentPos.y, currentIntensity);

  renderer.render(scene, camera);
  if (!reduced) {
    requestAnimationFrame(animate);
  }
}

if (!reduced) {
  requestAnimationFrame(animate);
}

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  uniforms.uResolution.value.set(w, h);
  renderer.setSize(w, h);
  renderer.render(scene, camera);
});
