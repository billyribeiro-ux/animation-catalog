/**
 * Sprite fire. Every puff of flame is one point sprite whose whole life is a function of the
 * clock: the vertex shader loops it up from the hearth, pinching toward the axis so the swarm
 * draws a teardrop, and the fragment shader colours it along a heat ramp (white core, orange
 * body, red tail) as it cools. One puff in eight is a spark that lives longer and climbs
 * higher. Nothing is simulated on the CPU, so the fire costs a single draw call.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 1800; // flame puffs
const SPARKS = 0.12; // share of puffs that become sparks
const LIFE = 1.15; // seconds a puff takes to rise through the flame
const SPARK_LIFE = 2.8; // seconds a spark stays aloft
const RISE = 3; // world units a puff climbs over its life
const BASE = 1.2; // radius of the hearth the puffs are born on
const SWAY = 0.34; // sideways wander by the end of a life, in world units
const SIZE = 0.85; // puff size in world units before it cools
const SPARK_SIZE = 0.09; // spark size in world units
const OPACITY = 0.06; // alpha of one puff; the flame is the sum of very many
const FOV = 36; // vertical field of view, in degrees
const CAMERA = [0, 2.6, 9.6];
const LOOK_AT = [0, 2.1, 0];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const heat = document.querySelector('[data-heat]');
const bar = document.querySelector('[data-bar]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0806');
// The fog colour is chosen so that, once tone mapped, it matches the background exactly and
// the far edge of the ground disappears into it.
scene.fog = new THREE.Fog('#181514', 8, 24);
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(...CAMERA);
camera.lookAt(...LOOK_AT);

let seed = 29;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// A soft disc drawn once on a canvas: the shape of every sprite and of the glow on the floor.
const sprite = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, 1], [0.25, 0.62], [0.55, 0.15], [1, 0]].forEach(([at, alpha]) => gradient.addColorStop(at, `rgba(255,255,255,${alpha})`));
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
})();

// The hearth: logs leaning into a teepee inside a ring of stones, on bare ground.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#17110e', roughness: 0.92 }),
);
scene.add(ground);
const char = new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.9, emissive: '#ff3d00', emissiveIntensity: 0.4 });
const stone = new THREE.MeshStandardMaterial({ color: '#3b3734', roughness: 0.85 });
const log = new THREE.CylinderGeometry(0.12, 0.15, 1.7, 10);
const rock = new THREE.DodecahedronGeometry(0.21);
for (let index = 0; index < 6; index++) {
  const angle = (index / 6) * Math.PI * 2;
  const mesh = new THREE.Mesh(log, char);
  mesh.position.set(Math.cos(angle) * 0.36, 0.46, Math.sin(angle) * 0.36);
  mesh.rotation.set(Math.PI / 2 + 0.36, Math.PI / 2 - angle, 0, 'YXZ');
  scene.add(mesh);
}
for (let index = 0; index < 12; index++) {
  const angle = (index / 12) * Math.PI * 2 + random() * 0.2;
  const mesh = new THREE.Mesh(rock, stone);
  mesh.position.set(Math.cos(angle) * 1.32, 0.1, Math.sin(angle) * 1.32);
  mesh.scale.set(0.8 + random() * 0.7, 0.6 + random() * 0.4, 0.8 + random() * 0.7);
  mesh.rotation.set(random() * 3, random() * 3, random() * 3);
  scene.add(mesh);
}
const glow = new THREE.Mesh(
  new THREE.PlaneGeometry(7.5, 7.5).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: sprite, color: '#ff7a1f', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
);
glow.position.y = 0.02;
scene.add(glow);
const hearth = new THREE.PointLight('#ff7a1f', 46, 24, 2);
hearth.position.set(0, 1.2, 0);
scene.add(hearth);
scene.add(new THREE.HemisphereLight('#2b3240', '#0a0705', 0.8));

// One attribute per puff holds everything the shader needs; positions are never stored.
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
const seeds = new Float32Array(COUNT * 4);
const sparks = new Float32Array(COUNT);
for (let index = 0; index < COUNT; index++) {
  seeds.set([random() * Math.PI * 2, Math.sqrt(random()), 0.75 + random() * 0.5, random()], index * 4);
  sparks[index] = random() < SPARKS ? 1 : 0;
}
geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
geometry.setAttribute('aSpark', new THREE.BufferAttribute(sparks, 1));

const uniforms = {
  uTime: { value: 0 },
  uScale: { value: 1 },
  uSprite: { value: sprite },
  uLife: { value: LIFE },
  uSparkLife: { value: SPARK_LIFE },
  uRise: { value: RISE },
  uBase: { value: BASE },
  uSway: { value: SWAY },
  uSize: { value: SIZE },
  uSparkSize: { value: SPARK_SIZE },
  uOpacity: { value: OPACITY },
};

const flames = new THREE.Points(
  geometry,
  new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;   // angle on the hearth, birth radius 0..1, pace, phase
      attribute float aSpark;
      uniform float uTime;
      uniform float uScale;
      uniform float uLife;
      uniform float uSparkLife;
      uniform float uRise;
      uniform float uBase;
      uniform float uSway;
      uniform float uSize;
      uniform float uSparkSize;
      varying float vAge;
      varying float vSpark;

      void main() {
        float life = mix(uLife, uSparkLife, aSpark);
        float age = fract(uTime / life + aSeed.w);
        float t = age * life;

        // Born across the hearth and drawn toward the axis as it climbs: the swarm pinches to a tip.
        float radius = aSeed.y * uBase * (1.0 - 0.78 * age * (1.0 - aSpark));
        vec3 p = vec3(cos(aSeed.x) * radius, 0.0, sin(aSeed.x) * radius);
        p.y = mix(age * uRise * aSeed.z, age * uRise * 2.3 * aSeed.z, aSpark);
        p.y *= 1.0 + 0.1 * sin(uTime * 3.7 + aSeed.w * 6.2832);

        // Wander grows with age; sines at odd ratios read as turbulence without a noise texture.
        float wander = uSway * age * (1.0 - 0.7 * aSpark);
        p.x += sin(t * 3.1 + aSeed.w * 19.0) * wander + sin(t * 7.3 + aSeed.x) * wander * 0.35;
        p.z += cos(t * 2.6 + aSeed.w * 13.0) * wander + cos(t * 6.1 + aSeed.x * 2.0) * wander * 0.35;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        // Hot gas swells as it rises, then shrinks to nothing as it cools.
        float swell = (0.6 + 1.1 * age) * (1.0 - age * age);
        float size = mix(uSize * swell, uSparkSize * (1.0 - 0.7 * age), aSpark);
        gl_PointSize = size * uScale / -mv.z;
        vAge = age;
        vSpark = aSpark;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform float uOpacity;
      varying float vAge;
      varying float vSpark;

      void main() {
        float mask = texture2D(uSprite, gl_PointCoord).a;
        // Heat ramp in linear light: white-hot, then orange, deep red and finally soot.
        vec3 color = mix(vec3(1.0, 0.82, 0.45), vec3(1.0, 0.21, 0.012), smoothstep(0.0, 0.28, vAge));
        color = mix(color, vec3(0.55, 0.028, 0.003), smoothstep(0.22, 0.62, vAge));
        color = mix(color, vec3(0.08, 0.004, 0.0), smoothstep(0.55, 0.95, vAge));
        color = mix(color, vec3(1.0, 0.5, 0.1) * (1.0 - vAge * 0.85), vSpark);
        float fade = smoothstep(0.0, 0.06, vAge) * (1.0 - smoothstep(0.55, 1.0, vAge));
        gl_FragColor = vec4(color, mask * fade * mix(uOpacity, 0.9, vSpark));
        #include <colorspace_fragment>
      }
    `,
  }),
);
flames.frustumCulled = false;
scene.add(flames);

const clock = new THREE.Clock();
const buffer = new THREE.Vector2();
const fit = () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.getDrawingBufferSize(buffer);
  uniforms.uScale.value = buffer.y / (2 * Math.tan(THREE.MathUtils.degToRad(FOV) / 2));
};
fit();

renderer.setAnimationLoop(() => {
  const time = clock.getElapsedTime();
  uniforms.uTime.value = time;
  // Flicker: incommensurate sines and their product read as the irregular surge of a real fire.
  const flicker = 0.74 + 0.2 * Math.sin(time * 9.1) * Math.sin(time * 5.3 + 1.2) + 0.1 * Math.sin(time * 17.7 + 0.4);
  hearth.intensity = 46 * flicker;
  glow.material.opacity = 0.6 * flicker;
  heat.textContent = String(Math.round(760 + 90 * flicker));
  bar.style.transform = `scaleX(${(flicker - 0.4) / 0.65})`;
  camera.position.set(CAMERA[0] + Math.sin(time * 0.21) * 0.16, CAMERA[1], CAMERA[2]);
  camera.lookAt(...LOOK_AT);
  renderer.render(scene, camera);
});
window.addEventListener('resize', fit);
