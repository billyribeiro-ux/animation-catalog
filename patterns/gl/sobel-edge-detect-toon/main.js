/**
 * Sobel edge-detect toon pass. The scene renders with flat-shaded toon materials (four hard
 * luminance bands), then one ShaderPass runs a 3x3 Sobel over the luminance: silhouette and
 * band boundaries become ink — full weight for strong gradients, a hairline for soft ones —
 * over the untouched colour. The still life turns and the key light orbits, so the bands and
 * the drawn lines travel together.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const INK_STRONG = 0.3; // luminance gradient that draws a full-weight line
const INK_SOFT = 0.11; // gradient that draws a hairline
const LIGHT_ORBIT = 0.1; // radians per second of the key light
const TURN = 0.12; // radians per second the still life yaws
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe7d8');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

// Four-band ramp for every toon material.
const ramp = new THREE.DataTexture(new Uint8Array([70, 140, 205, 255]), 4, 1, THREE.RedFormat, THREE.UnsignedByteType);
ramp.minFilter = THREE.NearestFilter;
ramp.magFilter = THREE.NearestFilter;
ramp.generateMipmaps = false;
ramp.needsUpdate = true;
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: ramp });

// The still life, grouped so it can turn as one.
const group = new THREE.Group();
const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.5, 0.55, 140, 20), toon(0xd95f3b));
knot.position.y = 1.9;
group.add(knot);
const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.0, 40, 28), toon(0x3d6fb8));
sphere.position.set(-2.6, 1.0, -0.8);
group.add(sphere);
const cube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), toon(0x2f9e6e));
cube.position.set(2.4, 0.7, 0.6);
cube.rotation.y = 0.5;
group.add(cube);
const pebble = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), toon(0xe9b23c));
pebble.position.set(1.2, 0.55, 2.0);
group.add(pebble);

const table = new THREE.Mesh(new THREE.CircleGeometry(16, 64), toon(0xe3d8c4));
table.rotation.x = -Math.PI / 2;
scene.add(group, table);

const keyLight = new THREE.DirectionalLight(0xfff6e8, 2.6);
scene.add(keyLight);
scene.add(new THREE.AmbientLight(0xffffff, 0.55));

// The Sobel pass: luminance gradients to ink, straight over the graded frame.
const SobelShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uStrong: { value: INK_STRONG },
    uSoft: { value: INK_SOFT },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexel;
    uniform float uStrong;
    uniform float uSoft;
    varying vec2 vUv;
    float lumAt(vec2 uv) { return dot(texture2D(tDiffuse, uv).rgb, vec3(0.299, 0.587, 0.114)); }
    void main() {
      vec2 e = uTexel;
      float tl = lumAt(vUv + vec2(-e.x, e.y));
      float tc = lumAt(vUv + vec2(0.0, e.y));
      float tr = lumAt(vUv + vec2(e.x, e.y));
      float ml = lumAt(vUv + vec2(-e.x, 0.0));
      float mr = lumAt(vUv + vec2(e.x, 0.0));
      float bl = lumAt(vUv + vec2(-e.x, -e.y));
      float bc = lumAt(vUv + vec2(0.0, -e.y));
      float br = lumAt(vUv + vec2(e.x, -e.y));
      float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
      float gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
      float mag = length(vec2(gx, gy));
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float ink = smoothstep(uStrong, uStrong + 0.18, mag) + smoothstep(uSoft, uSoft + 0.12, mag) * 0.45;
      col = mix(col, vec3(0.16, 0.12, 0.09), clamp(ink, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());
const sobelPass = new ShaderPass(SobelShader);
composer.addPass(sobelPass);
composer.addPass(new FXAAPass());

const bufferSize = new THREE.Vector2();
const syncSizes = () => {
  renderer.getDrawingBufferSize(bufferSize);
  sobelPass.uniforms.uTexel.value.set(1 / bufferSize.x, 1 / bufferSize.y);
};
syncSizes();

function renderFrame(ms) {
  const t = ms / 1000;
  group.rotation.y = t * TURN;
  knot.rotation.y = t * 0.35;
  knot.rotation.x = Math.sin(t * 0.22) * 0.4;
  keyLight.position.set(Math.cos(t * LIGHT_ORBIT) * 6, 7, Math.sin(t * LIGHT_ORBIT) * 6);
  camera.position.set(Math.sin(t * 0.05) * 0.3, 2.6, 8.5);
  camera.lookAt(0, 1.4, 0);
  composer.render();
}

renderer.setAnimationLoop(renderFrame);
renderFrame(0); // one synchronous frame so the first capture never meets a blank canvas

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  syncSizes();
});
