/**
 * Caustic Pool Refraction Floor.
 *
 * Overhead sunlit swimming-pool tiles seen through a WebGL dual-layer caustic shader.
 * Animated water-surface normals refract the submerged mosaic and lane markings while
 * focusing chromatic cyan-gold caustic webs across the floor with depth attenuation.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_SPEED = 0.85; // wave drift rate in radians per second
const REFRACT_STRENGTH = 0.085; // how strongly surface normals bend the submerged tile UVs
const CAUSTIC_INTENSITY = 1.32; // brightness of the dual-layer focused caustic webs
const TILE_SCALE = 11.0; // ceramic tiles per vertical pool span
const DEPTH_ABSORPTION = 0.42; // cerulean depth attenuation across the pool gradient
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const gainEl = document.querySelector('[data-gain]');
const shiftEl = document.querySelector('[data-shift]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uTime: { value: 0 },
  uRefract: { value: REFRACT_STRENGTH },
  uCausticGain: { value: CAUSTIC_INTENSITY },
  uTileScale: { value: TILE_SCALE },
  uDepthAbs: { value: DEPTH_ABSORPTION },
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

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uRefract;
  uniform float uCausticGain;
  uniform float uTileScale;
  uniform float uDepthAbs;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  // Smooth animated water heightfield built from directional wave harmonics.
  float waterHeight(vec2 p, float t) {
    float h = 0.0;
    h += sin(dot(p, vec2(2.6, 1.9)) + t * 1.45) * 0.28;
    h += sin(dot(p, vec2(-2.1, 3.1)) - t * 1.25 + 1.1) * 0.24;
    h += sin(dot(p, vec2(3.8, -2.5)) + t * 1.75 + 2.4) * 0.17;
    h += sin(dot(p, vec2(-4.4, -3.2)) + t * 2.15) * 0.12;
    h += cos(dot(p, vec2(1.4, -4.7)) - t * 1.6) * 0.11;
    return h;
  }

  // Water surface normal via central differences.
  vec3 waterNormal(vec2 p, float t) {
    float e = 0.045;
    float hx = waterHeight(p + vec2(e, 0.0), t) - waterHeight(p - vec2(e, 0.0), t);
    float hy = waterHeight(p + vec2(0.0, e), t) - waterHeight(p - vec2(0.0, e), t);
    return normalize(vec3(-hx * 1.35, -hy * 1.35, 1.0));
  }

  // Iterative domain-warped caustic web layer.
  float causticLayer(vec2 uv, float t) {
    vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
    vec2 i = p;
    float c = 1.0;
    float inten = 0.0052;
    for (int n = 0; n < 4; n++) {
      float timeShift = t * (1.0 - (2.8 / float(n + 1)));
      i = p + vec2(
        cos(timeShift - i.x) + sin(timeShift + i.y),
        sin(timeShift - i.y) + cos(timeShift + i.x)
      );
      c += 1.0 / max(0.08, length(vec2(
        p.x / (sin(i.x + timeShift) / inten),
        p.y / (cos(i.y + timeShift) / inten)
      )));
    }
    c /= 4.0;
    c = 1.16 - pow(c, 1.38);
    return pow(clamp(c, 0.0, 1.0), 6.2);
  }

  // Submerged architectural pool floor: ceramic tiles, ivory grout, and dark navy lane lines.
  vec3 poolFloor(vec2 p) {
    vec2 g = p * uTileScale;
    vec2 tileId = floor(g);
    vec2 f = fract(g);

    // Crisp ivory grout lines.
    float groutWidth = 0.055;
    float gx = smoothstep(0.0, groutWidth, f.x) * smoothstep(0.0, groutWidth, 1.0 - f.x);
    float gy = smoothstep(0.0, groutWidth, f.y) * smoothstep(0.0, groutWidth, 1.0 - f.y);
    float tileMask = gx * gy;

    // Subtle per-tile ceramic glaze variation.
    float rnd = hash21(tileId);
    vec3 tileCol = mix(vec3(0.11, 0.56, 0.76), vec3(0.18, 0.67, 0.85), rnd);
    // Slight bevel shading inside each ceramic square.
    float bevel = 0.92 + 0.10 * (1.0 - f.y) + 0.06 * (1.0 - f.x);
    tileCol *= bevel;

    // Submerged lane lines (two lanes running diagonally-horizontally with a classic T-end bar).
    float lane1 = smoothstep(0.048, 0.036, abs(p.y - 0.16));
    float lane2 = smoothstep(0.048, 0.036, abs(p.y + 0.36));
    float tStem1 = smoothstep(0.048, 0.036, abs(p.x - 0.42)) * smoothstep(0.18, 0.16, abs(p.y - 0.16));
    float tStem2 = smoothstep(0.048, 0.036, abs(p.x - 0.42)) * smoothstep(0.18, 0.16, abs(p.y + 0.36));
    float laneCut = step(p.x, 0.44);
    float laneMask = max(max(lane1, lane2) * laneCut, max(tStem1, tStem2));

    vec3 navyTile = mix(vec3(0.04, 0.17, 0.31), vec3(0.07, 0.24, 0.40), rnd);
    vec3 ceramic = mix(tileCol, navyTile, laneMask * 0.94);

    vec3 ivoryGrout = vec3(0.89, 0.87, 0.80);
    return mix(ivoryGrout, ceramic, tileMask);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
    vec2 uv = (vUv - 0.5) * aspect;

    // Gentle architectural overhead perspective tilt.
    float persp = 1.0 + uv.y * 0.14;
    vec2 world = uv * persp;
    // Slight rotation so the lane lines sweep with architectural dynamism.
    float ang = -0.14;
    mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    vec2 poolP = rot * world;

    float t = uTime;

    // Water surface normal and refracted floor coordinates.
    vec3 n = waterNormal(poolP * 2.2 + vec2(t * 0.28, -t * 0.18), t);
    float depth = clamp(0.65 + (vUv.x * 0.45) - (vUv.y * 0.2), 0.35, 1.25);
    vec2 refractedP = poolP + n.xy * uRefract * depth;

    vec3 floorCol = poolFloor(refractedP);

    // Dual-layer caustics with chromatic dispersion (warm sun-gold + bright cyan edges).
    vec2 cUvA = poolP * 0.62 + n.xy * 0.09 + vec2(t * 0.065, -t * 0.042);
    vec2 cUvB = poolP * 0.88 - n.xy * 0.07 + vec2(-t * 0.048, t * 0.056);

    vec2 disp = vec2(0.011, 0.007);
    float cR = causticLayer(cUvA + disp, t * 0.72) * 0.72 + causticLayer(cUvB + disp * 0.8, t * 0.92 + 1.8) * 0.58;
    float cG = causticLayer(cUvA, t * 0.72) * 0.72 + causticLayer(cUvB, t * 0.92 + 1.8) * 0.58;
    float cB = causticLayer(cUvA - disp, t * 0.72) * 0.72 + causticLayer(cUvB - disp * 0.8, t * 0.92 + 1.8) * 0.58;

    // Modulate convergence intensity across the cycle so early, mid, and late frames read distinctly.
    float cyclePulse = 0.86 + 0.36 * sin(t * 1.15 - 0.5);
    vec3 causticRGB = vec3(cR, cG, cB) * uCausticGain * cyclePulse;

    // Blend sun-gold peaks with bright cyan-aqua filaments.
    float cPeak = smoothstep(0.18, 0.78, cG);
    vec3 sunGold = vec3(1.0, 0.86, 0.42);
    vec3 cyanWeb = vec3(0.38, 0.94, 0.98);
    vec3 causticLight = causticRGB * mix(cyanWeb, sunGold, cPeak * 0.92);

    // Beer-Lambert cerulean depth attenuation.
    vec3 absorption = exp(-vec3(0.55, 0.18, 0.07) * depth * uDepthAbs * 1.65);
    vec3 waterTint = vec3(0.07, 0.42, 0.58);
    vec3 col = floorCol * absorption + causticLight * (0.72 + 0.38 * (1.0 - depth * 0.35));
    col = mix(col, waterTint, 0.16 * depth);

    // Crisp sun specular shimmer on the water surface itself.
    vec3 sunDir = normalize(vec3(0.38, 0.42, 0.82));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 halfVec = normalize(sunDir + viewDir);
    float spec = pow(max(dot(n, halfVec), 0.0), 72.0);
    col += vec3(1.0, 0.96, 0.84) * spec * 0.78;

    // Subtle sunlight gradient from upper-right across the water.
    float sunWash = smoothstep(1.35, 0.1, length(vUv - vec2(0.78, 0.82)));
    col += vec3(0.10, 0.16, 0.15) * sunWash * 0.45;

    // Gentle edge vignette to frame the monograph composition.
    float vig = smoothstep(1.18, 0.36, length(vUv - 0.5));
    col *= (0.84 + 0.16 * vig);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  })
);
scene.add(quad);

const startMs = performance.now();

function renderFrame(nowMs) {
  const elapsedSec = reduced ? 1.25 : (nowMs - startMs) / 1000;
  const t = elapsedSec * WAVE_SPEED + 0.2;
  uniforms.uTime.value = t;

  const deg = Math.round(((t * 68) % 360 + 360) % 360);
  const pulse = 0.86 + 0.36 * Math.sin(t * 1.15 - 0.5);
  phaseEl.textContent = `PHASE ${String(deg).padStart(3, '0')}° · SOLAR 54°`;
  gainEl.textContent = `${(CAUSTIC_INTENSITY * pulse).toFixed(2)}×`;
  shiftEl.textContent = `${((t * 0.34) % 4.0).toFixed(2)} m`;

  renderer.render(scene, camera);
}

// Render initial frame synchronously so the first capture is populated immediately.
renderFrame(startMs);

if (!reduced) {
  function loop(nowMs) {
    renderFrame(nowMs);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  renderFrame(performance.now());
});
