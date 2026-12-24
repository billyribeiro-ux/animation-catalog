/**
 * Rain-soaked night street shader in Three.js.
 *
 * The street spans from the bottom of the frame to the exact horizon midline (0.50).
 * Pink and cyan neon signs above cast distance-attenuated reflections into procedural
 * puddles. A timed cycle progresses from calm reflections, to falling rain rippling
 * the puddles, to a car's twin headlights sweeping a bright smear across the wet asphalt.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_SEC = 6.4; // full cycle duration in seconds
const HORIZON_Y = 0.50; // normalized vertical position of the street horizon
const RIPPLE_STRENGTH = 0.036; // puddle distortion amplitude during rainfall
const HEADLIGHT_INTENSITY = 1.35; // brightness of the sweeping wet-asphalt smear
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const phaseEl = document.querySelector('[data-phase]');
const ledEl = document.querySelector('[data-led]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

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

  uniform vec2 uRes;
  uniform float uTime;
  uniform float uRain;
  uniform float uHeadlightPos;
  uniform float uHeadlightOn;
  uniform float uHorizon;
  uniform float uRippleStrength;
  uniform float uHeadlightIntensity;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * vNoise(p);
      p = p * 2.04 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return s;
  }

  float sdBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }

  // Evaluate the upper night skyline + pink & cyan neon signs at screen coord p (aspect-corrected x)
  vec3 evalSkyAndSigns(vec2 uv, float aspect) {
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

    // Ink-blue night sky gradient
    float skyT = clamp((uv.y - uHorizon) / (1.0 - uHorizon), 0.0, 1.0);
    vec3 col = mix(vec3(0.06, 0.11, 0.24), vec3(0.02, 0.04, 0.11), pow(skyT, 0.72));

    // Distant horizon mist tinted by neon
    float mist = exp(-abs(uv.y - uHorizon) * 14.0);
    col += vec3(0.09, 0.04, 0.14) * mist;
    col += vec3(0.02, 0.12, 0.18) * mist * smoothstep(-0.3, 0.6, p.x);

    // Dark architectural building silhouettes flanking the street
    float bLeft = step(p.x, -0.34) * step(uv.y, 0.94);
    float bLeftInner = step(p.x, -0.14) * step(-0.36, p.x) * step(uv.y, 0.78);
    float bMid = step(-0.14, p.x) * step(p.x, 0.18) * step(uv.y, 0.64);
    float bRightInner = step(0.16, p.x) * step(p.x, 0.42) * step(uv.y, 0.80);
    float bRight = step(0.38, p.x) * step(uv.y, 0.96);
    float bMask = clamp(bLeft + bLeftInner + bMid + bRightInner + bRight, 0.0, 1.0);

    vec3 bldgCol = vec3(0.025, 0.038, 0.085);
    col = mix(col, bldgCol, bMask);

    // Subtle lit apartment windows on buildings
    vec2 winUv = p * vec2(26.0, 34.0);
    vec2 winId = floor(winUv);
    vec2 winF = fract(winUv);
    float winLit = step(0.84, hash21(winId)) * step(0.22, winF.x) * step(winF.x, 0.78) * step(0.25, winF.y) * step(winF.y, 0.75);
    col += vec3(0.14, 0.22, 0.36) * winLit * bMask * 0.45 * step(uHorizon + 0.04, uv.y);

    vec3 pink = vec3(1.0, 0.16, 0.56);
    vec3 cyan = vec3(0.08, 0.94, 1.0);
    vec3 hotWhite = vec3(1.0, 0.95, 0.98);

    // Sign 1 (Left pink neon vertical sign + frame — kept below the top-left copy block)
    float dS1 = sdBox(p - vec2(-0.56, 0.625), vec2(0.052, 0.095));
    float s1Frame = abs(dS1) - 0.004;
    float s1Bars = min(
      sdBox(p - vec2(-0.56, 0.665), vec2(0.030, 0.007)),
      min(
        sdBox(p - vec2(-0.56, 0.625), vec2(0.030, 0.007)),
        sdBox(p - vec2(-0.56, 0.585), vec2(0.030, 0.007))
      )
    );
    float d1 = min(s1Frame, s1Bars);
    col += pink * (0.010 / (max(d1, 0.0) + 0.010)) * 1.15;
    col += hotWhite * smoothstep(0.0055, 0.0, d1) * 1.25;

    // Sign 2 (Left-mid cyan horizontal marquee)
    float dS2 = sdBox(p - vec2(-0.27, 0.64), vec2(0.095, 0.036));
    float s2Core = min(abs(dS2) - 0.0035, sdBox(p - vec2(-0.27, 0.64), vec2(0.068, 0.006)));
    col += cyan * (0.010 / (max(s2Core, 0.0) + 0.010)) * 1.15;
    col += hotWhite * smoothstep(0.005, 0.0, s2Core) * 1.15;

    // Sign 3 (Center-back pink diamond / shopfront arch)
    vec2 c3 = p - vec2(0.01, 0.575);
    float d3 = abs(sdBox(c3, vec2(0.072, 0.028))) - 0.003;
    col += pink * (0.008 / (max(d3, 0.0) + 0.010)) * 1.05;
    col += hotWhite * smoothstep(0.0045, 0.0, d3) * 1.1;

    // Sign 4 (Right-mid tall cyan vertical sign)
    float dS4 = sdBox(p - vec2(0.28, 0.70), vec2(0.048, 0.135));
    float s4Bars = min(
      abs(dS4) - 0.004,
      min(
        sdBox(p - vec2(0.28, 0.75), vec2(0.026, 0.007)),
        sdBox(p - vec2(0.28, 0.66), vec2(0.026, 0.007))
      )
    );
    col += cyan * (0.012 / (max(s4Bars, 0.0) + 0.010)) * 1.2;
    col += hotWhite * smoothstep(0.0055, 0.0, s4Bars) * 1.25;

    // Sign 5 (Far-right pink neon bar + circle)
    float dS5a = sdBox(p - vec2(0.56, 0.66), vec2(0.088, 0.026));
    float dS5b = abs(length(p - vec2(0.56, 0.78)) - 0.055) - 0.0045;
    float d5 = min(abs(dS5a) - 0.0035, dS5b);
    col += pink * (0.012 / (max(d5, 0.0) + 0.011)) * 1.2;
    col += hotWhite * smoothstep(0.0055, 0.0, d5) * 1.2;

    // Street-level cyan & pink shopfront glow strips right along the horizon
    float stripL = sdBox(p - vec2(-0.46, uHorizon + 0.026), vec2(0.18, 0.008));
    float stripR = sdBox(p - vec2(0.45, uHorizon + 0.026), vec2(0.19, 0.008));
    col += cyan * (0.007 / (max(stripL, 0.0) + 0.009)) * 0.9;
    col += pink * (0.007 / (max(stripR, 0.0) + 0.009)) * 0.9;

    return col;
  }

  // Concentric raindrop ripples in street world-space (wx, wz)
  vec2 evalRipples(vec2 wp, float time) {
    vec2 grad = vec2(0.0);
    for (int layer = 0; layer < 2; layer++) {
      float scale = layer == 0 ? 1.55 : 2.65;
      vec2 gp = wp * scale + vec2(float(layer) * 17.3, float(layer) * 9.7);
      vec2 cell = floor(gp);
      vec2 f = fract(gp);

      for (int oy = -1; oy <= 1; oy++) {
        for (int ox = -1; ox <= 1; ox++) {
          vec2 nb = cell + vec2(float(ox), float(oy));
          float rnd = hash21(nb);
          vec2 center = vec2(hash21(nb + 3.1), hash21(nb + 7.9));
          float speed = 0.65 + rnd * 0.55;
          float life = fract(time * speed + rnd);
          vec2 d = (vec2(float(ox), float(oy)) + center) - f;
          float dist = length(d);
          float radius = life * 0.85;
          float ring = exp(-pow((dist - radius) * 16.0, 2.0));
          float wave = sin((dist - radius) * 34.0) * ring * (1.0 - life) * smoothstep(0.0, 0.08, life);
          vec2 dir = dist > 0.001 ? d / dist : vec2(0.0);
          grad += dir * wave * (layer == 0 ? 1.0 : 0.65);
        }
      }
    }
    return grad;
  }

  // Falling rain streaks across the frame
  float evalRainStreaks(vec2 uv, float time, float aspect) {
    float streaks = 0.0;
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      vec2 p = vec2(uv.x * aspect, uv.y);
      p.x += p.y * 0.11; // slight wind slant
      vec2 grid = vec2(38.0 + fi * 24.0, 4.5 + fi * 2.5);
      p *= grid;
      p.y += time * (11.0 + fi * 5.0);
      vec2 id = floor(p);
      vec2 f = fract(p);
      float rnd = hash21(id + fi * 41.0);
      float xOff = 0.2 + 0.6 * rnd;
      float line = smoothstep(0.055, 0.0, abs(f.x - xOff));
      float drop = smoothstep(0.0, 0.25, f.y) * smoothstep(1.0, 0.45, f.y);
      streaks += line * drop * step(0.58, rnd) * (i == 0 ? 0.55 : 0.35);
    }
    return streaks;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

    vec3 col;

    if (uv.y >= uHorizon) {
      col = evalSkyAndSigns(uv, aspect);

      // Sweeping headlight glow & twin beams just above the horizon
      if (uHeadlightOn > 0.001) {
        float hx = uHeadlightPos * aspect * 0.5;
        vec2 hl1 = p - vec2(hx - 0.065, uHorizon + 0.032);
        vec2 hl2 = p - vec2(hx + 0.065, uHorizon + 0.032);
        float d1 = length(hl1 * vec2(1.0, 1.55));
        float d2 = length(hl2 * vec2(1.0, 1.55));
        vec3 warmBeam = vec3(1.0, 0.91, 0.72);
        vec3 coreWhite = vec3(1.0, 0.98, 0.92);
        col += warmBeam * (0.018 / (d1 + 0.018) + 0.018 / (d2 + 0.018)) * uHeadlightOn * uHeadlightIntensity * 0.95;
        col += coreWhite * (smoothstep(0.022, 0.0, d1) + smoothstep(0.022, 0.0, d2)) * uHeadlightOn * 1.4;
      }
    } else {
      // Wet street perspective from bottom (0.0) to horizon midline (0.50)
      float depth = max(uHorizon - uv.y, 0.006);
      float z = 0.42 / depth;
      float wx = (uv.x - 0.5) * aspect * z;
      vec2 worldStreet = vec2(wx, z);

      // Procedural puddle map + fine wet asphalt grain
      float puddleRaw = fbm(worldStreet * vec2(0.42, 0.28) + vec2(2.4, 0.7));
      float puddleMask = smoothstep(0.38, 0.62, puddleRaw);
      float asphaltGrain = vNoise(worldStreet * vec2(14.0, 18.0));

      // Base dark ink-blue wet asphalt
      vec3 asphalt = mix(vec3(0.022, 0.032, 0.068), vec3(0.042, 0.060, 0.115), asphaltGrain * 0.45);

      // Subtle perspective road center dashes
      float centerLine = smoothstep(0.11, 0.04, abs(wx)) * step(0.45, fract(z * 0.28));
      asphalt += vec3(0.08, 0.10, 0.15) * centerLine * (1.0 - puddleMask * 0.65) * smoothstep(28.0, 2.0, z);

      // Rain ripples in puddles (foreshortened in world space)
      vec2 rippleGrad = evalRipples(worldStreet * vec2(0.75, 0.55), uTime) * uRain;
      vec2 distort = rippleGrad * uRippleStrength * (0.35 + 0.85 * puddleMask) * smoothstep(32.0, 1.5, z);

      // Mirror UV across horizon to sample neon signs & sky
      vec2 refUv = vec2(uv.x, 2.0 * uHorizon - uv.y);
      refUv += vec2(distort.x * 1.35, distort.y * 0.55);
      refUv.y = clamp(refUv.y, uHorizon + 0.002, 0.998);

      // Multi-sample reflection: sharper in calm puddles, softer on damp asphalt
      float roughSpread = mix(0.012, 0.0025, puddleMask) + uRain * 0.005 * puddleMask;
      vec3 refl = evalSkyAndSigns(refUv, aspect) * 0.5;
      refl += evalSkyAndSigns(refUv + vec2(roughSpread, 0.006), aspect) * 0.25;
      refl += evalSkyAndSigns(refUv - vec2(roughSpread, 0.006), aspect) * 0.25;

      // Distance fade: vivid in near/midground puddles, fading with distance toward the foreground & deep horizon
      float nearFade = smoothstep(0.0, 0.14, uv.y);
      float distFade = exp(-depth * 2.15);
      float reflWeight = mix(0.24, 0.94, puddleMask) * (0.35 + 0.65 * distFade) * (0.55 + 0.45 * nearFade);

      col = mix(asphalt, refl * 1.08, reflWeight);

      // Subtle bright ripple crest glints in puddles during rain
      float rippleGlint = pow(clamp(length(rippleGrad) * 1.35, 0.0, 1.0), 2.0);
      col += mix(vec3(0.22, 0.85, 1.0), vec3(1.0, 0.32, 0.68), smoothstep(-0.3, 0.3, p.x))
        * rippleGlint * puddleMask * uRain * 0.45 * smoothstep(26.0, 1.8, z);

      // Car headlights sweeping a long luminous smear across the wet asphalt
      if (uHeadlightOn > 0.001) {
        float hx = uHeadlightPos * aspect * 0.5;
        float dx1 = (p.x - (hx - 0.065)) + distort.x * 0.85;
        float dx2 = (p.x - (hx + 0.065)) + distort.x * 0.85;

        // Long vertical & diagonal sweeping smear across the wet street
        float smearWidth = 0.055 + depth * 0.42;
        float streak1 = exp(-pow(dx1 / smearWidth, 2.0));
        float streak2 = exp(-pow(dx2 / smearWidth, 2.0));
        float wideWash = exp(-pow((p.x - hx) / (0.28 + depth * 0.85), 2.0));
        float vertFalloff = exp(-depth * 2.4) * smoothstep(0.0, 0.06, uv.y);

        float wetBoost = mix(0.55, 1.35, puddleMask);
        vec3 smearCol = mix(vec3(1.0, 0.78, 0.44), vec3(1.0, 0.96, 0.86), clamp(streak1 + streak2, 0.0, 1.0));
        col += smearCol * ((streak1 + streak2) * 0.88 + wideWash * 0.36) * vertFalloff * wetBoost * uHeadlightOn * uHeadlightIntensity;
      }

      // Soft horizon seam blend
      float seam = exp(-abs(uv.y - uHorizon) * 65.0);
      col += vec3(0.08, 0.11, 0.22) * seam * 0.45;
    }

    // Falling rain streaks catching pink, cyan, and headlight light
    if (uRain > 0.01) {
      float streaks = evalRainStreaks(uv, uTime, aspect);
      vec3 rainTint = mix(vec3(0.65, 0.85, 1.0), vec3(1.0, 0.55, 0.82), smoothstep(0.1, -0.5, p.x));
      if (uHeadlightOn > 0.01) {
        float hx = uHeadlightPos * aspect * 0.5;
        float beamCatch = exp(-pow((p.x - hx) * 2.2, 2.0)) * uHeadlightOn;
        rainTint = mix(rainTint, vec3(1.0, 0.94, 0.82), clamp(beamCatch, 0.0, 1.0));
      }
      col += rainTint * streaks * uRain * 0.52;
    }

    // Subtle filmic tone curve + edge vignette
    col = col / (1.0 + col * 0.42);
    col = pow(max(col, 0.0), vec3(0.94));
    float vig = 1.0 - dot((uv - 0.5) * vec2(1.15, 1.05), (uv - 0.5) * vec2(1.15, 1.05)) * 0.38;
    col *= clamp(vig, 0.55, 1.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uTime: { value: 0 },
  uRain: { value: 0.04 },
  uHeadlightPos: { value: -1.4 },
  uHeadlightOn: { value: 0 },
  uHorizon: { value: HORIZON_Y },
  uRippleStrength: { value: RIPPLE_STRENGTH },
  uHeadlightIntensity: { value: HEADLIGHT_INTENSITY },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const smoothstep = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

function updateUniforms(elapsedSec) {
  const t = ((elapsedSec % LOOP_SEC) + LOOP_SEC) % LOOP_SEC;
  uniforms.uTime.value = elapsedSec;

  // Stage 1 (0.0 – 1.2s): Signs lit, reflections calm & still
  // Stage 2 (1.2 – 3.0s): Rain ramps up and ripples the puddles
  // Stage 3 (3.0 – 5.2s): Headlights sweep a long smear across the wet street
  // Stage 4 (5.2 – 6.4s): Rain and headlights ease out cleanly for seamless loop
  const rainIn = smoothstep(1.05, 1.85, t);
  const rainOut = 1.0 - smoothstep(5.2, 6.2, t);
  const rain = 0.03 + 0.97 * rainIn * rainOut;

  const sweepT = Math.max(0, Math.min(1, (t - 2.75) / 2.35));
  const headPos = -1.25 + sweepT * 2.5;
  const headOn = smoothstep(2.75, 3.15, t) * (1.0 - smoothstep(4.75, 5.15, t));

  uniforms.uRain.value = rain;
  uniforms.uHeadlightPos.value = headPos;
  uniforms.uHeadlightOn.value = headOn;

  if (headOn > 0.25) {
    phaseEl.textContent = 'Headlight Sweep';
    ledEl.style.background = '#ffd88a';
    ledEl.style.boxShadow = '0 0 10px #ffd88a';
  } else if (rain > 0.35) {
    phaseEl.textContent = 'Rain Ripples';
    ledEl.style.background = '#18f0ff';
    ledEl.style.boxShadow = '0 0 10px #18f0ff';
  } else {
    phaseEl.textContent = 'Calm Puddles';
    ledEl.style.background = '#ff3a94';
    ledEl.style.boxShadow = '0 0 10px #ff3a94';
  }
}

// Render initial frame synchronously so the canvas is painted immediately
updateUniforms(reduced ? 3.85 : 0.2);
renderer.render(scene, camera);

if (!reduced) {
  let startMs = null;
  function tick(nowMs) {
    if (startMs === null) startMs = nowMs;
    const elapsedSec = (nowMs - startMs) / 1000;
    updateUniforms(elapsedSec);
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  uniforms.uRes.value.set(w, h);
  renderer.render(scene, camera);
});
