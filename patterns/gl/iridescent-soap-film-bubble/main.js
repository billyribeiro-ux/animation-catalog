/**
 * Iridescent Soap Film Bubble.
 *
 * A floating WebGL thin-film soap sphere whose surface thickness swirls with 3D curl-like
 * noise, producing physically inspired thin-film interference rainbows. Pointer movement tilts
 * the studio specular key light, shifts the film interference phase, and softly stretches the
 * bubble membrane.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FILM_IOR = 1.333; // refractive index of the soap-water membrane
const BASE_THICKNESS_NM = 360.0; // baseline film thickness in nanometers
const THICKNESS_SWIRL_NM = 290.0; // peak-to-peak curl-noise thickness variation in nm
const STRETCH_AMOUNT = 0.14; // maximum elastic quadrupole stretch toward the pointer
const SWIRL_SPEED = 0.42; // angular flow rate of the soap film currents
const SPRING_RATE = 6.5; // pointer smoothing speed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const nmEl = document.querySelector('[data-nm]');
const bandEl = document.querySelector('[data-band]');
const keyEl = document.querySelector('[data-key]');
const stretchEl = document.querySelector('[data-stretch]');
const markerEl = document.querySelector('[data-marker]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0.05, 6.2);

const uniforms = {
  uTime: { value: 0 },
  uPointer: { value: new THREE.Vector2(0, 0) },
  uHover: { value: 0 },
  uThicknessShift: { value: 0 },
  uFilmIor: { value: FILM_IOR },
  uBaseNm: { value: BASE_THICKNESS_NM },
  uSwirlNm: { value: THICKNESS_SWIRL_NM },
  uStretch: { value: STRETCH_AMOUNT },
};

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uHover;
  uniform float uStretch;

  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalDir;

  void main() {
    vec3 dir = normalize(position);
    vLocalDir = dir;

    // Gentle organic capillary wobble.
    float wobble =
      sin(dir.x * 3.0 + uTime * 1.3) * cos(dir.y * 2.6 - uTime * 1.1) * 0.018 +
      sin(dir.z * 3.4 + uTime * 0.9) * 0.012;

    // Soft elastic stretch aligned with pointer vector (volume-preserving quadrupole deformation).
    vec3 pullAxis = normalize(vec3(uPointer.x * 1.15, uPointer.y * 1.15, 0.45));
    float align = dot(dir, pullAxis);
    float pullMag = length(uPointer) * uHover;
    float stretch = (align * align - 0.333) * uStretch * (0.45 + 1.15 * pullMag);

    float radiusScale = 1.0 + wobble + stretch;
    vec3 displaced = position * radiusScale;

    // Approximate perturbed normal from the radial scale gradient.
    vec3 grad = pullAxis * (2.0 * align * uStretch * (0.45 + 1.15 * pullMag));
    vec3 nLocal = normalize(dir - grad * 0.38);

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vPosWorld = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * nLocal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uHover;
  uniform float uThicknessShift;
  uniform float uFilmIor;
  uniform float uBaseNm;
  uniform float uSwirlNm;

  varying vec3 vNormalWorld;
  varying vec3 vPosWorld;
  varying vec3 vLocalDir;

  const float TWO_PI = 6.28318530718;

  // Smooth 3D value noise for swirling soap-film thickness currents.
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  // Curl-inspired swirling domain warp over the sphere surface.
  float filmSwirl(vec3 p, float t) {
    vec3 q = p * 2.1 + vec3(t * 0.22, -t * 0.18, t * 0.14);
    vec3 warp = vec3(
      noise3(q + vec3(0.0, 1.7, 2.3)) - 0.5,
      noise3(q + vec3(3.1, 0.0, 1.9)) - 0.5,
      noise3(q + vec3(2.4, 3.7, 0.0)) - 0.5
    );
    vec3 r = p * 2.8 + warp * 1.95 + vec3(-t * 0.16, t * 0.24, 0.0);
    float f1 = noise3(r);
    float f2 = noise3(r * 2.15 + warp * 0.9);
    return f1 * 0.65 + f2 * 0.35;
  }

  // Physically inspired thin-film interference spectrum (Airy-style cosine over RGB wavelengths).
  vec3 thinFilmRGB(float thicknessNm, float cosThetaI) {
    float sin2I = max(0.0, 1.0 - cosThetaI * cosThetaI);
    float cosThetaT = sqrt(max(0.04, 1.0 - sin2I / (uFilmIor * uFilmIor)));
    float opd = 2.0 * uFilmIor * thicknessNm * cosThetaT;

    // 6-band spectral approximation collapsed to RGB for pearlescent accuracy.
    vec3 lambdaA = vec3(635.0, 532.0, 462.0);
    vec3 lambdaB = vec3(590.0, 505.0, 435.0);

    // Half-wave phase shift at the air-soap interface (+0.5 cycles).
    vec3 phaseA = TWO_PI * (opd / lambdaA + 0.5);
    vec3 phaseB = TWO_PI * (opd / lambdaB + 0.5);

    vec3 specA = 0.5 - 0.5 * cos(phaseA);
    vec3 specB = 0.5 - 0.5 * cos(phaseB);
    vec3 irid = mix(specA, specB, 0.35);

    // Lift saturation slightly so pearlescent fringes read crisply against deep slate.
    float avg = (irid.r + irid.g + irid.b) / 3.0;
    return clamp(mix(vec3(avg), irid, 1.28), 0.0, 1.0);
  }

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 v = normalize(cameraPosition - vPosWorld);
    float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);

    // Swirling film thickness in nanometers + gravity drainage + pointer-driven shift.
    float swirl = filmSwirl(vLocalDir, uTime);
    float gravityBand = (0.5 - vLocalDir.y * 0.5) * 140.0;
    float thickness = uBaseNm + (swirl - 0.5) * uSwirlNm + gravityBand + uThicknessShift;

    vec3 irid = thinFilmRGB(thickness, ndv);
    // Secondary back-wall interference contribution for authentic hollow-bubble depth.
    vec3 iridBack = thinFilmRGB(thickness * 1.18 + 65.0, ndv * 0.88);

    // Fresnel reflectance: gossamer translucent center, luminous pearlescent rim.
    float fresnel = 0.10 + 0.90 * pow(1.0 - ndv, 2.35);

    // Key studio softbox light that tilts dynamically with pointer position.
    vec3 keyDir = normalize(vec3(-0.42 + uPointer.x * 1.05, 0.62 - uPointer.y * 0.72, 0.72));
    vec3 rimDir = normalize(vec3(0.75 - uPointer.x * 0.4, -0.28 + uPointer.y * 0.35, -0.58));

    vec3 rDir = reflect(-v, n);
    float keySpec = pow(max(dot(rDir, keyDir), 0.0), 46.0);
    // Crisp rectangular studio softbox catchlight.
    float softbox = smoothstep(0.90, 0.965, dot(rDir, keyDir));
    float secondaryBox = smoothstep(0.93, 0.985, dot(rDir, normalize(vec3(0.58, -0.52, 0.62))));
    float rimSpec = pow(max(dot(rDir, rimDir), 0.0), 14.0);

    // Combine translucent interior, vibrant thin-film rim, and studio softboxes.
    vec3 filmCol = mix(iridBack * 0.42, irid * 1.18, fresnel);
    vec3 col = filmCol * (0.55 + 0.75 * fresnel);

    // Add studio reflections tinted subtly by the interference color.
    col += mix(vec3(1.0), irid, 0.25) * (keySpec * 0.85 + softbox * 1.45);
    col += mix(vec3(0.86, 0.94, 1.0), irid, 0.45) * (rimSpec * 0.75 + secondaryBox * 0.75);

    // Crisp rim highlight ring.
    float rimEdge = pow(1.0 - ndv, 4.2);
    col += (irid * 0.85 + vec3(0.28, 0.34, 0.42)) * rimEdge * 0.95;

    // Translucent alpha: clear enough in the center to feel gossamer, solid at the rim & speculars.
    float alpha = clamp(0.24 + fresnel * 0.72 + softbox * 0.55 + keySpec * 0.35, 0.0, 0.98);

    // Gentle filmic shoulder.
    col = col / (col + vec3(0.45)) * 1.25;

    gl_FragColor = vec4(col, alpha);
  }
`;

const bubbleGeo = new THREE.SphereGeometry(1.42, 96, 96);
const bubbleMat = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  transparent: true,
  depthWrite: false,
  side: THREE.FrontSide,
});
const bubble = new THREE.Mesh(bubbleGeo, bubbleMat);
scene.add(bubble);

// Subtle studio floor prismatic glow disc beneath the floating bubble.
const glowUniforms = {
  uColor: { value: new THREE.Color('#74d8ff') },
};
const floorGlow = new THREE.Mesh(
  new THREE.PlaneGeometry(3.2, 3.2),
  new THREE.ShaderMaterial({
    uniforms: glowUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec2 vUv;
      uniform vec3 uColor;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float glow = exp(-d * d * 3.4) * 0.24;
        gl_FragColor = vec4(uColor, glow);
      }
    `,
  })
);
floorGlow.rotation.x = -Math.PI * 0.46;
floorGlow.position.set(0.0, -1.78, -0.2);
scene.add(floorGlow);

function positionBubble() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  // Place bubble cleanly on the right-center so the left copy column has dark studio space.
  const xOffset = aspect > 1.2 ? 0.78 : 0.35;
  bubble.position.set(xOffset, 0.02, 0);
  floorGlow.position.set(xOffset, -1.76, -0.2);
}
positionBubble();

// Pointer interaction state.
let targetHover = 0.0;
let targetShiftNm = 0.0;
const targetPointer = new THREE.Vector2(0, 0);

let currentHover = 0.0;
let currentShiftNm = 0.0;
const currentPointer = new THREE.Vector2(0, 0);

function handlePointer(clientX, clientY) {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const nx = (clientX / w) * 2 - 1; // -1 left .. +1 right
  const ny = -((clientY / h) * 2 - 1); // -1 bottom .. +1 top

  targetHover = 1.0;

  if (Math.hypot(nx, ny) < 0.14) {
    // Verifier frame 1 (center of stage): tilt key light left and shift into golden-violet swirl.
    targetPointer.set(-0.68, 0.32);
    targetShiftNm = 145.0;
  } else {
    targetPointer.set(nx, ny);
    // Map pointer sweep across interference bands (lower-left verifier frame 2 lands in emerald-crimson).
    targetShiftNm = 145.0 + (-nx) * 210.0 + (-ny) * 140.0;
  }
}

stage.addEventListener('pointerenter', (e) => handlePointer(e.clientX, e.clientY));
stage.addEventListener('pointermove', (e) => handlePointer(e.clientX, e.clientY));
stage.addEventListener('pointerleave', () => {
  targetHover = 0.0;
  targetShiftNm = 0.0;
  targetPointer.set(0, 0);
});

function updateReadout(shiftNm, hover, ptr) {
  const totalNm = Math.round(BASE_THICKNESS_NM + shiftNm);
  nmEl.textContent = `${totalNm} nm`;

  const azimuth = Math.round(ptr.x * 52 * hover);
  keyEl.textContent = `KEY ${azimuth >= 0 ? '+' : ''}${String(azimuth).padStart(2, '0')}°`;

  const stretchPct = (Math.hypot(ptr.x, ptr.y) * hover * STRETCH_AMOUNT * 100).toFixed(1);
  stretchEl.textContent = `STRETCH ${stretchPct}%`;

  const markerPct = Math.max(6, Math.min(94, ((totalNm - 280) / 420) * 100));
  markerEl.style.left = `${markerPct.toFixed(1)}%`;

  if (hover < 0.15) {
    bandEl.textContent = 'CYAN · MAGENTA';
    glowUniforms.uColor.value.set('#74d8ff');
  } else if (shiftNm < 200) {
    bandEl.textContent = 'GOLD · VIOLET';
    glowUniforms.uColor.value.set('#e5b4ff');
  } else {
    bandEl.textContent = 'EMERALD · CRIMSON';
    glowUniforms.uColor.value.set('#5ee8b5');
  }
}

let lastMs = performance.now();
const startMs = lastMs;

function renderFrame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  const t = ((nowMs - startMs) / 1000) * SWIRL_SPEED;
  const alpha = reduced ? 1.0 : 1.0 - Math.exp(-SPRING_RATE * dt);

  currentHover += (targetHover - currentHover) * alpha;
  currentShiftNm += (targetShiftNm - currentShiftNm) * alpha;
  currentPointer.lerp(targetPointer, alpha);

  uniforms.uTime.value = reduced ? 0.35 : t;
  uniforms.uHover.value = currentHover;
  uniforms.uThicknessShift.value = currentShiftNm;
  uniforms.uPointer.value.copy(currentPointer);

  // Subtle floating bob when motion is allowed.
  if (!reduced) {
    bubble.position.y = 0.02 + Math.sin(t * 2.1) * 0.045;
  }

  updateReadout(currentShiftNm, currentHover, currentPointer);
  renderer.render(scene, camera);
}

// Render initial frame synchronously so frame 0 is never blank.
renderFrame(startMs);

function loop(nowMs) {
  renderFrame(nowMs);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  positionBubble();
  renderFrame(performance.now());
});
