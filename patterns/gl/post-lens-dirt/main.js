/**
 * Lens dirt.
 *
 * The scene renders to a target; a bright pass keeps only luminance above a threshold; the
 * composite pass blurs that glow with a ring of taps, multiplies it with a procedural grime
 * plate (smudges, specks, scratches) and adds it back. The dirt is therefore only visible
 * where the stage lights are strong — scroll drifts the camera past the lamp rig.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 0.18; // linear luminance where the bright pass starts
const STRENGTH = 5.5; // how strongly the dirt plate is exposed by the glow
const HALO = 55.0; // radius of the glow blur, in bright-target texels
const GLOW_OPACITY = 0.5; // brightness of the additive halo sprite around each lamp
const FOV = 46;
const WALK = 94; // metres the camera travels from scroll 0 to 1
const SWAY = 2.0; // metres the path sways sideways
// ---------------------------------------------------------------------------------------------

const LAMPS = [
  { pos: [-2.2, 2.6, -2], bulb: 0.5, glow: 11 },
  { pos: [2.8, 3.4, -14], bulb: 0.34, glow: 8 },
  { pos: [-3.4, 2.2, -26], bulb: 0.42, glow: 9 },
  { pos: [1.8, 4.2, -38], bulb: 0.3, glow: 7 },
  { pos: [-1.6, 2.8, -52], bulb: 0.46, glow: 10 },
  { pos: [3.2, 2.4, -64], bulb: 0.34, glow: 8 },
  { pos: [-2.8, 3.6, -76], bulb: 0.4, glow: 9 },
  { pos: [0.4, 2.2, -96], bulb: 0.52, glow: 11 },
];

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0a09');
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 200);

// Stage: dark floor, emissive lamps, warm pools of light beneath each one.
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 200),
  new THREE.MeshStandardMaterial({ color: 0x141216, roughness: 0.5, metalness: 0.15 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.z = -70;
scene.add(floor);

const lampMat = new THREE.MeshStandardMaterial({
  color: 0x000000,
  emissive: 0xffb35c,
  emissiveIntensity: 5.0,
  roughness: 0.4,
});
const lampGeo = new THREE.SphereGeometry(0.3, 20, 14);

function makeRadialTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const c = canvas.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.32)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const radialTex = makeRadialTexture();
const poolMat = new THREE.MeshBasicMaterial({
  map: radialTex,
  color: 0xffb35c,
  transparent: true,
  opacity: 0.7,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const poolGeo = new THREE.PlaneGeometry(1, 1);
const glowMat = new THREE.SpriteMaterial({
  map: radialTex,
  color: 0xffa040,
  transparent: true,
  opacity: GLOW_OPACITY,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

for (const lamp of LAMPS) {
  const [x, y, z] = lamp.pos;
  const bulb = new THREE.Mesh(lampGeo, lampMat);
  bulb.position.set(x, y, z);
  bulb.scale.setScalar(lamp.bulb / 0.3);
  scene.add(bulb);
  const halo = new THREE.Sprite(glowMat);
  halo.position.set(x, y, z);
  halo.scale.setScalar(lamp.glow);
  scene.add(halo);
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x, 0.02, z);
  pool.scale.setScalar(lamp.glow * 1.1);
  scene.add(pool);
}

scene.add(new THREE.HemisphereLight(0x3a3230, 0x14100c, 1.3));
const key = new THREE.DirectionalLight(0xffd9b0, 1.3);
key.position.set(6, 10, 8);
scene.add(key);

// Procedural grime plate: broad smudges, fingerprint whorls, greasy smears, dust specks and
// scratches on black.
function makeDirtTexture() {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const c = canvas.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, s, s);
  // broad smudges
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = 34 + Math.random() * 96;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${0.16 + Math.random() * 0.2})`);
    g.addColorStop(0.6, `rgba(255, 255, 255, ${0.05 + Math.random() * 0.08})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  // fingerprint whorls: broken concentric arcs
  for (let f = 0; f < 4; f++) {
    const cx = Math.random() * s;
    const cy = Math.random() * s;
    const base = Math.random() * Math.PI * 2;
    for (let ring = 0; ring < 7; ring++) {
      c.strokeStyle = `rgba(255, 255, 255, ${Math.max(0.05, 0.3 - ring * 0.035)})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(cx, cy, 6 + ring * 4.5, base, base + 4.6 - ring * 0.35);
      c.stroke();
    }
  }
  // greasy smears: rotated soft ellipses
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const l = 60 + Math.random() * 150;
    const w = 14 + Math.random() * 30;
    c.save();
    c.translate(x, y);
    c.rotate(Math.random() * Math.PI);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, l * 0.5);
    g.addColorStop(0, `rgba(255, 255, 255, ${0.14 + Math.random() * 0.14})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = g;
    c.scale(1, w / l);
    c.beginPath();
    c.arc(0, 0, l * 0.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // dust specks, gathered into loose clusters
  for (let i = 0; i < 1400; i++) {
    const cx = Math.random() * s;
    const cy = Math.random() * s;
    const near = Math.random() < 0.5;
    const x = near ? cx + (Math.random() - 0.5) * 60 : Math.random() * s;
    const y = near ? cy + (Math.random() - 0.5) * 60 : Math.random() * s;
    c.fillStyle = `rgba(255, 255, 255, ${0.15 + Math.random() * 0.6})`;
    c.beginPath();
    c.arc(x, y, 0.4 + Math.random() * 1.8, 0, Math.PI * 2);
    c.fill();
  }
  // hairline scratches
  c.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    c.strokeStyle = `rgba(255, 255, 255, ${0.16 + Math.random() * 0.3})`;
    const x = Math.random() * s;
    const y = Math.random() * s;
    const a = Math.random() * Math.PI * 2;
    const l = 30 + Math.random() * 140;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + Math.cos(a + 0.6) * l * 0.5,
      y + Math.sin(a + 0.6) * l * 0.5,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l
    );
    c.stroke();
  }
  return new THREE.CanvasTexture(canvas);
}

// Post chain: scene RT -> threshold bright RT (quarter res) -> composite to screen.
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);

function makeQuad(material) {
  const quadScene = new THREE.Scene();
  quadScene.add(new THREE.Mesh(quadGeo, material));
  return quadScene;
}

const bright = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    tMap: { value: null },
    uThreshold: { value: THRESHOLD },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tMap;
    uniform float uThreshold;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tMap, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float knee = smoothstep(uThreshold, uThreshold + 0.45, l);
      gl_FragColor = vec4(c * knee, 1.0);
    }
  `,
});

const composite = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    tScene: { value: null },
    tBright: { value: null },
    tDirt: { value: makeDirtTexture() },
    uTexel: { value: new THREE.Vector2(1, 1) },
    uStrength: { value: STRENGTH },
    uHalo: { value: HALO },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tScene;
    uniform sampler2D tBright;
    uniform sampler2D tDirt;
    uniform vec2 uTexel;
    uniform float uStrength;
    uniform float uHalo;
    varying vec2 vUv;
    void main() {
      vec3 base = texture2D(tScene, vUv).rgb;
      vec3 glow = texture2D(tBright, vUv).rgb;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7853982 + 0.4;
        float r = 0.5 + fract(float(i) * 0.61803399) * 1.7;
        vec2 o = vec2(cos(a), sin(a)) * r * uHalo * uTexel;
        glow += texture2D(tBright, vUv + o).rgb;
      }
      glow *= 0.111;
      glow *= vec3(1.0, 0.82, 0.58);
      float dirt = texture2D(tDirt, vUv).r;
      gl_FragColor = vec4(base + glow * dirt * uStrength, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});

let sceneRT = null;
let brightRT = null;
const brightScene = makeQuad(bright);
const compScene = makeQuad(composite);

function buildTargets() {
  if (sceneRT) sceneRT.dispose();
  if (brightRT) brightRT.dispose();
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  sceneRT = new THREE.WebGLRenderTarget(size.x, size.y);
  brightRT = new THREE.WebGLRenderTarget(Math.max(2, size.x >> 2), Math.max(2, size.y >> 2), {
    depthBuffer: false,
  });
  bright.uniforms.tMap.value = sceneRT.texture;
  composite.uniforms.tScene.value = sceneRT.texture;
  composite.uniforms.tBright.value = brightRT.texture;
  composite.uniforms.uTexel.value.set(1 / brightRT.width, 1 / brightRT.height);
}
buildTargets();

let progress = 0;
function readScroll() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  progress = Math.min(1, Math.max(0, window.scrollY / max));
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

renderer.setAnimationLoop(() => {
  const z = 6 - progress * WALK;
  const x = Math.sin(progress * Math.PI * 1.5) * SWAY;
  camera.position.set(x, 2.6 + Math.sin(progress * Math.PI * 2) * 0.25, z);
  camera.lookAt(x * 0.3, 2.5, z - 16);
  renderer.setRenderTarget(sceneRT);
  renderer.render(scene, camera);
  renderer.setRenderTarget(brightRT);
  renderer.render(brightScene, postCamera);
  renderer.setRenderTarget(null);
  renderer.render(compScene, postCamera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  buildTargets();
});
