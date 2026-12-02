/**
 * ASCII art post-processing of a 3D scene. The scene renders into the composer buffer; a
 * full-screen pass divides the frame into a character grid, samples the luminance at each
 * cell centre and prints the glyph that brightness earns, drawn from a ramp atlas painted
 * on a 2D canvas at startup. A chrome knot turning through an orbiting sun keeps the
 * luminance field moving, so the page re-types itself every frame.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const RAMP = ' `,.-:;~=+*x%#@W'; // glyphs ordered from dark to dense
const CELL = 10; // cell height in buffer pixels; smaller reads finer
const CHAR_ASPECT = 0.6; // monospace glyph width over height
const INK = '#8cf5b1'; // phosphor color
const BG = '#07100c';
const INK_FLOOR = 0.6; // dimmest glyph brightness, so shadow areas still print
const INK_GAIN = 0.85; // extra brightness per unit of luminance
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const cellsReadout = document.querySelector('[data-cells]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050b08');

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 1.6, 9.5);
camera.lookAt(0, 1.4, 0);

// The subject: a chrome knot with a bright sun circling behind it and a small wanderer.
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(2.1, 0.68, 220, 36),
  new THREE.MeshStandardMaterial({ color: 0xd9dee6, metalness: 0.6, roughness: 0.32 })
);
knot.position.y = 1.6;
scene.add(knot);

const sun = new THREE.Mesh(
  new THREE.SphereGeometry(1.5, 32, 24),
  new THREE.MeshBasicMaterial({ color: 0xf2fff6 })
);
scene.add(sun);

const orb = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0x58ffc8 })
);
scene.add(orb);

scene.add(new THREE.AmbientLight(0x24352b, 2.0));
const key = new THREE.DirectionalLight(0xffffff, 3.2);
key.position.set(4, 6, 6);
scene.add(key);
const fill = new THREE.PointLight(0x7dffb0, 26, 40, 2);
fill.position.set(-5, 3, 4);
scene.add(fill);

// Glyph atlas: the ramp painted white on transparent, one 64px cell per character.
const GLYPH = 64;
const atlas = document.createElement('canvas');
atlas.width = GLYPH * RAMP.length;
atlas.height = GLYPH;
const atlasCtx = atlas.getContext('2d');
atlasCtx.fillStyle = '#ffffff';
atlasCtx.textAlign = 'center';
atlasCtx.textBaseline = 'middle';
atlasCtx.font = `600 44px ui-monospace, Menlo, Consolas, monospace`;
[...RAMP].forEach((glyph, index) => {
  atlasCtx.fillText(glyph, index * GLYPH + GLYPH / 2, GLYPH / 2 + 3);
});
const glyphMap = new THREE.CanvasTexture(atlas);
glyphMap.minFilter = THREE.LinearFilter;
glyphMap.magFilter = THREE.LinearFilter;
glyphMap.generateMipmaps = false;

// The ASCII pass: one luminance sample per cell, one glyph from the ramp per cell.
const AsciiShader = {
  uniforms: {
    tDiffuse: { value: null },
    tMap: { value: glyphMap },
    uCells: { value: new THREE.Vector2(1, 1) },
    uRamp: { value: RAMP.length },
    uInk: { value: new THREE.Color(INK) },
    uBg: { value: new THREE.Color(BG) },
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
    uniform sampler2D tMap;
    uniform vec2 uCells;
    uniform float uRamp;
    uniform vec3 uInk;
    uniform vec3 uBg;
    varying vec2 vUv;
    float lum(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }
    void main() {
      vec2 cell = floor(vUv * uCells);
      float l = lum(texture2D(tDiffuse, (cell + 0.5) / uCells).rgb);
      l = pow(clamp(l, 0.0, 1.0), 0.6);
      float idx = floor(l * (uRamp - 1.0));
      vec2 local = fract(vUv * uCells);
      float glyph = texture2D(tMap, (vec2(idx, 0.0) + local) / vec2(uRamp, 1.0)).r;
      vec3 ink = uInk * (${INK_FLOOR} + ${INK_GAIN} * l);
      gl_FragColor = vec4(mix(uBg, ink, glyph), 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const asciiPass = new ShaderPass(AsciiShader);
composer.addPass(asciiPass);
composer.addPass(new OutputPass());

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer.setSize(width, height);
  const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
  const cellsX = Math.max(1, Math.floor(buffer.width / (CELL * CHAR_ASPECT)));
  const cellsY = Math.max(1, Math.floor(buffer.height / CELL));
  asciiPass.uniforms.uCells.value.set(cellsX, cellsY);
  cellsReadout.textContent = `${cellsX} × ${cellsY} cells`;
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  knot.rotation.y = t * 0.42;
  knot.rotation.x = Math.sin(t * 0.23) * 0.5;
  sun.position.set(
    Math.cos(t * 0.16) * 5.2,
    2.6 + Math.sin(t * 0.21) * 1.1,
    -3.2 + Math.sin(t * 0.16) * 5.2
  );
  orb.position.set(Math.sin(t * 0.8) * 4.4, 1.2 + Math.sin(t * 1.1) * 2.2, Math.cos(t * 0.63) * 3.6);
  composer.render();
});
