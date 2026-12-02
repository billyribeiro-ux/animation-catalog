/**
 * Glyphs raining down in 3D.
 *
 * One InstancedBufferGeometry of quads — one quad per glyph slot. Each slot knows its
 * stream's seed, speed, trail length and its position inside the trail; the vertex shader
 * derives the falling head position from uTime alone, re-rolls the atlas cell several times
 * a second, and fades the trail from a white-hot head through green to nothing, with a
 * depth fade for the far layers. The whole rain is a single draw call and runs entirely on
 * wall-clock time, so it keeps moving at any frame rate.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STREAMS = 68; // falling glyph streams
const STEP = 1.05; // vertical spacing between glyphs in one stream
const GLYPH_SIZE = 0.92; // world size of one glyph quad
const ROLL_RATE = 9; // times per second a glyph re-rolls its character
const SPEED_MIN = 5;
const SPEED_MAX = 13;
const LEN_MIN = 8; // shortest trail, in glyphs
const LEN_MAX = 22; // longest trail
const WRAP_LOW = -26; // streams wrap below this height
const WRAP_SPAN = 56; // height band a stream cycles over
const TRAIL_COLOR = '#0f7a38';
const HEAD_COLOR = '#eafff2';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(hero.clientWidth, hero.clientHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, hero.clientWidth / hero.clientHeight, 0.1, 200);
camera.position.set(0, 3, 26);
camera.lookAt(0, 2.5, 0);

// 64 glyphs on an 8x8 atlas: half-width katakana, digits and a few marks.
const GLYPHS = [...'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:・.=*+-<>'].slice(0, 64);
const ATLAS = 8;
function glyphAtlas() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 1024);
  g.font = '600 88px "Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  GLYPHS.forEach((ch, i) => {
    const x = (i % ATLAS) * 128 + 64;
    const y = Math.floor(i / ATLAS) * 128 + 68;
    g.fillText(ch, x, y);
  });
  return c;
}
const atlas = new THREE.CanvasTexture(glyphAtlas());
atlas.colorSpace = THREE.SRGBColorSpace;
atlas.minFilter = THREE.LinearMipmapLinearFilter;

let seed = 97;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const quad = new THREE.PlaneGeometry(1, 1);
const geo = new THREE.InstancedBufferGeometry();
geo.index = quad.index;
geo.setAttribute('position', quad.attributes.position);
geo.setAttribute('uv', quad.attributes.uv);
const offsets = [];
const data = [];
for (let s = 0; s < STREAMS; s++) {
  const col = s % 22;
  const x = (col - 10.5) * 2.4 + (random() - 0.5) * 1.2;
  const z = 2 - random() * 32;
  const speed = SPEED_MIN + random() * (SPEED_MAX - SPEED_MIN);
  const len = Math.round(LEN_MIN + random() * (LEN_MAX - LEN_MIN));
  const s0 = random();
  for (let k = 0; k < len; k++) {
    offsets.push(x, 0, z);
    data.push(s0, speed, k, len);
  }
}
geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(offsets), 3));
geo.setAttribute('aData', new THREE.InstancedBufferAttribute(new Float32Array(data), 4));
geo.instanceCount = data.length / 4;

const material = new THREE.ShaderMaterial({
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uAtlas: { value: atlas },
    uStep: { value: STEP },
    uSize: { value: GLYPH_SIZE },
    uLow: { value: WRAP_LOW },
    uSpan: { value: WRAP_SPAN },
    uRoll: { value: ROLL_RATE },
    uTrail: { value: new THREE.Color(TRAIL_COLOR) },
    uHead: { value: new THREE.Color(HEAD_COLOR) },
  },
  vertexShader: `
    attribute vec3 aOffset;
    attribute vec4 aData;
    uniform float uTime;
    uniform float uStep;
    uniform float uSize;
    uniform float uLow;
    uniform float uSpan;
    uniform float uRoll;
    varying vec2 vUv;
    varying vec2 vCell;
    varying float vGlow;
    varying float vHead;
    varying float vDist;
    void main() {
      float seedv = aData.x;
      float speed = aData.y;
      float slot = aData.z;
      float len = aData.w;
      float head = mod(seedv * 137.0 - uTime * speed, uSpan) + uLow;
      float age = slot / len;
      vGlow = pow(max(0.0, 1.0 - age), 1.7);
      vHead = 1.0 - step(0.5, slot);
      float roll = floor(uTime * uRoll) * 7.31 + seedv * 91.7 + slot * 13.13;
      float h = fract(sin(roll) * 43758.5453);
      float gi = floor(h * 63.99);
      vCell = vec2(mod(gi, 8.0), floor(gi / 8.0));
      vUv = uv;
      vec3 pos = vec3(aOffset.x, head + slot * uStep, aOffset.z);
      pos.xy += position.xy * uSize;
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform sampler2D uAtlas;
    uniform vec3 uTrail;
    uniform vec3 uHead;
    varying vec2 vUv;
    varying vec2 vCell;
    varying float vGlow;
    varying float vHead;
    varying float vDist;
    void main() {
      vec2 auv = (vCell + vec2(vUv.x, 1.0 - vUv.y)) / 8.0;
      float mask = texture2D(uAtlas, auv).a;
      float a = mask * vGlow;
      a *= 0.15 + 0.85 * smoothstep(58.0, 30.0, vDist);
      vec3 col = mix(uTrail, vec3(0.86, 1.0, 0.9), vGlow * 0.6);
      col = mix(col, uHead, vHead * 0.9);
      gl_FragColor = vec4(col * (0.5 + 0.9 * vGlow), a);
    }
  `,
});
const rain = new THREE.Mesh(geo, material);
rain.frustumCulled = false;
scene.add(rain);

renderer.render(scene, camera);

let last = 0;
let lastText = '';
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  material.uniforms.uTime.value = t;
  camera.position.x = Math.sin(t * 0.05) * 0.8;
  camera.lookAt(0, 2.5, 0);

  const lag = 0.28 + 0.22 * Math.sin(t * 0.23);
  const text = `${STREAMS} streams · roll ${ROLL_RATE} hz · lag +${lag.toFixed(2)} s`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }

  renderer.render(scene, camera);
  void dt;
});

window.addEventListener('resize', () => {
  camera.aspect = hero.clientWidth / hero.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(hero.clientWidth, hero.clientHeight);
});
