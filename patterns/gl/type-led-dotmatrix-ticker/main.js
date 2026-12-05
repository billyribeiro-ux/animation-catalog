/**
 * LED dot-matrix wall. Headlines are rasterised once to a long canvas; a panel shader turns
 * the wall into a grid of amber LED dots that sample that canvas while it scrolls sideways.
 * Each dot carries its own flicker, a scan band sweeps the rows, the whole panel jitters its
 * brightness now and then, and a hashed few dots are dead — never lit.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 0.03; // texture uv per second the headlines travel
const COLS = 208; // LED columns across the wall
const ROWS = 40; // LED rows down the wall
const DEAD_RATE = 0.016; // share of dots that never light
const PANEL_W = 11.2; // wall width in world units
const PANEL_H = 2.4; // wall height in world units
const HEADLINES = ['MIDNIGHT WIRE', 'LATE EDITION', 'CHIPS RALLY', 'FOG OFF THE BAY', '2°C AND CLEAR', 'LAST UPDATE 23:41'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const clockEl = document.querySelector('[data-clock]');

function makeTextTexture() {
  const H = 128;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const text = HEADLINES.join('   ···   ') + '   ···';
  const font = `900 84px 'Mona Sans Var', 'Inter Var', sans-serif`;
  g.font = font;
  c.width = Math.max(2, Math.ceil(g.measureText(text).width + 80));
  c.height = H;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.font = font;
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff';
  g.fillText(text, 40, 104);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return { tex, aspect: c.width / H };
}

const { tex, aspect } = makeTextTexture();
const panelAspect = PANEL_W / PANEL_H;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050608');
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.3, 8.8);
camera.lookAt(0, 1.15, 0);

const uniforms = {
  uText: { value: tex },
  uTime: { value: 0 },
  uGrid: { value: new THREE.Vector2(COLS, ROWS) },
  uRep: { value: panelAspect / aspect },
  uSpeed: { value: SPEED },
  uDead: { value: DEAD_RATE },
};

const panel = new THREE.Mesh(
  new THREE.PlaneGeometry(PANEL_W, PANEL_H),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uText;
      uniform float uTime;
      uniform vec2 uGrid;
      uniform float uRep;
      uniform float uSpeed;
      uniform float uDead;

      float h21(vec2 p) {
        return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
      }

      void main() {
        vec2 cuv = vUv * uGrid;
        vec2 cell = floor(cuv);
        vec2 f = fract(cuv);
        vec2 tu = vec2(vUv.x * uRep + uTime * uSpeed, vUv.y);
        float ink = texture2D(uText, tu).r;
        float on = smoothstep(0.30, 0.62, ink);
        float dead = step(h21(cell + 7.3), uDead);
        float dim = 0.82 + 0.18 * h21(cell * 1.7);
        dim *= mix(1.0, 0.55 + 0.45 * h21(cell + floor(uTime * 22.0)), step(0.86, h21(cell + 2.1)));
        float scan = 1.0 - 0.22 * smoothstep(0.4, 1.0, sin((vUv.y * 2.2 - uTime * 0.35) * 6.2831853) * 0.5 + 0.5);
        float panelFlick = 0.94 + 0.06 * h21(vec2(floor(uTime * 11.0), 3.7));
        float d = length(f - 0.5);
        float core = smoothstep(0.42, 0.10, d);
        float halo = smoothstep(0.78, 0.18, d) * 0.22;
        vec3 lit = vec3(1.0, 0.62, 0.22);
        vec3 unlit = vec3(0.055, 0.028, 0.02);
        float b = on * dim * scan * panelFlick * (1.0 - dead);
        vec3 col = unlit + lit * (core * 1.5 + halo) * b;
        col *= 0.94 + 0.12 * h21(cell + 11.1);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
panel.position.y = 1.2;
panel.rotation.y = -0.14;
panel.rotation.x = 0.02;
scene.add(panel);

const bezel = new THREE.Mesh(
  new THREE.BoxGeometry(PANEL_W + 0.5, PANEL_H + 0.6, 0.24),
  new THREE.MeshStandardMaterial({ color: 0x0d0e10, metalness: 0.6, roughness: 0.55 })
);
bezel.position.set(0, 1.2, -0.16);
bezel.rotation.copy(panel.rotation);
scene.add(bezel);

for (const x of [-4.6, 4.6]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 0.14), bezel.material);
  leg.position.set(x, -0.82, -0.1);
  scene.add(leg);
}

const wall = new THREE.Mesh(new THREE.PlaneGeometry(50, 26), new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 1 }));
wall.position.set(0, 6, -8);
scene.add(wall);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 40),
  new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.4, metalness: 0.3 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.67;
scene.add(floor);

const amber = new THREE.PointLight(0xffa04a, 26, 14, 2);
amber.position.set(0, 1.2, 4.2);
scene.add(amber);
const fill = new THREE.DirectionalLight(0xdde4ee, 0.7);
fill.position.set(2, 4, 3);
scene.add(fill);

const two = (v) => String(v).padStart(2, '0');
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  uniforms.uTime.value = t;
  const wallClock = new Date();
  clockEl.previousElementSibling;
  clockEl.textContent = `${two(wallClock.getHours())}:${two(wallClock.getMinutes())}:${two(wallClock.getSeconds())}`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  renderer.render(scene, camera);
});
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
