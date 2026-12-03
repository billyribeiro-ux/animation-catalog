/**
 * Black Hole Accretion Disk.
 *
 * A fullscreen GLSL gravitational raymarcher integrates the exact Schwarzschild photon
 * geodesic deflection a = -1.5 * |p x v|^2 * p / |p|^5 around a dark event horizon.
 * Rays crossing the equatorial plane sample a swirling relativistic amber accretion disk
 * with Doppler beaming, while escaping rays map onto a gravitationally lensed starfield.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.72; // internal canvas scale for smooth, fast software raymarching
const GRAVITY_STRENGTH = 1.5; // Schwarzschild geodesic factor (1.5 gives exact photon sphere)
const DISK_SPIN = 1.6; // orbital angular velocity of accretion plasma
const DISK_INNER = 2.65; // inner edge radius of the glowing disk (in horizon radii)
const DISK_OUTER = 8.4; // outer edge radius of the accretion disk
const CAMERA_DISTANCE = 15.8; // observer distance from the black hole
const CAMERA_TILT = 0.16; // base elevation angle in radians above the equatorial plane
const CENTER_OFFSET_X = 0.22; // shifts singularity right of center to balance left copy
const ORBIT_SPEED = 0.36; // slow camera precession speed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const incEl = document.querySelector('[data-inc]');
const fluxEl = document.querySelector('[data-flux]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uGravity: { value: GRAVITY_STRENGTH },
  uSpin: { value: DISK_SPIN },
  uDiskInner: { value: DISK_INNER },
  uDiskOuter: { value: DISK_OUTER },
  uCamDist: { value: CAMERA_DISTANCE },
  uCamTilt: { value: CAMERA_TILT },
  uOffsetX: { value: CENTER_OFFSET_X },
  uOrbitSpeed: { value: ORBIT_SPEED },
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
  uniform float uGravity;
  uniform float uSpin;
  uniform float uDiskInner;
  uniform float uDiskOuter;
  uniform float uCamDist;
  uniform float uCamTilt;
  uniform float uOffsetX;
  uniform float uOrbitSpeed;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * noise2(p);
      p = rot * p * 2.03 + vec2(5.1, 2.7);
      amp *= 0.5;
    }
    return v;
  }

  vec3 starfield(vec3 dir) {
    vec3 col = vec3(0.008, 0.007, 0.015);
    float band = exp(-pow(abs(dir.y * 1.7 + dir.x * 0.42), 1.5) * 2.4);
    float dust = fbm2(dir.xz * 2.8 + vec2(dir.y * 1.8, 1.2));
    col += vec3(0.05, 0.032, 0.075) * band * dust;
    col += vec3(0.045, 0.025, 0.018) * band * smoothstep(0.42, 0.88, dust);

    vec3 cell = floor(dir * 130.0);
    vec3 local = fract(dir * 130.0) - 0.5;
    float rnd = hash31(cell);
    if (rnd > 0.985) {
      vec3 jit = vec3(hash31(cell + 1.3), hash31(cell + 2.7), hash31(cell + 4.1)) - 0.5;
      float d = length(local - jit * 0.42);
      float bright = smoothstep(0.24, 0.0, d) * (0.5 + 0.5 * hash31(cell + 6.3));
      vec3 tint = mix(vec3(0.76, 0.86, 1.0), vec3(1.0, 0.84, 0.64), hash31(cell + 8.7));
      col += tint * bright * 1.55;
    }

    vec3 cell2 = floor(dir * 58.0);
    vec3 local2 = fract(dir * 58.0) - 0.5;
    float rnd2 = hash31(cell2 + 17.9);
    if (rnd2 > 0.992) {
      float bright2 = smoothstep(0.18, 0.0, length(local2));
      vec3 tint2 = mix(vec3(1.0, 0.88, 0.72), vec3(0.72, 0.88, 1.0), hash31(cell2 + 3.2));
      col += tint2 * bright2 * 2.2;
    }
    return col;
  }

  // Exact equatorial accretion disk evaluator (zero stepping artifacts)
  vec4 evalDisk(vec3 hit, vec3 rayDir, float t) {
    float r = length(hit.xz);
    if (r < uDiskInner || r > uDiskOuter) return vec4(0.0);

    float normR = (r - uDiskInner) / (uDiskOuter - uDiskInner);
    float innerEdge = smoothstep(0.0, 0.08, normR);
    float outerEdge = pow(max(0.0, 1.0 - normR), 1.75);
    float envelope = innerEdge * outerEdge;

    float ang = atan(hit.z, hit.x);
    // Keplerian differential rotation + logarithmic spiral shear
    float omega = uSpin * (2.6 / pow(max(r, 1.2), 0.78));
    float swirl = ang + t * omega + 3.4 / (r * 0.48 + 0.45);

    // Periodic seamless polar coordinates for swirling plasma filaments
    vec2 polarA = vec2(cos(swirl), sin(swirl)) * (1.2 + normR * 3.8);
    vec2 polarB = vec2(cos(swirl * 2.0 - t * 0.5), sin(swirl * 2.0 - t * 0.5)) * (2.0 + normR * 4.5);

    float filaments = fbm2(polarA + vec2(r * 1.15 - t * 0.35, 0.0));
    float fineStreaks = fbm2(polarB + vec2(r * 2.4, -t * 0.6));
    float ringBands = 0.58 + 0.42 * sin(r * 4.6 - t * 1.8 + filaments * 3.8);

    float density = envelope * (0.38 + 0.82 * filaments) * (0.62 + 0.52 * ringBands);
    float hotArcs = smoothstep(0.54, 0.86, fineStreaks) * envelope;

    // Relativistic Doppler beaming (approaching side brighter & whiter, receding side deeper amber)
    vec3 tangent = normalize(vec3(-hit.z, 0.0, hit.x));
    float doppler = clamp(dot(tangent, -rayDir), -1.0, 1.0);
    float beaming = pow(1.0 + 0.58 * doppler, 2.1);

    vec3 hotWhite = vec3(1.0, 0.96, 0.86);
    vec3 brightAmber = vec3(1.0, 0.58, 0.16);
    vec3 deepRust = vec3(0.52, 0.11, 0.03);

    vec3 col = mix(hotWhite, brightAmber, smoothstep(0.0, 0.36, normR));
    col = mix(col, deepRust, smoothstep(0.32, 0.95, normR));
    col += vec3(1.0, 0.86, 0.58) * hotArcs * (1.0 - normR * 0.6) * 0.95;

    float alpha = clamp(density * 1.45 + hotArcs * 0.45, 0.0, 0.96);
    return vec4(col * (density * 1.45 + hotArcs * 0.85) * beaming, alpha);
  }

  vec3 acesTone(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec2 frag = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
    frag.x -= uOffsetX;

    float t = uTime;
    float yaw = 0.18 + sin(t * uOrbitSpeed) * 0.22 + uPointer.x * 0.18;
    float pitch = uCamTilt + cos(t * uOrbitSpeed * 0.8) * 0.055 + uPointer.y * 0.1;

    vec3 ro = vec3(
      sin(yaw) * cos(pitch),
      sin(pitch),
      cos(yaw) * cos(pitch)
    ) * uCamDist;

    vec3 forward = normalize(-ro);
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, forward);

    // Slight cinematic tilt of the accretion plane
    float roll = -0.17;
    vec3 r2 = right * cos(roll) - up * sin(roll);
    vec3 u2 = right * sin(roll) + up * cos(roll);

    vec3 rd = normalize(forward * 1.52 + frag.x * r2 + frag.y * u2);

    // Conserved specific angular momentum squared h^2 = |ro x rd|^2 for Schwarzschild geodesic
    vec3 hVec = cross(ro, rd);
    float h2 = dot(hVec, hVec);

    vec3 p = ro;
    vec3 v = rd;
    vec3 diskLight = vec3(0.0);
    float transmittance = 1.0;
    float minR = 100.0;
    bool captured = false;

    for (int i = 0; i < 64; i++) {
      float r = length(p);
      minR = min(minR, r);

      if (r < 1.05) {
        captured = true;
        break;
      }
      if (r > 28.0 && dot(p, v) > 0.0) {
        break;
      }

      // Smooth adaptive step: fine near the photon sphere (r ~ 1.5..4), larger in outer space
      float dt = clamp(r * 0.115, 0.09, 0.85);

      // Exact Schwarzschild null-geodesic acceleration: a = -1.5 * h^2 * p / r^5
      float r2Val = r * r;
      vec3 accel = -uGravity * h2 * p / (r2Val * r2Val * r);
      vec3 nextV = normalize(v + accel * dt);
      vec3 nextP = p + (v + nextV) * (0.5 * dt);

      // Exact equatorial plane intersection (front, lensed upper arch, and lensed lower arch)
      if (p.y * nextP.y <= 0.0) {
        float frac = abs(p.y) / max(abs(p.y) + abs(nextP.y), 0.00001);
        vec3 hit = mix(p, nextP, frac);
        vec4 sampleVal = evalDisk(hit, nextV, t);
        diskLight += sampleVal.rgb * transmittance;
        transmittance *= (1.0 - sampleVal.a * 0.72);
      }

      p = nextP;
      v = nextV;
    }

    // Razor-sharp glowing photon ring right outside the Schwarzschild shadow edge
    float photonRing = exp(-pow((minR - 1.56) * 6.8, 2.0));
    float innerHalo = exp(-pow((minR - 1.85) * 2.1, 2.0));
    vec3 ringGlow = vec3(1.0, 0.82, 0.46) * photonRing * (captured ? 0.42 : 1.18);
    ringGlow += vec3(0.85, 0.34, 0.08) * innerHalo * (captured ? 0.08 : 0.34);

    vec3 bg = captured ? vec3(0.0) : starfield(normalize(v));
    vec3 color = bg * transmittance + diskLight + ringGlow;

    color = acesTone(color * 1.18);
    color = pow(color, vec3(1.0 / 2.12));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const mesh = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
  })
);
scene.add(mesh);

const targetPointer = new THREE.Vector2(0, 0);
window.addEventListener('pointermove', (event) => {
  targetPointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  targetPointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
});

function resize() {
  const width = Math.max(1, Math.round(window.innerWidth * RENDER_SCALE));
  const height = Math.max(1, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(width, height, false);
  uniforms.uResolution.value.set(width, height);
}
window.addEventListener('resize', resize);
resize();

const startTime = performance.now();

function renderAt(now) {
  const t = (now - startTime) * 0.001 + 2.4;
  uniforms.uTime.value = t;
  uniforms.uPointer.value.lerp(targetPointer, 0.06);

  const deg = ((t * 32.0) % 360).toFixed(1).padStart(5, '0');
  const inc = ((CAMERA_TILT + Math.cos(t * ORBIT_SPEED * 0.8) * 0.055) * (180 / Math.PI)).toFixed(1);
  const flux = (1.76 + Math.sin(t * 1.5) * 0.16).toFixed(2);
  phaseEl.textContent = `PHASE ${deg}°`;
  incEl.textContent = `${inc}°`;
  fluxEl.textContent = `${flux} ×`;

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
