/**
 * ASCII luma quantizer.
 *
 * A live 3D scene (knot, ring, lit floor) renders into a tiny render target — one texel per
 * character cell. A full-screen pass then reads that texel, maps its luminance to one of 23
 * glyphs from a canvas-built bitmap atlas, and draws the glyph at screen resolution, so the
 * moving light paints changing characters instead of pixels.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 8; // css pixels per character cell
const ATLAS_COLS = 8; // glyph atlas layout
const ATLAS_CELL = 16; // atlas texels per glyph (2x supersample of one cell)
const GLYPHS = " .:,;'!~-<>=+*?%#0@$&WM"; // dark to dense
const INK = '#aeb9c8'; // glyph body colour
const HOT = '#e8f8ff'; // colour of the brightest glyphs
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

// --- Bitmap glyph atlas ----------------------------------------------------------------------
const ATLAS_ROWS = Math.ceil(GLYPHS.length / ATLAS_COLS);
const atlas = document.createElement('canvas');
atlas.width = ATLAS_COLS * ATLAS_CELL;
atlas.height = ATLAS_ROWS * ATLAS_CELL;
const actx = atlas.getContext('2d');
actx.fillStyle = '#000';
actx.fillRect(0, 0, atlas.width, atlas.height);
actx.fillStyle = '#fff';
actx.font = `700 ${ATLAS_CELL - 3}px ui-monospace, SFMono-Regular, Menlo, monospace`;
actx.textAlign = 'center';
actx.textBaseline = 'middle';
[...GLYPHS].forEach((glyph, i) => {
  actx.fillText(
    glyph,
    (i % ATLAS_COLS) * ATLAS_CELL + ATLAS_CELL / 2,
    Math.floor(i / ATLAS_COLS) * ATLAS_CELL + ATLAS_CELL / 2 + 1,
  );
});
const atlasTex = new THREE.CanvasTexture(atlas);
atlasTex.flipY = false;
atlasTex.minFilter = THREE.LinearFilter;
atlasTex.magFilter = THREE.LinearFilter;
atlasTex.generateMipmaps = false;

// --- Renderer, live scene, low-res render target ---------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#12151d');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.2, 7.5);
camera.lookAt(0, 0.2, 0);

const material = new THREE.MeshStandardMaterial({ color: 0xb8c4d4, metalness: 0.25, roughness: 0.4 });
const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.55, 0.5, 160, 24), material);
knot.position.y = 0.3;
scene.add(knot);
const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.14, 12, 90), material);
ring.rotation.x = Math.PI / 2.3;
scene.add(ring);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60),
  new THREE.MeshStandardMaterial({ color: 0x161a24, roughness: 0.9 }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.3;
scene.add(floor);

const sun = new THREE.DirectionalLight(0xffffff, 3.2);
sun.position.set(4, 6, 3);
scene.add(sun);
const orbit = new THREE.PointLight(0x66aaff, 70, 30, 1.8);
scene.add(orbit);
scene.add(new THREE.AmbientLight(0xffffff, 0.3));

let cols = 1;
let rows = 1;
const rt = new THREE.WebGLRenderTarget(1, 1, {
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  generateMipmaps: false,
});

// --- Full-screen glyph pass ------------------------------------------------------------------
const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uScene: { value: rt.texture },
  uGlyphs: { value: atlasTex },
  uGrid: { value: new THREE.Vector2(1, 1) },
  uInk: { value: new THREE.Color(INK) },
  uHot: { value: new THREE.Color(HOT) },
};

const postMaterial = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uScene;
    uniform sampler2D uGlyphs;
    uniform vec2 uRes;
    uniform vec2 uGrid;
    uniform vec3 uInk;
    uniform vec3 uHot;

    const float CELL = ${CELL.toFixed(1)};
    const float ATLAS_COLS = ${ATLAS_COLS.toFixed(1)};
    const float ATLAS_ROWS = ${ATLAS_ROWS.toFixed(1)};
    const float NUM = ${GLYPHS.length.toFixed(1)};

    void main() {
      vec2 px = gl_FragCoord.xy;
      vec2 cell = floor(px / CELL);
      vec2 inCell = fract(px / CELL);

      float luma = texture2D(uScene, (cell + 0.5) / uGrid).r;
      luma = pow(clamp(luma, 0.0, 1.0), 0.62);   // lift midtones so the scene fills the ramp
      float g = clamp(floor(luma * NUM), 0.0, NUM - 1.0);
      vec2 gUv = (vec2(mod(g, ATLAS_COLS), floor(g / ATLAS_COLS)) + inCell)
        / vec2(ATLAS_COLS, ATLAS_ROWS);
      float glyph = texture2D(uGlyphs, gUv).r;

      vec3 ink = mix(uInk, uHot, smoothstep(0.55, 0.95, luma));
      vec3 col = ink * glyph * (0.75 + 0.9 * luma);
      col += uHot * glyph * smoothstep(0.8, 1.0, luma) * 0.6;
      col += vec3(0.018, 0.026, 0.036);   // faint phosphor floor so black never crushes

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
postQuad.frustumCulled = false;
postScene.add(postQuad);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  cols = Math.ceil(window.innerWidth / CELL);
  rows = Math.ceil(window.innerHeight / CELL);
  rt.setSize(cols, rows);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  uniforms.uGrid.value.set(cols, rows);
}
window.addEventListener('resize', resize);
resize();

const start = performance.now();
function frame(now) {
  const t = (now - start) / 1000;
  uniforms.uTime.value = t;
  knot.rotation.set(t * 0.18, t * 0.26, 0);
  ring.rotation.z = t * -0.14;
  orbit.position.set(Math.sin(t * 0.7) * 5, 2.2 + Math.sin(t * 0.5), Math.cos(t * 0.7) * 5);

  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);

  readout.textContent = `GRID ${cols}×${rows} · ${(cols * rows).toLocaleString('en-US')} CELLS · 23 GLYPHS`;
  requestAnimationFrame(frame);
}
renderer.setRenderTarget(rt);
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
renderer.setRenderTarget(null);
renderer.render(postScene, postCamera);
requestAnimationFrame(frame);
