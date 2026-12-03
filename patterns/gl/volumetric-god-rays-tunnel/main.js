/**
 * Volumetric God Rays Tunnel.
 *
 * A fullscreen fragment shader combining a receding fluted stone tunnel, a glowing backlit
 * oculus aperture with rotating architectural occlusion ribs, radial volumetric light-shaft
 * integration (28 radial scattering steps), and three parallax layers of drifting dust motes.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.85; // internal resolution scale for crisp software shader throughput
const TUNNEL_SPEED = 0.85; // forward travel speed through the dark stone ribs
const RAY_DENSITY = 0.94; // radial step span toward the oculus aperture
const RAY_EXPOSURE = 0.42; // luminous strength of the volumetric crepuscular shafts
const RAY_DECAY = 0.935; // per-step scattering falloff along each ray
const OCULUS_OFFSET_X = 0.14; // horizontal offset of the aperture to balance left typography
const DUST_SPEED = 0.42; // drift velocity of floating illuminated dust motes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const depthEl = document.querySelector('[data-depth]');
const scatterEl = document.querySelector('[data-scatter]');
const azEl = document.querySelector('[data-az]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uTunnelSpeed: { value: TUNNEL_SPEED },
  uRayDensity: { value: RAY_DENSITY },
  uRayExposure: { value: RAY_EXPOSURE },
  uRayDecay: { value: RAY_DECAY },
  uOculusX: { value: OCULUS_OFFSET_X },
  uDustSpeed: { value: DUST_SPEED },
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

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform float uTunnelSpeed;
  uniform float uRayDensity;
  uniform float uRayExposure;
  uniform float uRayDecay;
  uniform float uOculusX;
  uniform float uDustSpeed;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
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
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.04 + vec2(3.1, -1.7);
      a *= 0.5;
    }
    return v;
  }

  // Evaluates the recessed oculus aperture & architectural occlusion spokes at screen coord p
  float oculusSource(vec2 p, vec2 lightPos, float t) {
    vec2 d = p - lightPos;
    float r = length(d);
    float ang = atan(d.y, d.x);

    // Bright circular oculus opening with warm edge bloom
    float core = smoothstep(0.24, 0.035, r);
    float rimLight = exp(-r * 6.5) * 0.7;

    // Rotating gothic/cathedral radial ribs & turbulent mist occluding the beam into crisp shafts
    float ribsA = smoothstep(-0.12, 0.42, sin(ang * 7.0 + t * 0.42));
    float ribsB = smoothstep(-0.22, 0.55, sin(ang * 13.0 - t * 0.28 + 1.4));
    float mist = fbm(vec2(ang * 2.6 + t * 0.25, r * 5.2 - t * 0.55));

    float occ = mix(0.22, 1.0, ribsA) * mix(0.35, 1.0, ribsB) * (0.42 + 0.85 * mist);
    return (core * occ + rimLight * occ * 0.65);
  }

  // Drifting backlit dust motes across 3 parallax depth planes
  float dustLayer(vec2 p, float scale, float speed, float seedOff, float t) {
    vec2 uv = p * scale + vec2(sin(t * 0.22 + seedOff) * 0.6, -t * speed);
    vec2 id = floor(uv);
    vec2 gv = fract(uv) - 0.5;
    float rnd = hash21(id + seedOff);
    if (rnd < 0.72) return 0.0;

    float phase = rnd * 37.0;
    vec2 offset = vec2(
      sin(t * (0.8 + rnd) + phase) * 0.34,
      cos(t * (0.65 + rnd * 0.8) + phase * 1.3) * 0.34
    );
    float dist = length(gv - offset);
    float rad = mix(0.035, 0.095, fract(rnd * 13.7));
    float mote = smoothstep(rad, rad * 0.12, dist);
    float shimmer = 0.5 + 0.5 * sin(t * 3.2 + phase);
    return mote * shimmer;
  }

  void main() {
    vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
    float t = uTime;

    // Gently drifting oculus aperture slightly right of center
    vec2 lightPos = vec2(
      uOculusX + sin(t * 0.48) * 0.07 + uPointer.x * 0.14,
      0.04 + cos(t * 0.38) * 0.055 + uPointer.y * 0.10
    );

    vec2 delta = p - lightPos;
    float r = length(delta);
    float ang = atan(delta.y, delta.x);

    // Cylindrical stone chamber tunnel coordinates
    float zDepth = 1.05 / (r + 0.14);
    float tunnelZ = zDepth + t * uTunnelSpeed * 2.4;

    // Architectural stone arches and fluted wall columns in deep shadow
    float archRing = smoothstep(0.62, 0.96, abs(sin(tunnelZ * 1.45)));
    float flutes = 0.5 + 0.5 * cos(ang * 14.0);
    float stoneTex = fbm(vec2(ang * 3.8, tunnelZ * 0.95));

    // Ambient dark chamber walls illuminated softly by proximity to the oculus
    float wallMask = smoothstep(0.16, 0.38, r);
    float depthFade = exp(-zDepth * 0.22);
    vec3 stoneBase = vec3(0.028, 0.024, 0.026)
      + vec3(0.075, 0.058, 0.044) * stoneTex * (0.5 + 0.5 * flutes) * depthFade;
    // Catch warm rim highlights on the protruding stone ribs
    float ribCatch = archRing * exp(-r * 1.45) * (0.45 + 0.55 * stoneTex);
    vec3 chamber = stoneBase * (1.0 - archRing * 0.42) + vec3(0.32, 0.21, 0.12) * ribCatch;

    // Radial volumetric god rays: 28 dithered samples marching from fragment toward oculus
    vec2 stepVec = (p - lightPos) * (uRayDensity / 28.0);
    float dither = hash21(gl_FragCoord.xy + fract(t) * 97.0);
    vec2 samplePt = p - stepVec * dither;

    float decay = 1.0;
    float shafts = 0.0;
    for (int i = 0; i < 28; i++) {
      samplePt -= stepVec;
      float src = oculusSource(samplePt, lightPos, t);
      shafts += src * decay;
      decay *= uRayDecay;
    }
    shafts = (shafts / 28.0) * uRayExposure * 3.2;

    // Direct oculus brilliance at the center aperture
    float directSun = exp(-r * 8.5) * 1.45 + smoothstep(0.22, 0.02, r) * 0.85;

    // Atmospheric volumetric haze gradient (incandescent ivory-gold core -> amber -> cool charcoal)
    vec3 rayWarm = vec3(1.0, 0.82, 0.52);
    vec3 rayDeep = vec3(0.68, 0.42, 0.22);
    vec3 godRays = mix(rayDeep, rayWarm, clamp(shafts * 1.25, 0.0, 1.0)) * shafts;
    godRays += vec3(1.0, 0.95, 0.84) * directSun;

    // Three parallax layers of floating dust motes strongly illuminated inside light shafts
    float d1 = dustLayer(p, 7.5, uDustSpeed * 0.75, 1.3, t);
    float d2 = dustLayer(p, 13.0, uDustSpeed * 0.45, 7.9, t);
    float d3 = dustLayer(p, 21.0, uDustSpeed * 0.28, 19.4, t);
    float dust = d1 * 1.15 + d2 * 0.85 + d3 * 0.55;
    float dustLit = dust * (0.18 + shafts * 2.4 + exp(-r * 2.5) * 0.9);
    vec3 dustCol = vec3(1.0, 0.90, 0.72) * dustLit;

    // Combine dark stone chamber, volumetric god rays, and sparkling dust motes
    vec3 col = chamber * wallMask + godRays + dustCol;

    // Subtle cool teal-slate shadow fill on far outer chamber corners for tonal depth
    col += vec3(0.014, 0.020, 0.028) * smoothstep(0.25, 1.15, r);

    // Filmic tone compression & gentle vignette
    col = col / (col + vec3(0.82)) * 1.28;
    float vig = 1.0 - smoothstep(0.55, 1.38, length(p * vec2(0.82, 1.0)));
    col *= (0.58 + 0.42 * vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
  })
);
scene.add(quad);

const targetPointer = new THREE.Vector2(0, 0);
window.addEventListener('pointermove', (event) => {
  targetPointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  targetPointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
});

function resize() {
  const w = Math.max(1, Math.round(window.innerWidth * RENDER_SCALE));
  const h = Math.max(1, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
window.addEventListener('resize', resize);
resize();

const startTime = performance.now();

function renderAt(now) {
  const t = (now - startTime) * 0.001 + 1.6;
  uniforms.uTime.value = t;
  uniforms.uPointer.value.lerp(targetPointer, 0.06);

  const depth = (14.0 + t * TUNNEL_SPEED * 1.8).toFixed(1);
  const scatter = (0.78 + Math.sin(t * 0.9) * 0.08).toFixed(2);
  const az = ((18.4 + Math.sin(t * 0.48) * 6.5)).toFixed(1).padStart(5, '0');
  depthEl.textContent = `CHAMBER DEPTH ${depth} M`;
  scatterEl.textContent = `${scatter} MI`;
  azEl.textContent = `${az}°`;

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
