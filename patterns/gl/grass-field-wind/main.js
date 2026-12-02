/**
 * Instanced grass in the wind.
 *
 * One InstancedMesh holds every blade. The sway and the travelling gust are computed in the
 * vertex shader from each blade's instance position, so the whole field costs nothing on the
 * CPU per frame. The sky is a CSS gradient behind a transparent canvas; grass and ground fade
 * into it through a fog tuned to the gradient's horizon colour, which keeps the seam away.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BLADES = 12000; // instances in the grass mesh
const FIELD_RADIUS = 44; // radius of the seeded field
const CLEAR_RADIUS = 2.6; // keep blades out of the camera's immediate foreground
const BLADE_WIDTH = 0.09;
const HEIGHT_MIN = 0.5;
const HEIGHT_MAX = 1.4;
const SWAY_AMP = 0.1; // idle sway each blade keeps up between gusts
const GUST_AMP = 0.5; // how far the travelling gust bends the blades
const GUST_SPEED = 3.4; // world units the gust front covers per second
const WIND = { x: 0.87, z: -0.5 };
const FOG_NEAR = 12;
const FOG_FAR = 80;
const HORIZON = '#f2d8a8';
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
scene.fog = new THREE.Fog(HORIZON, FOG_NEAR, FOG_FAR);

const camera = new THREE.PerspectiveCamera(44, hero.clientWidth / hero.clientHeight, 0.1, 200);
camera.position.set(0, 2.2, 9.5);
camera.lookAt(0, 0.8, -10);

let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// The ground only has to read under the blades and fade into the horizon haze.
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(130, 48),
  new THREE.MeshBasicMaterial({ color: '#57512e' })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const blade = new THREE.PlaneGeometry(BLADE_WIDTH, 1, 1, 3);
blade.translate(0, 0.5, 0);
const grassUniforms = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector2(WIND.x, WIND.z).normalize() },
  uSway: { value: SWAY_AMP },
  uGust: { value: GUST_AMP },
  uGustSpeed: { value: GUST_SPEED },
  uMaxHeight: { value: HEIGHT_MAX },
  uFogColor: { value: new THREE.Color(HORIZON) },
  uFogNear: { value: FOG_NEAR },
  uFogFar: { value: FOG_FAR },
  uRoot: { value: new THREE.Color('#55621f') },
  uTip: { value: new THREE.Color('#e0b558') },
};
const grassMaterial = new THREE.ShaderMaterial({
  uniforms: grassUniforms,
  side: THREE.DoubleSide,
  vertexShader: `
    uniform float uTime;
    uniform vec2 uWind;
    uniform float uSway;
    uniform float uGust;
    uniform float uGustSpeed;
    uniform float uMaxHeight;
    varying float vT;
    varying float vDist;
    varying float vTint;
    varying float vGust;
    void main() {
      vec3 pos = position;
      pos.x *= mix(1.0, 0.14, uv.y);
      vec4 world = modelMatrix * instanceMatrix * vec4(pos, 1.0);
      vec3 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float rise = world.y - base.y;
      float seedf = fract(sin(base.x * 12.9898 + base.z * 78.233) * 43758.5453);
      float t = clamp(rise / uMaxHeight, 0.0, 1.0);
      float front = dot(base.xz, uWind);
      float sway = sin(uTime * 1.8 + seedf * 6.2832 + front * 0.4);
      float gust = sin(uTime * uGustSpeed - front * 0.5) * 0.6
                 + sin(uTime * uGustSpeed * 0.37 - front * 0.22 + 1.7) * 0.4;
      float env = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 0.21 + 0.9));
      float lean = (sway * uSway + gust * uGust * env) * t * t;
      lean += (seedf - 0.5) * 0.3 * t * t; // static posture so no blade stands bolt upright
      world.xz += uWind * lean * rise;
      vec4 view = viewMatrix * world;
      vDist = -view.z;
      vT = uv.y;
      vTint = 0.82 + seedf * 0.36;
      vGust = gust * env;
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: `
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform vec3 uRoot;
    uniform vec3 uTip;
    varying float vT;
    varying float vDist;
    varying float vTint;
    varying float vGust;
    void main() {
      vec3 col = mix(uRoot, uTip, pow(vT, 1.5)) * vTint;
      col += vec3(1.0, 0.82, 0.45) * max(vGust, 0.0) * pow(vT, 2.0) * 0.4;
      float fogF = smoothstep(uFogNear, uFogFar, vDist);
      col = mix(col, uFogColor, fogF);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const grass = new THREE.InstancedMesh(blade, grassMaterial, BLADES);
const dummy = new THREE.Object3D();
for (let i = 0; i < BLADES; i++) {
  const angle = random() * Math.PI * 2;
  const r = CLEAR_RADIUS + Math.pow(random(), 1.35) * (FIELD_RADIUS - CLEAR_RADIUS);
  dummy.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r - 4);
  dummy.rotation.y = random() * Math.PI;
  dummy.scale.set(0.8 + random() * 0.5, HEIGHT_MIN + random() * (HEIGHT_MAX - HEIGHT_MIN), 1);
  dummy.updateMatrix();
  grass.setMatrixAt(i, dummy.matrix);
}
grass.frustumCulled = false;
scene.add(grass);

// Drifting seeds catch the light and give the air itself a bit of motion.
const MOTES = 240;
const motePos = new Float32Array(MOTES * 3);
const moteSeed = new Float32Array(MOTES);
for (let i = 0; i < MOTES; i++) {
  motePos[i * 3] = -16 + random() * 32;
  motePos[i * 3 + 1] = 0.3 + random() * 5;
  motePos[i * 3 + 2] = -22 + random() * 30;
  moteSeed[i] = random();
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
const motes = new THREE.Points(
  moteGeo,
  new THREE.PointsMaterial({ color: '#ffe6b0', size: 0.09, transparent: true, opacity: 0.7, depthWrite: false })
);
scene.add(motes);

// The gust envelope in JS mirrors the shader's so the readout tells the truth.
const gustEnv = (t) => 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.21 + 0.9));

renderer.render(scene, camera);

let last = 0;
let lastText = '';
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  grassUniforms.uTime.value = t;

  const pos = moteGeo.attributes.position.array;
  for (let i = 0; i < MOTES; i++) {
    const s = moteSeed[i];
    pos[i * 3] += (WIND.x * 0.55 + Math.sin(t * 0.9 + s * 9.0) * 0.18) * dt;
    pos[i * 3 + 1] -= (0.1 + s * 0.22) * dt;
    pos[i * 3 + 2] += WIND.z * 0.55 * dt;
    if (pos[i * 3 + 1] < 0.1) pos[i * 3 + 1] = 5.2;
    if (pos[i * 3] > 17) pos[i * 3] = -17;
    if (pos[i * 3] < -17) pos[i * 3] = 17;
  }
  moteGeo.attributes.position.needsUpdate = true;

  const text = `gust ${(1.6 + gustEnv(t) * 4.1).toFixed(1)} m/s · bearing SW`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = hero.clientWidth / hero.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(hero.clientWidth, hero.clientHeight);
});
