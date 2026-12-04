/**
 * A 3D castle rendered through a low-res pixelated outline post-pass with ordered dithering.
 *
 * The scene renders once through a plain RenderPass, then one custom ShaderPost does all the
 * retro work in a single colour-only pass (no depth or half-float targets, which software
 * WebGL handles poorly): colour is sampled at the centre of each 7px cell so the image is
 * pixelated, a luminance gradient between neighbouring cells inks silhouettes and corners
 * like a sprite outline, and the result is quantised to a few levels per channel against a
 * Bayer 4x4 ordered-dither matrix built from the arithmetic form of Bayer 2x2.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const PIXEL_SIZE = 7; // screen pixels per rendered pixel
const EDGE_STRENGTH = 0.85; // opacity of the outline where luminance changes between cells
const DITHER_LEVELS = 8; // quantisation steps per colour channel
const ORBIT_SPEED = 0.12; // camera orbit speed, radians per second
const PIXEL_RATIO = 1; // the whole point is low resolution
// Palette for a warm, sprite-era afternoon
const PALETTE = {
  sky: '#ffdf9e',
  grass: '#8fbf6a',
  wall: '#d9cfc0',
  keep: '#e8e0d2',
  roof: '#d86a4a',
  stone: '#b3a894',
  gate: '#6e5644',
  flag: '#c24d21',
};
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const width = () => window.innerWidth;
const height = () => window.innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(PIXEL_RATIO);
renderer.setSize(width(), height());
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.sky);
scene.fog = new THREE.Fog(PALETTE.sky, 34, 70);

const camera = new THREE.PerspectiveCamera(40, width() / height(), 0.1, 120);

const wallMaterial = new THREE.MeshLambertMaterial({ color: PALETTE.wall });
const keepMaterial = new THREE.MeshLambertMaterial({ color: PALETTE.keep });
const roofMaterial = new THREE.MeshLambertMaterial({ color: PALETTE.roof });
const grassMaterial = new THREE.MeshLambertMaterial({ color: PALETTE.grass });
const stoneMaterial = new THREE.MeshLambertMaterial({ color: PALETTE.stone });
const gateMaterial = new THREE.MeshLambertMaterial({ color: PALETTE.gate });
const flagMaterial = new THREE.MeshLambertMaterial({ color: PALETTE.flag, side: THREE.DoubleSide });

const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), grassMaterial);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// The rocky base the castle stands on.
const rock = new THREE.Mesh(new THREE.BoxGeometry(11, 1.6, 9), stoneMaterial);
rock.position.y = 0.4;
scene.add(rock);

// Curtain walls with crenellations, one square ring.
const wallHeight = 2.4;
const ringHalf = 4.2;
[
  [0, ringHalf, ringHalf * 2 + 1.2, 0.7],
  [0, -ringHalf, ringHalf * 2 + 1.2, 0.7],
  [ringHalf, 0, 0.7, ringHalf * 2 + 1.2],
  [-ringHalf, 0, 0.7, ringHalf * 2 + 1.2],
].forEach(([x, z, w, d]) => {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallHeight, d), wallMaterial);
  wall.position.set(x, wallHeight / 2 + 0.8, z);
  scene.add(wall);
  // Merlons along the top of each wall.
  const horizontal = w > d;
  for (let step = -1.8; step <= 1.8; step += 0.9) {
    const merlon = new THREE.Mesh(
      new THREE.BoxGeometry(horizontal ? 0.42 : 0.7, 0.5, horizontal ? 0.7 : 0.42),
      wallMaterial
    );
    merlon.position.set(horizontal ? x + step : x, wallHeight + 1.05, horizontal ? z : z + step);
    scene.add(merlon);
  }
});

// Four corner towers with conical roofs.
[
  [ringHalf, ringHalf],
  [ringHalf, -ringHalf],
  [-ringHalf, ringHalf],
  [-ringHalf, -ringHalf],
].forEach(([x, z]) => {
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 4.4, 10), wallMaterial);
  tower.position.set(x, 3.0, z);
  scene.add(tower);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.0, 10), roofMaterial);
  roof.position.set(x, 6.2, z);
  scene.add(roof);
});

// The central keep, its taller watch tower and a waving flag.
const keep = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.6, 3.4), keepMaterial);
keep.position.y = 3.1;
scene.add(keep);
const watchtower = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 6.2, 10), keepMaterial);
watchtower.position.set(0, 5.4, 0);
scene.add(watchtower);
const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.4, 10), roofMaterial);
spire.position.y = 9.7;
scene.add(spire);
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), stoneMaterial);
pole.position.y = 11.5;
scene.add(pole);
const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.62), flagMaterial);
flag.position.set(0.6, 11.9, 0);
scene.add(flag);

// A gate slab on the south wall.
const gate = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.9, 0.24), gateMaterial);
gate.position.set(0, 1.75, ringHalf + 0.4);
scene.add(gate);

scene.add(new THREE.HemisphereLight(0xfff3d6, 0x6f9455, 1.15));
const sun = new THREE.DirectionalLight(0xffedc9, 1.5);
sun.position.set(10, 14, 6);
scene.add(sun);

// Pixelate, ink outlines, quantise against a Bayer 4x4 matrix — one colour-only pass.
const PixelDitherShader = {
  name: 'PixelDitherShader',
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(1, 1) },
    pixelSize: { value: PIXEL_SIZE },
    levels: { value: DITHER_LEVELS },
    edgeStrength: { value: EDGE_STRENGTH },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform float pixelSize;
    uniform float levels;
    uniform float edgeStrength;
    varying vec2 vUv;
    const vec3 LUMA_WEIGHTS = vec3( 0.299, 0.587, 0.114 );
    const vec3 INK = vec3( 0.14, 0.10, 0.07 );
    float bay2( vec2 p ) {
      return 2.0 * p.x + 3.0 * p.y - 4.0 * p.x * p.y;
    }
    void main() {
      vec2 cells = resolution / pixelSize;
      vec2 cell = floor( vUv * cells );
      vec2 centerUv = ( cell + 0.5 ) / cells;
      vec2 texel = 1.0 / cells;
      vec3 color = texture2D( tDiffuse, centerUv ).rgb;
      float l0 = dot( color, LUMA_WEIGHTS );
      float lx = dot( texture2D( tDiffuse, centerUv + vec2( texel.x, 0.0 ) ).rgb, LUMA_WEIGHTS );
      float lnx = dot( texture2D( tDiffuse, centerUv - vec2( texel.x, 0.0 ) ).rgb, LUMA_WEIGHTS );
      float ly = dot( texture2D( tDiffuse, centerUv + vec2( 0.0, texel.y ) ).rgb, LUMA_WEIGHTS );
      float lny = dot( texture2D( tDiffuse, centerUv - vec2( 0.0, texel.y ) ).rgb, LUMA_WEIGHTS );
      float edge = abs( lx + lnx + ly + lny - 4.0 * l0 );
      float ink = smoothstep( 0.16, 0.55, edge ) * edgeStrength;
      color = mix( color, INK, ink );
      float dither = ( 4.0 * bay2( floor( cell / 2.0 ) ) + bay2( mod( cell, 2.0 ) ) ) / 16.0 - 0.5;
      color = floor( color * levels + 0.5 + dither ) / levels;
      gl_FragColor = vec4( color, 1.0 );
    }`,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const pixelDitherPass = new ShaderPass(PixelDitherShader);
// VARIANT A: dither pass disabled
// composer.addPass(pixelDitherPass);
composer.addPass(new OutputPass());

function syncResolution() {
  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);
  pixelDitherPass.uniforms['resolution'].value.copy(size);
}

function update(t) {
  const angle = t * ORBIT_SPEED;
  camera.position.set(Math.sin(angle) * 16.5, 7.6 + Math.sin(t * 0.13) * 0.8, Math.cos(angle) * 16.5);
  camera.lookAt(0, 3.4, 0);
  flag.rotation.y = Math.sin(t * 5.2) * 0.35;
}

syncResolution();
// Render one frame synchronously so the first capture never lands on a blank compile.
update(0);
composer.render();

renderer.setAnimationLoop((ms) => {
  update(ms / 1000);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = width() / height();
  camera.updateProjectionMatrix();
  renderer.setSize(width(), height());
  composer.setSize(width(), height());
  syncResolution();
});
