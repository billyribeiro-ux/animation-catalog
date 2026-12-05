/**
 * Corduroy rib fabric.
 *
 * The cushion is a squashed sphere whose wales are a sine height field running around its
 * u axis. The fragment shader tilts the normal along the u tangent by the field's analytic
 * slope and breaks the surface with a fibre hash, then lights the pile with a Kajiya-Kay
 * sheen whose tangent follows the ribs, so the highlight stretches lengthwise along each
 * wale. Scroll tilts the cushion while the key light drops flatter and swings across it;
 * the readout tracks the rake angle.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RIBS = 17; // wale count around the cushion
const RIB_RELIEF = 0.5; // how far each rib tilts the surface normal
const SHEEN_POWER = 30; // tightness of the anisotropic sheen along the ribs
const SCRUB = 0.9; // seconds the tilt lags behind the scroll
const TILT_FROM = [0.34, 0.52, 0.1]; // cushion euler tilt at the top of the page
const TILT_TO = [-0.44, -0.58, 0.16]; // cushion euler tilt at the bottom
const RAKE_ELEV = [0.4, 0.12]; // key light elevation start → end, radians
const RAKE_AZ = [0.95, -0.6]; // key light azimuth start → end, radians
// ---------------------------------------------------------------------------------------------

THREE.ColorManagement.enabled = false;

const lerp = (a, b, t) => a + (b - a) * t;
const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#17110b');

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.15, 6.3);
camera.lookAt(0.6, 1.4, 0);

const lightDir = new THREE.Vector3(1, 0.5, 1);
const shared = {
  uLightDir: { value: lightDir },
  uLightColor: { value: new THREE.Color('#ffd9a0') },
  uFog: { value: new THREE.Color('#17110b') },
  uFogDensity: { value: 0.045 },
};

const cushionMat = new THREE.ShaderMaterial({
  uniforms: {
    ...shared,
    uBase: { value: new THREE.Color('#c07d22') },
    uRibs: { value: RIBS },
    uRelief: { value: RIB_RELIEF },
    uSheenPower: { value: SHEEN_POWER },
  },
  vertexShader: `
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying vec3 vTanW;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vec3 tuO = cross(vec3(0.0, 1.0, 0.0), normal);
      float tl = length(tuO);
      tuO = tl > 0.0001 ? tuO / tl : vec3(1.0, 0.0, 0.0);
      mat3 m = mat3(modelMatrix);
      vTanW = normalize(m * tuO);
      vNormalW = normalize(m * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uLightDir;
    uniform vec3 uLightColor;
    uniform vec3 uBase;
    uniform vec3 uFog;
    uniform float uRibs;
    uniform float uRelief;
    uniform float uSheenPower;
    uniform float uFogDensity;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying vec3 vTanW;
    varying vec2 vUv;

    float fhash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

    void main() {
      float phase = vUv.x * uRibs * 6.2831853 + sin(vUv.y * 21.0) * 0.05;
      float slope = cos(phase);
      float wale = sin(phase);

      vec3 N0 = normalize(vNormalW);
      vec3 T = normalize(vTanW - N0 * dot(vTanW, N0));
      vec3 N = normalize(N0 + T * (slope * uRelief));

      float fib = fhash(floor(vUv * 560.0));
      N = normalize(N + (vec3(fib) - 0.5) * 0.06);

      vec3 L = normalize(uLightDir);
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 H = normalize(L + V);

      float ndl = max(dot(N, L), 0.0);
      float tdh = dot(T, H);
      float sinth = sqrt(max(0.001, 1.0 - tdh * tdh));
      float sheen = pow(sinth, uSheenPower) * (0.55 + 0.45 * max(dot(N0, L), 0.0));
      float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.10;
      float fres = pow(1.0 - max(dot(N0, V), 0.0), 3.5);

      vec3 albedo = uBase * (0.74 + 0.38 * wale + 0.10 * (fib - 0.5));
      vec3 col = albedo * (ndl * uLightColor * 0.95 + vec3(0.26, 0.22, 0.19));
      col += uLightColor * sheen * 0.42;
      col += uLightColor * spec;
      col += uBase * fres * vec3(0.30, 0.26, 0.20) * 0.55;

      float dist = length(cameraPosition - vWorld);
      float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
      gl_FragColor = vec4(mix(col, uFog, clamp(fogF, 0.0, 1.0)), 1.0);
    }
  `,
});

const floorMat = new THREE.ShaderMaterial({
  uniforms: {
    ...shared,
    uShadowPos: { value: new THREE.Vector2(0.85, 0) },
  },
  vertexShader: `
    varying vec3 vWorld;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uLightDir;
    uniform vec3 uLightColor;
    uniform vec3 uFog;
    uniform float uFogDensity;
    uniform vec2 uShadowPos;
    varying vec3 vWorld;
    void main() {
      vec3 L = normalize(uLightDir);
      float ndl = max(L.y, 0.0);
      float r = length(vWorld.xz - uShadowPos);
      float sh = exp(-pow(r / 2.3, 2.0)) * 0.62;
      vec3 albedo = vec3(0.115, 0.09, 0.068);
      vec3 col = albedo * (ndl * uLightColor * 0.85 + vec3(0.26, 0.23, 0.19));
      col *= 1.0 - sh;
      float dist = length(cameraPosition - vWorld);
      float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
      gl_FragColor = vec4(mix(col, uFog, clamp(fogF, 0.0, 1.0)), 1.0);
    }
  `,
});

// The scale is baked into the geometries so normals stay correct.
const cushionGeo = new THREE.SphereGeometry(1.5, 128, 80);
cushionGeo.applyMatrix4(new THREE.Matrix4().makeScale(1.22, 1, 0.58));
const cushion = new THREE.Mesh(cushionGeo, cushionMat);

const seamGeo = new THREE.TorusGeometry(1.51, 0.05, 14, 96);
const seamBake = new THREE.Matrix4().makeScale(1.22, 0.58, 1.0).multiply(
  new THREE.Matrix4().makeRotationX(Math.PI / 2)
);
seamGeo.applyMatrix4(seamBake);
const seam = new THREE.Mesh(seamGeo, new THREE.MeshStandardMaterial({ color: 0x8a5d1a, roughness: 0.8, metalness: 0 }));

const group = new THREE.Group();
group.add(cushion, seam);
group.position.set(0.85, 1.52, 0);
scene.add(group);

const floor = new THREE.Mesh(new THREE.CircleGeometry(34, 48), floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const dirLight = new THREE.DirectionalLight(0xffd9a0, 1.0);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0x4a3d2c, 0.7));

// Scroll drives one smoothed progress value; the render loop maps it to tilt and rake.
const state = { p: 0 };
gsap.to(state, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

renderer.setAnimationLoop(() => {
  const p = state.p;
  group.rotation.set(
    lerp(TILT_FROM[0], TILT_TO[0], p),
    lerp(TILT_FROM[1], TILT_TO[1], p),
    lerp(TILT_FROM[2], TILT_TO[2], p)
  );
  const elev = lerp(RAKE_ELEV[0], RAKE_ELEV[1], p);
  const az = lerp(RAKE_AZ[0], RAKE_AZ[1], p);
  lightDir.set(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az));
  dirLight.position.copy(lightDir).multiplyScalar(12);
  const deg = Math.round(elev * 180 / Math.PI);
  const azDeg = Math.round(az * 180 / Math.PI);
  readout.textContent = `${String(deg).padStart(2, '0')}° · az ${azDeg >= 0 ? '+' : ''}${azDeg}°`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
