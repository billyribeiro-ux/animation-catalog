/**
 * Iridescent soap bubble shader.
 *
 * Renders a two-pass (back + front) translucent liquid sphere with harmonic surface-tension
 * wobble and domain-warped Marangoni film thickness advection. Optical path difference across
 * five wavelengths produces crisp thin-film interference bands blended with Fresnel softboxes.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FILM_IOR = 1.333; // refractive index of soap-water membrane
const THICKNESS_MIN = 260.0; // minimum film thickness in nanometres
const THICKNESS_MAX = 980.0; // maximum film thickness in nanometres
const SWIRL_SPEED = 0.55; // advection speed of thickness currents across the membrane
const WOBBLE_AMP = 0.085; // amplitude of low-frequency surface tension wobble
const IRIDESCENCE = 1.45; // saturation and strength of thin-film interference bands
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, stage.clientWidth / stage.clientHeight, 0.1, 40);
camera.position.set(0, 0.05, 5.9);

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uWobbleAmp;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  vec3 displace(vec3 p, float t) {
    vec3 dir = normalize(p);
    float w1 = sin(dir.x * 2.6 + t * 1.45) * cos(dir.y * 2.2 - t * 1.15);
    float w2 = sin(dir.z * 3.1 - t * 1.7 + dir.y * 1.8) * 0.55;
    float w3 = cos((dir.x - dir.z) * 2.0 + t * 1.05) * 0.45;
    float disp = (w1 + w2 + w3) * uWobbleAmp;
    return p * (1.0 + disp);
  }

  void main() {
    vec3 basePos = position;
    vec3 displaced = displace(basePos, uTime);

    // Recompute smooth normal via finite differences along an orthonormal tangent frame.
    vec3 nDir = normalize(basePos);
    vec3 upVec = abs(nDir.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 tangent = normalize(cross(upVec, nDir));
    vec3 bitangent = cross(nDir, tangent);

    float eps = 0.015;
    vec3 pT = displace(normalize(basePos + tangent * eps) * length(basePos), uTime);
    vec3 pB = displace(normalize(basePos + bitangent * eps) * length(basePos), uTime);
    vec3 calcNormal = normalize(cross(pT - displaced, pB - displaced));
    if (dot(calcNormal, nDir) < 0.0) calcNormal = -calcNormal;

    vLocalPos = normalize(basePos);
    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * calcNormal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uFilmIor;
  uniform float uThicknessMin;
  uniform float uThicknessMax;
  uniform float uSwirlSpeed;
  uniform float uIridescence;
  uniform float uBackPass;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  const float TWO_PI = 6.2831853;

  // Compact 3D value noise for continuous seamless swirling across the sphere.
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

    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float sum = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
      sum += amp * noise3(p);
      p = p * 2.05 + vec3(1.7, 9.2, 4.3);
      amp *= 0.5;
    }
    return sum;
  }

  // Thin-film Airy interference reflectance across five wavelengths mapped to vivid RGB.
  vec3 thinFilmColor(float thicknessNm, float cosThetaI, float nFilm) {
    float sin2T = (1.0 - cosThetaI * cosThetaI) / (nFilm * nFilm);
    float cosThetaT = sqrt(max(0.0, 1.0 - sin2T));
    float opd = 2.0 * nFilm * thicknessNm * cosThetaT;

    // Evaluate phase shift (+ half-wave flip at air->film boundary) at 5 visible wavelengths.
    float p650 = 0.5 - 0.5 * cos(TWO_PI * opd / 650.0);
    float p590 = 0.5 - 0.5 * cos(TWO_PI * opd / 590.0);
    float p530 = 0.5 - 0.5 * cos(TWO_PI * opd / 530.0);
    float p485 = 0.5 - 0.5 * cos(TWO_PI * opd / 485.0);
    float p440 = 0.5 - 0.5 * cos(TWO_PI * opd / 440.0);

    vec3 rgb;
    rgb.r = p650 * 0.72 + p590 * 0.36 + p440 * 0.16;
    rgb.g = p590 * 0.30 + p530 * 0.62 + p485 * 0.24;
    rgb.b = p485 * 0.34 + p440 * 0.82;
    return clamp(rgb, 0.0, 1.0);
  }

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;

    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    // Domain-warped swirling convection currents over the liquid dome.
    float t = uTime * uSwirlSpeed;
    vec3 q = vLocalPos * 2.1 + vec3(0.0, -t * 0.7, 0.0);
    vec3 warp = vec3(
      fbm3(q + vec3(0.0, 0.0, t * 0.45)),
      fbm3(q + vec3(4.1, 1.3, -t * 0.38)),
      fbm3(q + vec3(2.4, 7.2, t * 0.32))
    );
    float swirl = fbm3(vLocalPos * 2.6 + (warp - 0.5) * 2.4 + vec3(t * 0.28, -t * 0.52, 0.0));
    // Gravity drainage makes the top slightly thinner and the lower belly thicker.
    float drainage = clamp(0.5 - vLocalPos.y * 0.32, 0.0, 1.0);
    float thickNorm = clamp(swirl * 0.82 + drainage * 0.28, 0.0, 1.0);
    float thickness = mix(uThicknessMin, uThicknessMax, thickNorm);

    vec3 irid = thinFilmColor(thickness, ndotv, uFilmIor);

    // Schlick Fresnel curve tailored for an ultra-thin double-sided liquid soap film.
    float fresnel = 0.05 + 0.95 * pow(1.0 - ndotv, 2.7);

    // Curved studio softbox specular reflections.
    vec3 R = reflect(-V, N);
    vec3 keyDir = normalize(vec3(-0.55, 0.68, 0.48));
    vec3 fillDir = normalize(vec3(0.72, -0.25, 0.64));
    vec3 rimDir = normalize(vec3(0.15, 0.85, -0.50));

    // Soft rectangular window highlight.
    float keySpec = smoothstep(0.84, 0.97, dot(R, keyDir)) * 1.15
                  + pow(max(0.0, dot(R, keyDir)), 18.0) * 0.42;
    float fillSpec = pow(max(0.0, dot(R, fillDir)), 14.0) * 0.52;
    float rimSpec = pow(max(0.0, dot(R, rimDir)), 8.0) * 0.38;

    // Banded iridescent color boosts sharply near grazing edges and across swirling crests.
    vec3 filmBody = irid * (0.34 + 0.92 * fresnel) * uIridescence;
    vec3 speculars = vec3(1.0, 0.99, 0.98) * keySpec
                   + mix(vec3(0.82, 0.93, 1.0), irid, 0.45) * fillSpec
                   + mix(vec3(0.76, 0.84, 1.0), irid, 0.55) * rimSpec;

    vec3 col = filmBody + speculars;

    // Back-face pass renders softer internal bubble wall reflection; front pass is vivid & glossy.
    float alpha = clamp(0.11 + fresnel * 0.84 + keySpec * 0.48 + fillSpec * 0.25, 0.0, 0.96);
    if (uBackPass > 0.5) {
      col *= 0.46;
      alpha *= 0.42;
    }

    gl_FragColor = vec4(col, alpha);
  }
`;

function makeBubbleMaterial(isBack) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uWobbleAmp: { value: WOBBLE_AMP },
      uFilmIor: { value: FILM_IOR },
      uThicknessMin: { value: THICKNESS_MIN },
      uThicknessMax: { value: THICKNESS_MAX },
      uSwirlSpeed: { value: SWIRL_SPEED },
      uIridescence: { value: IRIDESCENCE },
      uBackPass: { value: isBack ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: isBack ? THREE.BackSide : THREE.FrontSide,
  });
}

const bubbleGroup = new THREE.Group();
bubbleGroup.position.set(0.86, 0.08, 0);
scene.add(bubbleGroup);

const heroGeo = new THREE.SphereGeometry(1.44, 84, 84);
const heroBackMat = makeBubbleMaterial(true);
const heroFrontMat = makeBubbleMaterial(false);
const heroBack = new THREE.Mesh(heroGeo, heroBackMat);
const heroFront = new THREE.Mesh(heroGeo, heroFrontMat);
heroBack.renderOrder = 1;
heroFront.renderOrder = 2;
bubbleGroup.add(heroBack, heroFront);

// Secondary floating satellite bubbles give optical depth and scale without crowding the copy.
const miniSpecs = [
  { pos: [-1.42, 1.08, -0.8], r: 0.34, speed: 0.8, phase: 0.6 },
  { pos: [2.42, -0.78, -0.6], r: 0.28, speed: 1.1, phase: 2.1 },
  { pos: [-0.28, -1.28, 0.55], r: 0.21, speed: 1.35, phase: 4.0 },
  { pos: [1.92, 1.25, -1.2], r: 0.24, speed: 0.95, phase: 5.2 },
];
const miniGeo = new THREE.SphereGeometry(1, 36, 36);
const minis = miniSpecs.map((spec) => {
  const mat = makeBubbleMaterial(false);
  mat.uniforms.uWobbleAmp.value = WOBBLE_AMP * 0.65;
  const mesh = new THREE.Mesh(miniGeo, mat);
  mesh.scale.setScalar(spec.r);
  mesh.position.set(...spec.pos);
  mesh.renderOrder = 3;
  scene.add(mesh);
  return { mesh, mat, spec };
});

const pointer = new THREE.Vector2(0, 0);
const pointerTarget = new THREE.Vector2(0, 0);
window.addEventListener('pointermove', (event) => {
  pointerTarget.x = (event.clientX / window.innerWidth - 0.5) * 2;
  pointerTarget.y = (0.5 - event.clientY / window.innerHeight) * 2;
});

function renderFrame(seconds) {
  pointer.lerp(pointerTarget, 0.06);

  heroBackMat.uniforms.uTime.value = seconds;
  heroFrontMat.uniforms.uTime.value = seconds;

  bubbleGroup.rotation.y = seconds * 0.28 + pointer.x * 0.35;
  bubbleGroup.rotation.x = Math.sin(seconds * 0.55) * 0.14 - pointer.y * 0.22;
  bubbleGroup.position.y = 0.06 + Math.sin(seconds * 1.15) * 0.12;

  for (let i = 0; i < minis.length; i++) {
    const { mesh, mat, spec } = minis[i];
    mat.uniforms.uTime.value = seconds * spec.speed + spec.phase;
    mesh.position.y = spec.pos[1] + Math.sin(seconds * spec.speed + spec.phase) * 0.22;
    mesh.position.x = spec.pos[0] + Math.cos(seconds * spec.speed * 0.7 + spec.phase) * 0.12;
    mesh.rotation.y = seconds * 0.4 + spec.phase;
  }

  renderer.render(scene, camera);
}

renderFrame(0);

const startMs = performance.now();
renderer.setAnimationLoop(() => {
  renderFrame((performance.now() - startMs) * 0.001);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
