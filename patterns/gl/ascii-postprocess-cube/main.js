/**
 * Rotating 3D geometric sculpture rendered through a real-time GLSL luminance-to-ASCII-glyph
 * post-processing pass.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 11.0; // pixel size of each ASCII glyph cell
const SPIN_SPEED = 0.72; // sculpture rotation speed
const GLYPH_RAMP = ' .:-=+*#%@'; // luminance ramp from dark to bright
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// Build a crisp 1D horizontal glyph atlas on an offscreen 2D canvas
function createGlyphAtlas(ramp) {
  const glyphPx = 32;
  const canvas = document.createElement('canvas');
  canvas.width = glyphPx * ramp.length;
  canvas.height = glyphPx;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(glyphPx * 0.82)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < ramp.length; i++) {
    ctx.fillText(ramp[i], i * glyphPx + glyphPx * 0.5, glyphPx * 0.54);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// 3D source scene rendered into a WebGLRenderTarget
const sourceScene = new THREE.Scene();
sourceScene.background = new THREE.Color('#000000');

const sourceCamera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
sourceCamera.position.set(0, 0, 6.2);

const sculpture = new THREE.Group();
const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.15 });
const outerCube = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.15, 2.15), mat);
const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.28, 24, 64), mat);
sculpture.add(outerCube, innerTorus);
sculpture.position.set(1.05, 0.05, 0);
sourceScene.add(sculpture);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
keyLight.position.set(4, 5, 5);
const fillLight = new THREE.DirectionalLight(0x88aa99, 0.65);
fillLight.position.set(-5, -3, 3);
sourceScene.add(keyLight, fillLight, new THREE.AmbientLight(0x222222));

let rt = new THREE.WebGLRenderTarget(renderer.domElement.width, renderer.domElement.height);

// Post-processing fullscreen quad
const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postUniforms = {
  tDiffuse: { value: rt.texture },
  tGlyphs: { value: createGlyphAtlas(GLYPH_RAMP) },
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uCellSize: { value: CELL_SIZE },
  uGlyphCount: { value: GLYPH_RAMP.length },
};

const postQuad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: postUniforms,
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform sampler2D tDiffuse;
      uniform sampler2D tGlyphs;
      uniform vec2 uResolution;
      uniform float uCellSize;
      uniform float uGlyphCount;

      void main() {
        vec2 cellCoord = floor(gl_FragCoord.xy / uCellSize);
        vec2 cellUv = fract(gl_FragCoord.xy / uCellSize);
        vec2 sampleUv = (cellCoord + 0.5) * uCellSize / uResolution;

        vec3 src = texture2D(tDiffuse, sampleUv).rgb;
        float luma = dot(src, vec3(0.299, 0.587, 0.114));
        float boosted = pow(clamp(luma * 1.15, 0.0, 1.0), 0.85);

        float glyphIdx = floor(boosted * (uGlyphCount - 0.001));
        vec2 atlasUv = vec2((glyphIdx + cellUv.x) / uGlyphCount, cellUv.y);
        float glyphMask = texture2D(tGlyphs, atlasUv).r;

        vec3 bgCol = vec3(0.025, 0.035, 0.028);
        vec3 phosphor = mix(vec3(0.18, 0.72, 0.34), vec3(0.84, 1.0, 0.78), boosted);
        vec3 col = mix(bgCol, phosphor, glyphMask * (0.25 + 0.85 * boosted));

        // Subtle CRT scanline texture
        col *= 0.94 + 0.06 * sin(gl_FragCoord.y * 1.5);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
postScene.add(postQuad);

function renderFrame(seconds) {
  sculpture.rotation.y = seconds * SPIN_SPEED;
  sculpture.rotation.x = seconds * SPIN_SPEED * 0.65 + 0.35;
  innerTorus.rotation.x = -seconds * SPIN_SPEED * 1.1;

  renderer.setRenderTarget(rt);
  renderer.render(sourceScene, sourceCamera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);
}

renderFrame(1.0);

const startTime = performance.now();
function loop(now) {
  renderFrame((now - startTime) / 1000 + 1.0);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  sourceCamera.aspect = window.innerWidth / window.innerHeight;
  sourceCamera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  rt.setSize(renderer.domElement.width, renderer.domElement.height);
  postUniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
