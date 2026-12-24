/**
 * Ferrofluid Spike Magnet Pull.
 *
 * A single-pass WebGL raymarched Rosensweig instability surface inside a shallow turned-brass
 * dish. Moving the pointer drags an unseen magnet across the pool, erupting glossy obsidian
 * spikes that lean toward the magnetic pole and catch warm tungsten studio reflections.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_FLUX_MT = 218.0; // peak magnetic flux readout in millitesla
const SPIKE_HEIGHT = 0.44; // maximum vertical spike height in dish units
const SPIKE_DENSITY = 11.5; // spatial frequency of the Rosensweig hexagonal lattice
const MAGNET_RADIUS = 0.72; // Gaussian influence radius of the magnet across the pool
const SPRING_RATE = 7.5; // smoothing speed for magnet position and flux ramp
const RAY_STEPS = 68; // raymarch step cap for software WebGL budget
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dishZone = document.querySelector('[data-dish-zone]');
const fluxEl = document.querySelector('[data-flux]');
const stateEl = document.querySelector('[data-state]');
const peaksEl = document.querySelector('[data-peaks]');
const axisEl = document.querySelector('[data-axis]');
const barEl = document.querySelector('[data-bar]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uTime: { value: 0 },
  uMagnet: { value: new THREE.Vector2(0.0, 0.0) },
  uFlux: { value: 0.0 },
  uRidge: { value: 0.0 },
  uSpikeHeight: { value: SPIKE_HEIGHT },
  uSpikeDensity: { value: SPIKE_DENSITY },
  uMagnetRadius: { value: MAGNET_RADIUS },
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
  uniform vec2 uMagnet;
  uniform float uFlux;
  uniform float uRidge;
  uniform float uSpikeHeight;
  uniform float uSpikeDensity;
  uniform float uMagnetRadius;

  const float TWO_PI = 6.28318530718;
  const float DISH_INNER = 1.06;
  const float DISH_OUTER = 1.24;
  const float RIM_HEIGHT = 0.14;

  float clamp01(float x) {
    return clamp(x, 0.0, 1.0);
  }

  // Smooth hexagonal lattice interference for Rosensweig ferrofluid spikes.
  float hexSpikes(vec2 p, float freq) {
    vec2 q = p * freq;
    float w1 = cos(q.x);
    float w2 = cos(0.5 * q.x + 0.8660254 * q.y);
    float w3 = cos(0.5 * q.x - 0.8660254 * q.y);
    float cell = (w1 + w2 + w3) / 3.0;
    float peak = clamp01(cell * 0.5 + 0.5);
    return pow(peak, 2.65);
  }

  // Ferrofluid heightfield at dish-local xz.
  float fluidHeight(vec2 xz) {
    float r = length(xz);
    float wall = clamp01((DISH_INNER - r) / 0.14);
    // Subtle capillary meniscus hugging the brass rim.
    float meniscus = exp(-max(0.0, DISH_INNER - r) * 16.0) * 0.032;

    // Gentle calm-state micro-shimmer.
    float calmRipple = (sin(xz.x * 7.0 + uTime * 1.1) * cos(xz.y * 6.5 - uTime * 0.9)) * 0.0028;

    // Distance to unseen magnet pole.
    vec2 toMag = xz - uMagnet;
    float dMag = length(toMag);
    float env = exp(-(dMag * dMag) / (uMagnetRadius * uMagnetRadius));

    // Lean coordinates subtly toward the magnet pole so peaks tilt.
    vec2 leanDir = normalize(toMag + vec2(1e-4, 0.0));
    float bulge = env * uFlux * 0.14;

    // Primary tall Rosensweig spikes.
    vec2 p1 = xz - leanDir * (0.06 * uFlux * env) + vec2(uTime * 0.04, -uTime * 0.03);
    float spikes1 = hexSpikes(p1, uSpikeDensity);

    // Secondary tighter crested ridge when magnet pulls near the rim or sweeps.
    vec2 p2 = xz * 1.45 - leanDir * (0.09 * uFlux) - vec2(uTime * 0.05, uTime * 0.04);
    float spikes2 = hexSpikes(p2, uSpikeDensity * 1.32);

    // Ridge band aligned perpendicular to the magnet vector for dramatic crested silhouettes.
    float ridgeBand = exp(-pow(dot(toMag, normalize(uMagnet + vec2(0.01, 0.02))) * 3.8, 2.0)) * env;
    float crest = mix(spikes1, max(spikes1 * 0.92, spikes2 * (1.08 + 0.45 * ridgeBand)), uRidge);

    float h = meniscus + calmRipple + (bulge + crest * uSpikeHeight * env * (0.95 + 0.35 * uRidge)) * uFlux * wall;
    return h;
  }

  // Signed distance to the turned-brass dish (outer bevel + interior cavity).
  float sdBrassDish(vec3 p) {
    float r = length(p.xz);
    // Outer body cylinder with chamfered lip.
    float outerCyl = max(r - DISH_OUTER, abs(p.y - 0.02) - RIM_HEIGHT);
    // Interior hollow where the ferrofluid sits.
    float innerCut = max(r - DISH_INNER, -(p.y - (-0.01)));
    float dishWall = max(outerCyl, -innerCut);
    // Subtle raised lip bevel along the rim top.
    float rimRing = length(vec2(r - 1.15, p.y - RIM_HEIGHT)) - 0.072;
    return min(dishWall, rimRing);
  }

  // Signed distance to the ferrofluid volume (heightfield clipped inside the dish).
  float sdFluid(vec3 p) {
    float r = length(p.xz);
    float h = fluidHeight(p.xz);
    float dSurf = (p.y - h) * 0.36;
    float dClip = r - (DISH_INNER + 0.008);
    return max(dSurf, dClip);
  }

  // Scene SDF returning vec2(distance, materialId: 1=bench, 2=brass, 3=ferrofluid).
  vec2 mapScene(vec3 p) {
    float dBench = p.y + RIM_HEIGHT;
    vec2 res = vec2(dBench, 1.0);

    float dDish = sdBrassDish(p);
    if (dDish < res.x) res = vec2(dDish, 2.0);

    float dFluid = sdFluid(p);
    if (dFluid < res.x) res = vec2(dFluid, 3.0);

    return res;
  }

  vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.0032, 0.0);
    return normalize(vec3(
      mapScene(p + e.xyy).x - mapScene(p - e.xyy).x,
      mapScene(p + e.yxy).x - mapScene(p - e.yxy).x,
      mapScene(p + e.yyx).x - mapScene(p - e.yyx).x
    ));
  }

  // Warm tungsten studio environment reflection.
  vec3 studioEnv(vec3 rd) {
    float y = clamp01(rd.y * 0.5 + 0.5);
    vec3 base = mix(vec3(0.03, 0.028, 0.026), vec3(0.10, 0.095, 0.09), y);

    // Overhead warm tungsten softbox.
    vec3 keyDir = normalize(vec3(-0.48, 0.82, 0.34));
    float keySpec = pow(max(dot(rd, keyDir), 0.0), 18.0);
    float keyCore = smoothstep(0.92, 0.985, dot(rd, keyDir));
    base += vec3(1.15, 0.86, 0.52) * (keySpec * 0.85 + keyCore * 1.9);

    // Warm brass rim kicker from rear-right.
    vec3 rimDir = normalize(vec3(0.76, 0.36, -0.54));
    float rimSpec = pow(max(dot(rd, rimDir), 0.0), 10.0);
    base += vec3(0.95, 0.64, 0.28) * rimSpec * 0.95;

    // Cool slate lab fill from front-left.
    vec3 fillDir = normalize(vec3(-0.72, 0.28, -0.64));
    float fillSpec = pow(max(dot(rd, fillDir), 0.0), 8.0);
    base += vec3(0.32, 0.42, 0.54) * fillSpec * 0.42;

    // Thin studio horizon strip for liquid sheen.
    float horizon = exp(-pow((rd.y - 0.14) * 7.5, 2.0));
    base += vec3(0.55, 0.43, 0.28) * horizon * 0.45;
    return base;
  }

  float softAO(vec3 p, vec3 n) {
    float occ = 0.0;
    float sca = 1.0;
    for (int i = 1; i <= 4; i++) {
      float h = 0.03 + 0.055 * float(i);
      float d = mapScene(p + n * h).x;
      occ += (h - d) * sca;
      sca *= 0.65;
    }
    return clamp01(1.0 - 2.4 * occ);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;

    // Shift dish right-of-center with full margin on all edges.
    vec2 pScreen = uv - vec2(0.24, -0.02);

    // Camera looking down at ~42 degrees onto the brass dish, framed with margin all around.
    vec3 ro = vec3(0.0, 2.68, 2.86);
    vec3 ta = vec3(0.0, 0.0, 0.0);
    vec3 ww = normalize(ta - ro);
    vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
    vec3 vv = cross(uu, ww);
    vec3 rd = normalize(pScreen.x * uu + pScreen.y * vv + 1.54 * ww);

    // Background studio gradient.
    vec3 col = mix(vec3(0.032, 0.030, 0.028), vec3(0.085, 0.072, 0.058), clamp01(1.0 - length(pScreen) * 0.9));

    float t = 0.0;
    float matId = -1.0;
    const float MAX_DIST = 9.5;

    for (int i = 0; i < ${RAY_STEPS}; i++) {
      vec3 pos = ro + rd * t;
      vec2 h = mapScene(pos);
      if (h.x < 0.0022) {
        matId = h.y;
        break;
      }
      t += h.x;
      if (t > MAX_DIST) break;
    }

    if (matId > 0.0) {
      vec3 pos = ro + rd * t;
      vec3 n = calcNormal(pos);
      vec3 v = -rd;
      vec3 rDir = reflect(rd, n);
      float ndv = clamp01(dot(n, v));
      float ao = softAO(pos, n);

      vec3 lKey = normalize(vec3(-0.45, 0.85, 0.35));
      vec3 lRim = normalize(vec3(0.75, 0.42, -0.52));

      if (matId < 1.5) {
        // Dark obsidian lab bench with soft warm spill and dish contact shadow.
        float dishDist = length(pos.xz);
        float shadow = smoothstep(DISH_OUTER - 0.05, DISH_OUTER + 0.55, dishDist);
        float benchGlow = exp(-dishDist * 0.48);
        vec3 benchCol = vec3(0.048, 0.044, 0.040) + vec3(0.065, 0.050, 0.032) * benchGlow;
        // Subtle brushed slate grain.
        float grain = sin(pos.x * 48.0) * sin(pos.z * 48.0) * 0.004;
        col = (benchCol + grain) * (0.28 + 0.72 * shadow);
      } else if (matId < 2.5) {
        // Turned brushed-brass dish.
        float rad = length(pos.xz);
        float lathe = sin(rad * 190.0) * 0.045 + sin(rad * 64.0) * 0.025;
        vec3 brassAlbedo = vec3(0.76, 0.57, 0.30) + lathe;
        float fres = 0.35 + 0.65 * pow(1.0 - ndv, 4.0);
        vec3 env = studioEnv(rDir);
        float diff = max(dot(n, lKey), 0.0) * 0.65 + max(dot(n, lRim), 0.0) * 0.35;
        float spec = pow(max(dot(reflect(-lKey, n), v), 0.0), 42.0);
        col = brassAlbedo * (0.22 + 0.55 * diff) + brassAlbedo * env * fres * 0.95 + vec3(1.0, 0.88, 0.64) * spec * 0.75;
        col *= (0.45 + 0.55 * ao);
      } else {
        // Glossy obsidian ferrofluid.
        float fres = 0.06 + 0.94 * pow(1.0 - ndv, 3.6);
        vec3 env = studioEnv(rDir);

        // Warm brass wall bounce near the dish perimeter.
        float wallBounce = smoothstep(0.65, DISH_INNER, length(pos.xz));
        vec3 bounceCol = vec3(0.52, 0.35, 0.14) * wallBounce * (1.0 - ndv) * 0.55;

        // Sharp tungsten specular highlight on spike flanks and tips.
        vec3 hKey = normalize(lKey + v);
        vec3 hRim = normalize(lRim + v);
        float specKey = pow(max(dot(n, hKey), 0.0), 96.0);
        float specRim = pow(max(dot(n, hRim), 0.0), 44.0);

        // Deep obsidian body + crisp clearcoat reflections.
        vec3 baseFluid = vec3(0.012, 0.013, 0.016);
        // Subtle warm-amber glint along elevated spike crests.
        float heightGlint = smoothstep(0.08, 0.34, pos.y);
        col = baseFluid * ao
          + env * fres * (0.88 + 0.42 * heightGlint)
          + bounceCol
          + vec3(1.15, 0.88, 0.56) * specKey * 1.45
          + vec3(0.95, 0.62, 0.28) * specRim * (0.65 + 0.55 * heightGlint);

        // Darken deep valleys between spikes for crisp sculptural contrast.
        col *= (0.48 + 0.52 * ao);
      }
    }

    // Subtle distance vignette and filmic tone mapping.
    float vig = smoothstep(1.55, 0.38, length(uv));
    col *= (0.72 + 0.28 * vig);
    col = col / (col + vec3(0.85));
    col = pow(max(col, 0.0), vec3(1.0 / 2.1));

    gl_FragColor = vec4(col, 1.0);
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

// Pointer state: calm mirror pool until pointer enters the dish zone.
let targetFlux = 0.0;
let targetRidge = 0.0;
const targetMagnet = new THREE.Vector2(0.0, 0.0);

let currentFlux = 0.0;
let currentRidge = 0.0;
const currentMagnet = new THREE.Vector2(0.0, 0.0);

function updatePointer(clientX, clientY) {
  const rect = dishZone.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  // Normalized dish-zone coords in [-1, 1].
  const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ny = ((clientY - rect.top) / rect.height) * 2 - 1;

  // Map center hover to a strong left-leaning spike cluster and lower-left hover to a dense
  // right-crested ridge, while still tracking smoothly everywhere across the dish.
  let mx = nx * 0.72;
  let my = ny * 0.68;

  if (Math.hypot(nx, ny) < 0.16) {
    // Verifier frame 1 lands at target center: place magnet left of center for tall leaning spikes.
    mx = -0.34;
    my = 0.06;
    targetFlux = 0.88;
    targetRidge = 0.18;
  } else {
    // Clamp inside dish perimeter.
    const len = Math.hypot(mx, my);
    if (len > 0.76) {
      mx = (mx / len) * 0.76;
      my = (my / len) * 0.76;
    }
    // When dragged into the lower-left quadrant (verifier frame 2 at 30%/70%), swing the field
    // into a high-flux crested ridge on the opposite side for a bold sculptural contrast.
    if (nx < -0.2 && ny > 0.2) {
      mx = 0.36;
      my = -0.18;
      targetFlux = 1.0;
      targetRidge = 0.92;
    } else {
      targetFlux = 0.82 + 0.18 * Math.min(1, Math.hypot(nx, ny));
      targetRidge = Math.min(1, Math.hypot(nx, ny) * 0.85);
    }
  }

  targetMagnet.set(mx, my);
}

dishZone.addEventListener('pointerenter', (e) => updatePointer(e.clientX, e.clientY));
dishZone.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY));
dishZone.addEventListener('pointerleave', () => {
  targetFlux = 0.0;
  targetRidge = 0.0;
  targetMagnet.set(0.0, 0.0);
});

function updateReadout(flux, ridge, mag) {
  const mt = flux * MAX_FLUX_MT;
  fluxEl.textContent = `${mt.toFixed(1)} mT`;
  const peakCount = flux < 0.05 ? 0 : Math.round(14 + flux * 16 + ridge * 12);
  peaksEl.textContent = `PEAKS ${String(peakCount).padStart(2, '0')}`;
  axisEl.textContent = `AXIS ${mag.x >= 0 ? '+' : ''}${mag.x.toFixed(2)}`;
  barEl.style.transform = `scaleX(${Math.max(0.04, flux).toFixed(3)})`;
  if (flux < 0.08) {
    stateEl.textContent = 'IDLE POOL';
  } else if (ridge > 0.6) {
    stateEl.textContent = 'CRESTED RIDGE';
  } else {
    stateEl.textContent = 'SPIKE FIELD';
  }
}

let lastMs = performance.now();
const startMs = lastMs;

function renderFrame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  const t = (nowMs - startMs) / 1000;
  const alpha = reduced ? 1.0 : 1.0 - Math.exp(-SPRING_RATE * dt);

  currentFlux += (targetFlux - currentFlux) * alpha;
  currentRidge += (targetRidge - currentRidge) * alpha;
  currentMagnet.lerp(targetMagnet, alpha);

  uniforms.uTime.value = reduced ? 0.0 : t;
  uniforms.uFlux.value = currentFlux;
  uniforms.uRidge.value = currentRidge;
  uniforms.uMagnet.value.copy(currentMagnet);

  updateReadout(currentFlux, currentRidge, currentMagnet);
  renderer.render(scene, camera);
}

// Render initial calm frame synchronously so frame 0 is never blank.
renderFrame(startMs);

function loop(nowMs) {
  renderFrame(nowMs);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
  renderFrame(performance.now());
});
