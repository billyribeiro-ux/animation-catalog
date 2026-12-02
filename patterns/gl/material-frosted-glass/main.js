/**
 * Frosted glass: two rounded slabs of a hand-rolled glass shader float in front of a backlit
 * print that fills the view. The shader refracts the backdrop through the slab's view-space
 * normal, blurs it across a Vogel disc of twelve taps, scatters the colour channels for a
 * frost shimmer, and milks the rim with a fresnel term. The slabs turn on a clock, so the
 * refracted image never sits still.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// --- Tunables ---------------------------------------------------------------------------------
const FROST = 0.013;    // blur radius in screen-uv units
const REFRACT = 0.09;   // how far the slab bends the backdrop
const CHROMA = 0.012;   // channel scatter for the frost shimmer
const SPIN = 0.26;      // radians per second on the main slab
const FOV = 42;
const BACKDROP = '/assets/abstract-05.jpg';
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#c9ced4');

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 6);

// The backdrop plane is sized to exactly cover the frustum at its depth, so screen uv maps
// one-to-one onto its texture uv and the glass shader can sample the print by screen uv.
const PLANE_Z = -4;
const loader = new THREE.TextureLoader();
const artTexture = loader.load(BACKDROP, () => {
  glassUniforms.uScene.value = artTexture;
});
const noiseTexture = loader.load('/assets/noise.png', () => {
  noiseTexture.wrapS = noiseTexture.wrapT = THREE.RepeatWrapping;
});
noiseTexture.wrapS = noiseTexture.wrapT = THREE.RepeatWrapping;

const backdropMaterial = new THREE.ShaderMaterial({
  uniforms: { uArt: { value: artTexture } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uArt;
    varying vec2 vUv;
    void main() {
      gl_FragColor = vec4(texture2D(uArt, vUv).rgb, 1.0);
    }
  `,
});
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), backdropMaterial);
backdrop.position.z = PLANE_Z;
scene.add(backdrop);

const fallback = new THREE.DataTexture(new Uint8Array([150, 155, 162, 255]), 1, 1);
fallback.needsUpdate = true;

const glassUniforms = {
  uScene: { value: fallback },
  uNoise: { value: noiseTexture },
  uRes: { value: new THREE.Vector2(1, 1) },
  uFrost: { value: FROST },
  uRefract: { value: REFRACT },
  uChroma: { value: CHROMA },
};
const glassMaterial = new THREE.ShaderMaterial({
  uniforms: glassUniforms,
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vView = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform sampler2D uScene;
    uniform sampler2D uNoise;
    uniform vec2 uRes;
    uniform float uFrost;
    uniform float uRefract;
    uniform float uChroma;
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      vec3 n = normalize(vNormal);
      vec3 v = normalize(vView);
      float ndv = clamp(dot(n, v), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 3.0);
      vec2 uv = gl_FragCoord.xy / uRes;
      vec2 bend = n.xy * uRefract * (0.4 + 0.6 * fres);
      float radius = uFrost * (1.0 + fres * 1.6);
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float ang = fi * 2.39996;
        float rad = sqrt((fi + 0.5) / 12.0);
        vec2 off = vec2(cos(ang), sin(ang)) * rad * radius;
        vec2 jitter = (texture2D(uNoise, uv * 5.0 + vec2(cos(ang), sin(ang)) * 2.7).rg - 0.5) * 0.012;
        sum += texture2D(uScene, uv + bend + off + jitter).rgb;
      }
      vec3 col = sum / 12.0;
      vec2 ca = n.xy * uChroma;
      col.r = texture2D(uScene, uv + bend + ca).r;
      col.b = texture2D(uScene, uv + bend - ca).b;
      col = mix(col, vec3(0.93, 0.95, 0.98), 0.1 + fres * 0.5);
      float spec = pow(max(dot(reflect(-v, n), normalize(vec3(0.35, 0.75, 0.5))), 0.0), 70.0);
      col += spec * 0.75;
      float sparkle = pow(texture2D(uNoise, uv * 7.0 + n.xy * 1.5).r, 3.0) * (0.12 + fres * 0.25);
      col += sparkle;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const slab = new THREE.Mesh(new RoundedBoxGeometry(2.7, 3.5, 0.55, 5, 0.2), glassMaterial);
slab.position.set(0.85, 0.15, 1.3);
scene.add(slab);
const pebble = new THREE.Mesh(new RoundedBoxGeometry(1.15, 1.15, 0.42, 4, 0.14), glassMaterial);
pebble.position.set(-1.85, -1.05, 0.7);
scene.add(pebble);

const bufferSize = new THREE.Vector2();
const layout = () => {
  renderer.getDrawingBufferSize(bufferSize);
  glassUniforms.uRes.value.copy(bufferSize);
  const dist = camera.position.z - PLANE_Z;
  const height = 2 * dist * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  backdrop.scale.set(height * camera.aspect, height, 1);
};
layout();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  slab.rotation.set(Math.sin(t * 0.24) * 0.22, t * SPIN, Math.sin(t * 0.19) * 0.05);
  slab.position.y = 0.15 + Math.sin(t * 0.5) * 0.08;
  pebble.rotation.set(Math.sin(t * 0.3 + 2) * 0.3, -t * 0.4, Math.sin(t * 0.21) * 0.1);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  layout();
});
