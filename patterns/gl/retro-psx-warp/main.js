/**
 * Retro PSX warp.
 *
 * Three shader tricks reproduce the PlayStation look. (1) Vertex jitter: clip-space x/y are
 * snapped to a coarse sub-pixel grid, so silhouettes wobble whenever the camera moves.
 * (2) Affine texture warp: the UV varying is premultiplied by clip.w in the vertex shader
 * and divided by an interpolated w in the fragment shader, which defeats the hardware's
 * perspective-correct interpolation and brings back the swimming texture warp.
 * (3) Colour is quantized through a 4x4 Bayer dither and the whole frame renders at a
 * fraction of the resolution, upscaled with hard pixels.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PIXEL_SCALE = 0.34; // internal render scale; CSS upscales with hard pixels
const JITTER_X = 100; // vertex snap grid across the screen
const JITTER_Y = 75; // vertex snap grid down the screen
const DITHER_LEVELS = 20; // colour steps per channel before dithering
const FOV = 55;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(PIXEL_SCALE);
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07060a');
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 60);

// A 64px checker with hard edges: the warp in the texture is unmistakable.
function makeChecker() {
  const s = 64;
  const cell = 8;
  const cv = document.createElement('canvas');
  cv.width = s;
  cv.height = s;
  const c = cv.getContext('2d');
  for (let y = 0; y < s / cell; y++) {
    for (let x = 0; x < s / cell; x++) {
      c.fillStyle = (x + y) % 2 ? '#7a7468' : '#635d51';
      c.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  c.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (let i = 0; i <= s / cell; i++) {
    c.fillRect(i * cell - 0.5, 0, 1, s);
    c.fillRect(0, i * cell - 0.5, s, 1);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const floorTex = makeChecker();
floorTex.repeat.set(11, 11);
const crateTex = floorTex.clone();
crateTex.repeat.set(2, 2);
crateTex.needsUpdate = true;
const pillarTex = floorTex.clone();
pillarTex.repeat.set(1, 3);
pillarTex.needsUpdate = true;

const torchPos = new THREE.Vector3(0, 1.55, 0.4);

const VERT = `
  uniform vec2 uJitter;
  varying vec3 vWorld;
  varying vec2 vUvA;
  varying float vW;
  varying float vDepth;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * world;
    vec4 clip = projectionMatrix * mv;
    clip.xy = floor(clip.xy / clip.w * uJitter + 0.5) / uJitter * clip.w;
    vWorld = world.xyz;
    vUvA = uv * clip.w;
    vW = clip.w;
    vDepth = -mv.z;
    gl_Position = clip;
  }
`;

const FRAG = `
  uniform sampler2D uMap;
  uniform float uUseMap;
  uniform vec3 uTint;
  uniform vec3 uFogColor;
  uniform vec2 uFogRange;
  uniform vec3 uTorchPos;
  uniform vec3 uTorchColor;
  uniform float uLevels;
  uniform float uEmissive;
  varying vec3 vWorld;
  varying vec2 vUvA;
  varying float vW;
  varying float vDepth;

  float bayer2(vec2 a) {
    a = floor(a);
    return fract(a.x / 2.0 + a.y * a.y * 0.75);
  }

  void main() {
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    vec3 base = uTint;
    if (uUseMap > 0.5) base = texture2D(uMap, vUvA / vW).rgb;
    vec3 lightDir = normalize(vec3(0.45, 0.85, 0.35));
    float lambert = max(dot(n, lightDir), 0.0);
    vec3 toTorch = uTorchPos - vWorld;
    float d = max(length(toTorch), 0.001);
    float torch = max(dot(n, toTorch / d), 0.0) * 6.0 / (1.0 + d * d * 0.35);
    vec3 col = base * (0.32 + 0.72 * lambert) + uTorchColor * torch + uTint * uEmissive;
    col = mix(col, uFogColor, smoothstep(uFogRange.x, uFogRange.y, vDepth));
    float bayer = (bayer2(0.5 * gl_FragCoord.xy) * 0.25 + bayer2(gl_FragCoord.xy)) * 0.8;
    col = floor(col * uLevels + bayer) / uLevels;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function makeMaterial(map, tint, emissive) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uUseMap: { value: map ? 1 : 0 },
      uTint: { value: new THREE.Color(tint) },
      uFogColor: { value: new THREE.Color('#07060a') },
      uFogRange: { value: new THREE.Vector2(9, 26) },
      uJitter: { value: new THREE.Vector2(JITTER_X, JITTER_Y) },
      uTorchPos: { value: torchPos },
      uTorchColor: { value: new THREE.Color('#ff9a3d') },
      uLevels: { value: DITHER_LEVELS },
      uEmissive: { value: emissive },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
}

const floorMat = makeMaterial(floorTex, '#ffffff', 0);
const crateMat = makeMaterial(crateTex, '#ffffff', 0);
const pillarMat = makeMaterial(pillarTex, '#ffffff', 0);
const gemMat = makeMaterial(null, '#e08a2d', 0.75);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 46, 16, 16), floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), gemMat);
gem.position.copy(torchPos);
scene.add(gem);

const crates = [
  { size: 1.8, pos: [1.9, 0.9, 1.6], rot: 0.4 },
  { size: 2.1, pos: [-2.2, 1.05, -1.6], rot: -0.3 },
  { size: 1.5, pos: [2.6, 0.75, -3.4], rot: 1.1 },
  { size: 1.8, pos: [-1.5, 0.9, 3.1], rot: 0.9 },
];
for (const { size, pos, rot } of crates) {
  const crate = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), crateMat);
  crate.position.set(...pos);
  crate.rotation.y = rot;
  scene.add(crate);
}

for (const [x, z] of [
  [-3.6, -5.5],
  [3.9, -4.6],
]) {
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.2, 1.1), pillarMat);
  pillar.position.set(x, 2.1, z);
  scene.add(pillar);
}

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  gem.rotation.y = t * 0.8;
  gem.rotation.x = Math.sin(t * 0.5) * 0.22;
  gem.position.y = 1.55 + Math.sin(t * 1.35) * 0.1;
  camera.position.set(Math.sin(t * 0.24) * 0.7, 2.15 + Math.sin(t * 0.4) * 0.1, 7.2);
  camera.lookAt(0, 1.2, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});
