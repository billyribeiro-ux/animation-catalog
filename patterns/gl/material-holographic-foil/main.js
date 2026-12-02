/**
 * Holographic foil. A dark nickel base carries an iridescence layer whose colour comes from
 * a cosine palette keyed to the fresnel angle plus a fixed band across the surface, so the
 * rainbow streaks sweep as the knot turns. Micro-facet glints sparkle where the angle lands.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FRESNEL_GAIN = 1.25; // how strongly the viewing angle drives the spectrum
const BAND_GAIN = 0.65; // strength of the fixed band that streaks the foil
const SPECTRUM_DRIFT = 0.035; // slow palette drift so the foil never sits still
const GLINT_DENSITY = 0.9975; // fraction of micro-facets that stay dark
const SPIN = 0.3; // radians per second the knot turns around Y
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0c11');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 4.8);

const uniforms = {
  uTime: { value: 0 },
  uFresnelGain: { value: FRESNEL_GAIN },
  uBandGain: { value: BAND_GAIN },
  uDrift: { value: SPECTRUM_DRIFT },
  uGlint: { value: GLINT_DENSITY },
};

const foilMaterial = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying vec3 vObj;
    void main(){
      vNormal = normalize(mat3(modelMatrix) * normal);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      vObj = position;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uFresnelGain;
    uniform float uBandGain;
    uniform float uDrift;
    uniform float uGlint;
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying vec3 vObj;
    float hash(vec3 p){
      p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    vec3 pal(float t){
      return vec3(0.55, 0.47, 0.55)
        + vec3(0.45, 0.42, 0.45) * cos(6.28318 * (vec3(1.0, 1.0, 0.95) * t + vec3(0.0, 0.16, 0.4)));
    }
    void main(){
      vec3 N = normalize(vNormal);
      vec3 V = normalize(cameraPosition - vWorld);
      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 1.6);
      float band = 0.5 + 0.5 * dot(N, normalize(vec3(0.25, 0.9, 0.2)));
      float t = fres * uFresnelGain + band * uBandGain + uTime * uDrift;
      vec3 irid = pal(t);
      vec3 L = normalize(vec3(0.5, 0.9, 0.55));
      float lambert = clamp(dot(N, L), 0.0, 1.0);
      vec3 base = vec3(0.05, 0.047, 0.058) * (0.35 + 0.75 * lambert);
      vec3 col = base + irid * irid * (0.3 + fres * 1.5);
      col += vec3(1.0) * pow(clamp(dot(reflect(-L, N), V), 0.0, 1.0), 70.0) * 0.85;
      float cell = hash(floor(N * 150.0));
      col += step(uGlint, cell) * (0.4 + fres * 2.2) * vec3(1.0, 0.93, 0.82);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.02, 0.36, 240, 36), foilMaterial);
knot.position.y = 0.5;
scene.add(knot);

// A soft violet glow far behind the knot so the silhouette separates from the black.
const glowCanvas = document.createElement('canvas');
glowCanvas.width = glowCanvas.height = 256;
const g = glowCanvas.getContext('2d');
const grad = g.createRadialGradient(128, 128, 8, 128, 128, 128);
grad.addColorStop(0, 'rgba(124, 74, 170, 0.5)');
grad.addColorStop(1, 'rgba(124, 74, 170, 0)');
g.fillStyle = grad;
g.fillRect(0, 0, 256, 256);
const glow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: new THREE.CanvasTexture(glowCanvas),
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
glow.scale.set(8.5, 8.5, 1);
glow.position.set(0, 0.5, -2.4);
scene.add(glow);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  knot.rotation.y = t * SPIN;
  knot.rotation.x = Math.sin(t * 0.21) * 0.55;
  knot.rotation.z = Math.sin(t * 0.17) * 0.2;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
