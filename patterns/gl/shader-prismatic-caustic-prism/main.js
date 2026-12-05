/**
 * Prismatic caustic prism shader.
 *
 * Traces a collimated white light beam through an equilateral glass prism in GLSL across 24
 * spectral wavelengths using exact 2D Snell's law refraction on both entry and exit facets,
 * plus an internal caustic reflection and subtle Tyndall atmospheric scatter.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_IOR = 1.535; // central refractive index (yellow-green wavelength)
const DISPERSION = 0.19; // Cauchy refractive spread across the visible spectrum
const PRISM_RADIUS = 0.34; // equilateral prism circumradius in normalized vertical units
const SWEEP_SPEED = 0.95; // radians per second of prism oscillation
const SWEEP_AMP = 0.14; // angular amplitude of prism tilt (radians)
const BEAM_GLOW = 1.25; // atmospheric intensity of the incident and refracted rays
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const incidenceEl = document.querySelector('[data-incidence]');
const spreadEl = document.querySelector('[data-spread]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
renderer.setSize(stage.clientWidth, stage.clientHeight);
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

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uPrismAngle;
  uniform float uBaseIor;
  uniform float uDispersion;
  uniform float uPrismRadius;
  uniform float uBeamGlow;
  uniform vec2 uPointer;

  const float SQRT3 = 1.7320508;
  const float HALF_SQRT3 = 0.8660254;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  // Equilateral triangle SDF centered at origin, apex pointing +Y, circumradius r.
  float sdEqTri(vec2 p, float r) {
    float k = SQRT3;
    p.x = abs(p.x) - r * HALF_SQRT3;
    p.y = p.y + r * 0.5;
    if (p.x + k * p.y > 0.0) {
      p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
    }
    p.x -= clamp(p.x, -r * SQRT3, 0.0);
    return -length(p) * sign(p.y);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // Smooth physical-ish spectral RGB for s in [0 = red, 1 = violet].
  vec3 spectralRgb(float s) {
    vec3 c;
    c.r = smoothstep(0.62, 0.14, s) + 0.42 * smoothstep(0.72, 1.0, s);
    c.g = smoothstep(0.04, 0.36, s) * smoothstep(0.88, 0.52, s);
    c.b = smoothstep(0.38, 0.78, s);
    return max(c, vec3(0.0));
  }

  // 2D Snell's law: d is unit incoming direction, n is unit normal opposing d (dot(d,n) < 0).
  vec2 refractRay(vec2 d, vec2 n, float eta) {
    float cosi = -dot(d, n);
    float k = 1.0 - eta * eta * (1.0 - cosi * cosi);
    if (k < 0.0) {
      return reflect(d, n);
    }
    return normalize(eta * d + (eta * cosi - sqrt(k)) * n);
  }

  // Signed/unsigned distance from point p to finite segment a->b, plus param t in [0,1].
  vec2 distSegment(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    float denom = max(dot(ab, ab), 1e-6);
    float t = clamp(dot(p - a, ab) / denom, 0.0, 1.0);
    return vec2(length(p - (a + ab * t)), t);
  }

  // Distance from point p to semi-infinite ray o + d*t (t >= 0), plus travel distance t.
  vec2 distRay(vec2 p, vec2 o, vec2 d) {
    float t = max(0.0, dot(p - o, d));
    return vec2(length(p - (o + d * t)), t);
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = (vUv - 0.5) * vec2(aspect, 1.0);

    // Prism sits just left of visual center-right so the rainbow fan sweeps wide across the right.
    vec2 prismCenter = vec2(-0.04, -0.04);
    float R = uPrismRadius;
    float apothem = R * 0.5;

    // Local coordinates aligned with prism faces.
    vec2 pLocal = rot2(-uPrismAngle) * (uv - prismCenter);
    float triDist = sdEqTri(pLocal, R);

    // Subtle dark atmospheric backdrop with faint caustic halo behind the prism.
    vec3 col = vec3(0.014, 0.017, 0.028);
    col += vec3(0.02, 0.025, 0.045) * exp(-length(uv - prismCenter) * 2.1);

    // Outward face normals in prism local space.
    vec2 nLeft = vec2(-HALF_SQRT3, 0.5);
    vec2 nRight = vec2(HALF_SQRT3, 0.5);
    vec2 nBase = vec2(0.0, -1.0);

    // Incident collimated white beam arriving from lower-left angled upward at ~20 deg.
    float beamPitch = 0.34 + uPointer.y * 0.06;
    vec2 beamDirWorld = normalize(vec2(cos(beamPitch), sin(beamPitch)));
    vec2 beamTargetWorld = prismCenter + vec2(-0.09, -0.02);
    vec2 beamOriginWorld = beamTargetWorld - beamDirWorld * 2.2;

    // Transform incident beam into prism local space.
    vec2 rayO = rot2(-uPrismAngle) * (beamOriginWorld - prismCenter);
    vec2 rayD = rot2(-uPrismAngle) * beamDirWorld;

    // Exact intersection of incident beam with Left facet line: dot(p, nLeft) = apothem.
    float denomIn = dot(rayD, nLeft);
    float tEntry = (apothem - dot(rayO, nLeft)) / min(denomIn, -1e-4);
    vec2 pEntry = rayO + rayD * tEntry;

  // Animated fine atmospheric dust / Tyndall shimmer.
  float dust1 = valueNoise(uv * 11.0 + vec2(uTime * 0.5, -uTime * 0.3));
  float dust2 = valueNoise(uv * 26.0 - vec2(uTime * 0.7, uTime * 0.35));
    float mist = 0.72 + 0.28 * (dust1 * 0.65 + dust2 * 0.35);

    // 1. Incident white light beam (from offscreen left to pEntry).
    vec2 dIn = distSegment(pLocal, rayO, pEntry);
    float beamCore = exp(-dIn.x * 165.0);
    float beamMid = exp(-dIn.x * 36.0) * 0.42;
    float beamHalo = exp(-dIn.x * 9.0) * 0.12 * mist;
    float entryFade = smoothstep(0.0, 0.25, dIn.y);
    vec3 whiteLight = vec3(1.0, 0.985, 0.96) * (beamCore * 1.9 + beamMid + beamHalo) * entryFade * uBeamGlow;

    // Specular reflection ray bouncing off the entry glass face.
    vec2 reflDir = reflect(rayD, nLeft);
    vec2 dRefl = distRay(pLocal, pEntry, reflDir);
    float reflAtten = exp(-dRefl.y * 1.9);
    float reflGlow = (exp(-dRefl.x * 95.0) * 0.32 + exp(-dRefl.x * 22.0) * 0.09) * reflAtten;
    whiteLight += vec3(0.84, 0.9, 1.0) * reflGlow * uBeamGlow;

    col += whiteLight;

    // 2. Spectral dispersion through the prism across 24 wavelengths.
    vec3 internalAccum = vec3(0.0);
    vec3 fanAccum = vec3(0.0);
    vec3 causticBounce = vec3(0.0);
    vec2 exitCentroid = vec2(0.0);

    const int SAMPLES = 24;
    for (int i = 0; i < SAMPLES; i++) {
      float s = float(i) / float(SAMPLES - 1);
      // Cauchy-like dispersion: violet (s=1) has higher refractive index than red (s=0).
      float ior = uBaseIor + uDispersion * (s - 0.48 + 0.16 * (s - 0.5) * (s - 0.5));
      vec3 spec = spectralRgb(s);

      // Refract into glass at Left facet.
      vec2 dInside = refractRay(rayD, nLeft, 1.0 / ior);

      // Intersect Right facet line: dot(p, nRight) = apothem.
      float tExit = (apothem - dot(pEntry, nRight)) / max(dot(dInside, nRight), 1e-4);
      vec2 pExit = pEntry + dInside * tExit;
      exitCentroid += pExit;

      // Internal beam width widens gently from pEntry to pExit.
      vec2 segIn = distSegment(pLocal, pEntry, pExit);
      float wIn = mix(0.0085, 0.022, segIn.y);
      float inBand = exp(-(segIn.x * segIn.x) / (wIn * wIn));
      internalAccum += spec * inBand;

      // Refract out of glass at Right facet into air.
      vec2 dOut = refractRay(dInside, -nRight, ior);
      vec2 rOut = distRay(pLocal, pExit, dOut);

      // Exiting spectral fan widens physically with travel distance.
      float spreadWidth = 0.010 + rOut.y * 0.072;
      float beamProfile = exp(-(rOut.x * rOut.x) / (spreadWidth * spreadWidth));
      float wideHalo = exp(-rOut.x / (spreadWidth * 3.1)) * 0.24;
      float distAtten = exp(-rOut.y * 0.58) / (1.0 + rOut.y * 0.85);
      // Subtle animated caustic filaments inside the spectral fan.
      float filament = 0.82 + 0.18 * sin(rOut.y * 22.0 - uTime * 2.8 + s * 14.0);
      fanAccum += spec * (beamProfile * 1.15 + wideHalo) * distAtten * filament;

      // Faint internal reflection off Right facet bouncing down to Base facet (caustic glow).
      if (i == 4 || i == 12 || i == 20) {
        vec2 dBounce = reflect(dInside, -nRight);
        float tBase = (apothem - dot(pExit, nBase)) / max(dot(dBounce, nBase), 1e-4);
        vec2 pBase = pExit + dBounce * clamp(tBase, 0.0, R * 1.6);
        vec2 segB = distSegment(pLocal, pExit, pBase);
        causticBounce += spec * exp(-segB.x * 52.0) * 0.35;
      }
    }
    exitCentroid /= float(SAMPLES);

    // Weight spectral sums cleanly so overlapping bands stay luminous without clipping flat white.
    float glassMask = smoothstep(0.006, -0.004, triDist);
    col += (internalAccum / float(SAMPLES)) * 4.4 * glassMask * uBeamGlow;
    col += causticBounce * 0.45 * glassMask * uBeamGlow;
    col += (fanAccum / float(SAMPLES)) * 7.8 * (1.0 - glassMask * 0.72) * mist * uBeamGlow;

    // 3. Glass prism body: Fresnel edge bevels, faceted rim highlights and internal sheen.
    float bevelEdge = exp(-abs(triDist) * 145.0);
    float innerRim = exp(-abs(triDist + 0.012) * 58.0) * glassMask;

    // Compute approximate outward normal on the triangle bevel for crisp directional rim lighting.
    vec2 eps = vec2(0.002, 0.0);
    vec2 grad = normalize(vec2(
      sdEqTri(pLocal + eps.xy, R) - sdEqTri(pLocal - eps.xy, R),
      sdEqTri(pLocal + eps.yx, R) - sdEqTri(pLocal - eps.yx, R)
    ));
    float specTop = pow(max(0.0, dot(grad, normalize(vec2(-0.55, 0.83)))), 5.0);
    float specRight = pow(max(0.0, dot(grad, normalize(vec2(0.75, 0.42)))), 4.0);

    // Subtle smoked crown-glass interior shading.
    float glassDepth = smoothstep(0.0, -0.18, triDist);
    vec3 glassTint = mix(vec3(0.11, 0.14, 0.21), vec3(0.025, 0.032, 0.052), glassDepth);
    col = mix(col, col + glassTint * 0.75, glassMask);

    // Facet edges & beveled glass reflections.
    col += vec3(0.76, 0.84, 0.98) * bevelEdge * (0.42 + 0.85 * specTop + 0.45 * specRight);
    col += vec3(0.32, 0.44, 0.68) * innerRim * 0.35;

    // Entry & exit optical contact flares on the glass surface.
    float entryFlare = exp(-length(pLocal - pEntry) * 28.0) * 1.15
                     + exp(-length(pLocal - pEntry) * 9.5) * 0.28;
    float exitFlare = exp(-length(pLocal - exitCentroid) * 14.0) * 0.55;
    col += vec3(1.0, 0.98, 0.95) * entryFlare * uBeamGlow;
    col += vec3(0.85, 0.92, 1.0) * exitFlare * uBeamGlow;

    // Subtle illuminated micro-dust specks sparkling inside the light fan.
    vec2 dustCell = floor(uv * 48.0);
    vec2 dustLocal = fract(uv * 48.0) - 0.5;
    float sparkRnd = hash21(dustCell);
    float sparkDot = smoothstep(0.14, 0.0, length(dustLocal - (vec2(sparkRnd, fract(sparkRnd * 17.3)) - 0.5) * 0.5));
    float sparkTwinkle = 0.5 + 0.5 * sin(uTime * 3.0 + sparkRnd * 62.8);
    float lightEnergy = clamp(dot(col, vec3(0.333)), 0.0, 1.0);
    col += col * sparkDot * sparkTwinkle * step(0.86, sparkRnd) * lightEnergy * 2.2;

    // Vignette & filmic tone curve (ACES approximation) so bright highlights roll off silkily.
    float vig = 1.0 - smoothstep(0.45, 1.38, length(uv * vec2(0.82, 1.0)));
    col *= 0.72 + 0.28 * vig;
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
    col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.1));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uResolution: { value: new THREE.Vector2(stage.clientWidth, stage.clientHeight) },
  uTime: { value: 0 },
  uPrismAngle: { value: 0.02 },
  uBaseIor: { value: BASE_IOR },
  uDispersion: { value: DISPERSION },
  uPrismRadius: { value: PRISM_RADIUS },
  uBeamGlow: { value: BEAM_GLOW },
  uPointer: { value: new THREE.Vector2(0, 0) },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
  depthWrite: false,
  depthTest: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const pointerTarget = new THREE.Vector2(0, 0);
window.addEventListener('pointermove', (event) => {
  pointerTarget.x = (event.clientX / window.innerWidth - 0.5) * 2;
  pointerTarget.y = (0.5 - event.clientY / window.innerHeight) * 2;
});

function computeSpreadDeg(prismAngle, beamPitch) {
  // Mirror shader entry/exit angles in degrees for the live optical telemetry readout.
  const nLeftAngle = (150 * Math.PI) / 180;
  const incidentAngle = Math.PI + beamPitch - prismAngle - nLeftAngle;
  const iorRed = BASE_IOR - DISPERSION * 0.48;
  const iorViolet = BASE_IOR + DISPERSION * 0.56;
  const exitAngle = (ior) => {
    const t2 = Math.asin(Math.min(0.99, Math.sin(incidentAngle) / ior));
    const t3 = Math.PI / 3 - t2;
    return Math.asin(Math.min(0.995, Math.sin(t3) * ior));
  };
  const incDeg = (incidentAngle * 180) / Math.PI;
  const spreadDeg = ((exitAngle(iorViolet) - exitAngle(iorRed)) * 180) / Math.PI;
  return { incDeg, spreadDeg };
}

function renderFrame(seconds) {
  uniforms.uTime.value = seconds;
  uniforms.uPointer.value.lerp(pointerTarget, 0.08);
  // Two incommensurate sines give a long non-repeating beat, so no three stops
  // of the capture ever land on the same prism pose.
  const angle = 0.02
    + Math.sin(seconds * SWEEP_SPEED) * SWEEP_AMP
    + Math.sin(seconds * SWEEP_SPEED * 0.445 + 1.7) * SWEEP_AMP * 0.8
    + uniforms.uPointer.value.x * 0.08;
  uniforms.uPrismAngle.value = angle;

  const { incDeg, spreadDeg } = computeSpreadDeg(angle, 0.34 + uniforms.uPointer.value.y * 0.06);
  incidenceEl.textContent = `${incDeg.toFixed(1)}°`;
  spreadEl.textContent = `${Math.max(0, spreadDeg).toFixed(1)}°`;

  renderer.render(scene, camera);
}

// Render synchronously before the first rAF so frame 0 is never blank under software WebGL.
renderFrame(0);

const startMs = performance.now();
renderer.setAnimationLoop(() => {
  renderFrame((performance.now() - startMs) * 0.001);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(w, h);
});
