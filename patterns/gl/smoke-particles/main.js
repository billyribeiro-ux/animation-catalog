/**
 * Soft smoke. Each plume is a few hundred alpha-blended point sprites that all follow one life
 * curve in the vertex shader: born on a source, rising and slowing, opening with height and
 * leaning with the wind. A displacement field sampled at each puff's place on that path makes
 * neighbours curl together into wisps. Puffs grow and thin as they age, turn slowly, and are
 * shaded so the side facing the light is pale while the other falls into its own shadow.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 840; // puffs across all sources
const SOURCES = [[3.1, -0.8, 0.6], [6.4, -1.2, -3.5], [7.8, -1.5, -8]]; // where the plumes start, nearest first
const LIFE = 9; // seconds a puff lives
const RISE = 7.4; // world units a puff climbs over its life
const WIND = -1.5; // world units the wind pushes a puff sideways over its life
const SPREAD = 1.7; // how far puffs drift from the plume axis by the end of their life
const SIZE = 2.3; // puff size at the end of its life, in world units
const SPIN = 2.4; // radians a puff turns over its life
const OPACITY = 0.14; // alpha of one puff at its densest
const FOV = 38; // vertical field of view, in degrees
const CAMERA = [0.4, 1.4, 9.5];
const LOOK_AT = [0.4, 1.6, 0];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0f1514');
// The fog colour is chosen so that, once tone mapped, it matches the background exactly and
// the far edge of the floor disappears into it.
scene.fog = new THREE.Fog('#1a1e1d', 12, 36);
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(...CAMERA);
camera.lookAt(...LOOK_AT);

let seed = 17;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// A puff texture: a dozen soft blobs make a cloud, and a radial mask keeps its edge from
// showing the blobs.
const puff = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  for (let index = 0; index < 14; index++) {
    const x = 64 + (random() - 0.5) * 58;
    const y = 64 + (random() - 0.5) * 58;
    const radius = 16 + random() * 22;
    const blob = context.createRadialGradient(x, y, 0, x, y, radius);
    blob.addColorStop(0, 'rgba(255,255,255,0.55)');
    blob.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = blob;
    context.fillRect(0, 0, 128, 128);
  }
  context.globalCompositeOperation = 'destination-in';
  const mask = context.createRadialGradient(64, 64, 10, 64, 64, 64);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.6, 'rgba(0,0,0,0.7)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = mask;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
})();

// The source: a stone bowl with a bed of embers, on a dark slate floor.
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#0d1312', roughness: 0.42, metalness: 0.2 }),
);
floor.position.y = -1.26;
scene.add(floor);
const bowl = new THREE.Mesh(
  new THREE.CylinderGeometry(0.66, 0.4, 0.44, 48, 1, true),
  new THREE.MeshStandardMaterial({ color: '#2b3330', roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide }),
);
bowl.position.set(SOURCES[0][0], -1.04, SOURCES[0][2]);
scene.add(bowl);
const embers = new THREE.Mesh(new THREE.CircleGeometry(0.54, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff9a3c' }));
embers.position.set(SOURCES[0][0], -0.81, SOURCES[0][2]);
scene.add(embers);
const coal = new THREE.PointLight('#ff9a3c', 7, 7, 2);
coal.position.set(SOURCES[0][0], -0.3, SOURCES[0][2]);
scene.add(coal);
const key = new THREE.DirectionalLight('#a9c4bb', 1.7);
key.position.set(-6, 8, 6);
scene.add(key);
scene.add(new THREE.HemisphereLight('#33413d', '#070b0a', 0.6));

// Each puff remembers only its source and four random numbers; the shader does the rest.
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
const origins = new Float32Array(COUNT * 3);
const seeds = new Float32Array(COUNT * 4);
for (let index = 0; index < COUNT; index++) {
  origins.set(SOURCES[index % SOURCES.length], index * 3);
  seeds.set([random() * Math.PI * 2, random(), random(), random()], index * 4);
}
geometry.setAttribute('aOrigin', new THREE.BufferAttribute(origins, 3));
geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

const uniforms = {
  uTime: { value: 0 },
  uScale: { value: 1 },
  uSprite: { value: puff },
  uLife: { value: LIFE },
  uRise: { value: RISE },
  uWind: { value: WIND },
  uSpread: { value: SPREAD },
  uSize: { value: SIZE },
  uSpin: { value: SPIN },
  uOpacity: { value: OPACITY },
  uBase: { value: new THREE.Color('#d9a05b') },
  uLight: { value: new THREE.Color('#dfe5e1') },
  uShade: { value: new THREE.Color('#46524e') },
};

const smoke = new THREE.Points(
  geometry,
  new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec3 aOrigin;
      attribute vec4 aSeed;   // angle around the plume axis, birth radius, character, phase
      uniform float uTime;
      uniform float uScale;
      uniform float uLife;
      uniform float uRise;
      uniform float uWind;
      uniform float uSpread;
      uniform float uSize;
      varying float vAge;
      varying float vCharacter;

      void main() {
        float life = uLife * mix(0.7, 1.3, aSeed.z);
        float age = fract(uTime / life + aSeed.w);
        vec2 outward = vec2(cos(aSeed.x), sin(aSeed.x));

        // The path: rise and slow, open with height, lean with the wind.
        vec3 p = aOrigin;
        p.y += uRise * age * (1.0 - 0.25 * age);
        p.xz += outward * aSeed.y * uSpread * age;
        p.x += uWind * age * age + sin(age * 5.0 + aSeed.z * 6.2832) * 0.45 * age;

        // Turbulence that neighbours share: a field sampled at the puff's place on the path.
        vec3 q = p * 1.1 + vec3(0.0, -uTime * 0.42, uTime * 0.13);
        p.xz += vec2(
          sin(q.y + q.z * 0.8) + 0.5 * sin(q.y * 2.3 + q.x * 1.7),
          cos(q.y * 0.9 + q.x * 0.7) + 0.5 * cos(q.y * 2.7 + q.z * 1.3)
        ) * uSpread * 0.9 * age;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (0.22 + 2.1 * age) * mix(0.8, 1.2, aSeed.y) * uScale / -mv.z;
        vAge = age;
        vCharacter = aSeed.z;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform vec3 uBase;
      uniform vec3 uLight;
      uniform vec3 uShade;
      uniform float uOpacity;
      uniform float uSpin;
      varying float vAge;
      varying float vCharacter;

      void main() {
        // Each puff turns on its own clock and direction.
        float angle = vCharacter * 6.2832 + vAge * uSpin * (vCharacter > 0.5 ? 1.0 : -1.0);
        float c = cos(angle);
        float s = sin(angle);
        vec2 uv = mat2(c, -s, s, c) * (gl_PointCoord - 0.5) + 0.5;
        float mask = texture2D(uSprite, uv).a;
        // Light from the upper left: one side of the puff is lit, the other in its own shadow.
        vec2 d = gl_PointCoord - 0.5;
        float lit = smoothstep(-0.5, 0.5, dot(d, vec2(-0.6, -0.75)));
        vec3 color = mix(uShade, uLight, lit);
        color = mix(uBase, color, smoothstep(0.0, 0.3, vAge));
        // Fades in at the source, thins as it grows, and dissolves over the last two thirds of its life.
        float fade = smoothstep(0.0, 0.07, vAge) * (1.0 - smoothstep(0.2, 0.9, vAge));
        gl_FragColor = vec4(color, mask * fade * uOpacity * mix(1.0, 0.35, vAge));
        #include <colorspace_fragment>
      }
    `,
  }),
);
smoke.frustumCulled = false;
scene.add(smoke);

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
  coal.intensity = 7 + Math.sin(time * 2.3) * 0.6;
  camera.position.set(CAMERA[0] + Math.sin(time * 0.13) * 0.12, CAMERA[1], CAMERA[2]);
  camera.lookAt(...LOOK_AT);
  renderer.render(scene, camera);
});
window.addEventListener('resize', fit);
