/**
 * Thin-film iridescence. The knot's colour is an interference palette — a cosine spectrum
 * whose phase is film thickness. Thickness grows toward grazing angles and drifts on a slow
 * sine, so the rotating knot keeps sweeping rainbows across its surface. A warm key and a
 * cool backlight shape it; everything else stays dark so the film is the only colour.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FILM_BASE = 0.62; // mean film thickness feeding the interference phase
const FILM_AMPLITUDE = 0.42; // thickness swing across angles and the drift cycle
const DRIFT_SPEED = 0.4; // radians per second of the global thickness drift
const FREQUENCY = 17.0; // interference order; higher packs more rainbow bands
const SPIN_Y = 0.33; // radians per second around the vertical axis
const SPIN_X = 0.21; // radians per second of the tilt wobble
const SPEC_POWER = 80.0; // tightness of the key-light highlight
const READOUT_BASE_NM = 410; // what the film readout shows at phase zero
const READOUT_AMPLITUDE_NM = 140;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const filmEl = document.querySelector('[data-film]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0705');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0.35, 0.1, 5.4);

// The film: an opaque knot whose colour is pure interference.
const knotUniforms = {
  uTime: { value: 0 },
  uFilmBase: { value: FILM_BASE },
  uFilmAmplitude: { value: FILM_AMPLITUDE },
  uDriftSpeed: { value: DRIFT_SPEED },
  uFrequency: { value: FREQUENCY },
  uSpecPower: { value: SPEC_POWER },
};
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.15, 0.4, 260, 40),
  new THREE.ShaderMaterial({
    uniforms: knotUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vObj;
      void main() {
        vObj = normalize(position);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFilmBase;
      uniform float uFilmAmplitude;
      uniform float uDriftSpeed;
      uniform float uFrequency;
      uniform float uSpecPower;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vObj;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vView);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 2.0);

        // Thin film: optical thickness grows toward grazing angles and drifts over time.
        float thickness = uFilmBase
          + uFilmAmplitude * 0.6 * sin(uTime * uDriftSpeed + vObj.x * 1.7 + vObj.y * 2.3)
          + uFilmAmplitude * 0.4 * (1.0 - ndv);
        vec3 irid = 0.5 + 0.5 * cos(uFrequency * thickness * vec3(1.0, 0.86, 0.71) + vObj.z * 2.2);
        vec3 iridCool = 0.5 + 0.5 * cos(uFrequency * thickness * vec3(0.9, 1.0, 0.82) + vObj.z * 2.2 + 2.1);

        vec3 L1 = normalize(vec3(0.55, 0.75, 0.55));
        vec3 L2 = normalize(vec3(-0.5, -0.1, -0.85));
        float diff1 = max(dot(N, L1), 0.0);
        float diff2 = max(dot(N, L2), 0.0);
        float spec = pow(max(dot(reflect(-L1, N), V), 0.0), uSpecPower);

        vec3 col = irid * (0.14 + 0.86 * diff1)
                 + iridCool * diff2 * 0.5
                 + irid * fres * 0.75
                 + vec3(1.0, 0.95, 0.9) * spec * 0.85;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
knot.position.set(0.85, 0.05, 0);
scene.add(knot);

// A warm ember of light behind the knot gives the dark side something to breathe against.
const ember = new THREE.Mesh(
  new THREE.PlaneGeometry(9, 9),
  new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float fall = exp(-r * r * 3.6);
        vec3 col = vec3(0.62, 0.28, 0.09);
        float a = fall * 0.2;
        gl_FragColor = vec4(col * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
ember.position.set(0.85, 0.05, -2.6);
scene.add(ember);

renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  knotUniforms.uTime.value = t;
  knot.rotation.y = t * SPIN_Y;
  knot.rotation.x = Math.sin(t * SPIN_X) * 0.35;
  filmEl.textContent = String(Math.round(READOUT_BASE_NM + READOUT_AMPLITUDE_NM * Math.sin(t * DRIFT_SPEED)));
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
