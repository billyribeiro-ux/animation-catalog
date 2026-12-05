/**
 * The scene seen through cracked glass.
 *
 * A post pass turns the frame into a voronoi shard lattice. Each cell gets a hashed
 * refraction offset that points away from the impact, scaled by how far the crack web has
 * raced since the hit, plus an individual tremble. Borders read as bright cracks with a
 * chromatic pull. A click plants a new impact at the pointer: the previous web dissolves
 * while the new one races across the frame.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SCALE = 8.5; // voronoi cells across the frame height
const TREMOR = 0.16; // per-shard tremble amplitude
const REACH_SPEED = 1.4; // uv units per second the crack web races outward
const FADE = 1.1; // seconds the previous shatter takes to dissolve
const START_IMPACT = [0.66, 0.45]; // where the pane was already hit on load
// ---------------------------------------------------------------------------------------------

const CrackShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uImpactA: { value: new THREE.Vector3(START_IMPACT[0], START_IMPACT[1], 2.0) },
    uImpactB: { value: new THREE.Vector3(0, 0, 0) },
    uWeightB: { value: 0 },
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
    uniform float uTime;
    uniform float uAspect;
    uniform vec3 uImpactA;
    uniform vec3 uImpactB;
    uniform float uWeightB;
    varying vec2 vUv;

    vec2 hash2(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return fract(sin(p) * 43758.5453);
    }

    // Border distance, a hashed cell id and the cell's feature point.
    void cell(vec2 x, out float border, out float cid, out vec2 centre) {
      vec2 n = floor(x);
      vec2 f = fract(x);
      float f1 = 8.0;
      float f2 = 8.0;
      cid = 0.0;
      centre = vec2(0.0);
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j));
          vec2 o = hash2(n + g);
          vec2 r = g + o - f;
          float d = dot(r, r);
          if (d < f1) {
            f2 = f1;
            f1 = d;
            cid = dot(n + g + o, vec2(1.0, 57.0));
            centre = n + g + o;
          } else if (d < f2) {
            f2 = d;
          }
        }
      }
      border = sqrt(f2) - sqrt(f1);
    }

    // Offset and crack-line intensity for one impact.
    vec2 shard(vec3 imp, float weight, vec2 uv, out float line) {
      line = 0.0;
      if (weight <= 0.001) return vec2(0.0);
      vec2 s = vec2(uAspect, 1.0) * ${CELL_SCALE.toFixed(1)};
      float border;
      float cid;
      vec2 centre;
      cell(uv * s, border, cid, centre);
      float dist = distance(uv, imp.xy) * max(uAspect, 1.0);
      float reach = imp.z * ${REACH_SPEED.toFixed(1)};
      float presence = (1.0 - smoothstep(reach - 0.3, reach + 0.5, dist)) * smoothstep(0.0, 0.05, imp.z);
      if (presence <= 0.001) return vec2(0.0);
      float edge = 1.0 - smoothstep(0.015, 0.075, border);
      line = edge * presence * weight;
      vec2 rnd = hash2(vec2(cid, cid * 1.7)) - 0.5;
      vec2 radial = (uv - imp.xy) / max(0.05, dist);
      float fall = 0.35 + 0.65 * exp(-dist * 2.6);
      float tremble = 1.0 + ${TREMOR.toFixed(2)} * sin(uTime * 9.0 + cid * 41.0);
      return (rnd * 0.8 + radial * 1.3) * presence * weight * fall * tremble;
    }

    void main() {
      vec2 uv = vUv;
      float lineA;
      float lineB;
      vec2 offA = shard(uImpactA, 1.0, uv, lineA);
      vec2 offB = shard(uImpactB, uWeightB, uv, lineB);
      vec2 off = (offA + offB) * 0.05;
      float line = clamp(max(lineA, lineB), 0.0, 1.0);

      // Refract with a chromatic pull that tightens near the cracks.
      float pull = 1.0 + 0.35 * line;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + off * pull).r;
      col.g = texture2D(tDiffuse, uv + off).g;
      col.b = texture2D(tDiffuse, uv + off / pull).b;

      // The crack web itself: bright glass edges, slightly shadowed either side.
      col = mix(col, vec3(0.93, 0.97, 1.0), line * 0.75);
      col *= 1.0 - 0.18 * line;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const stage = document.querySelector('[data-stage]');
const readoutEl = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d8d3ca');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

scene.add(new THREE.AmbientLight(0xefe9df, 0.5));
const key = new THREE.DirectionalLight(0xffffff, 2.0);
key.position.set(4, 6, 5);
scene.add(key);
const fillLight = new THREE.DirectionalLight(0xbcd4ff, 0.7);
fillLight.position.set(-5, 3, 2);
scene.add(fillLight);

// A bright, high-contrast still life so every offset shows.
const floorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#cbc4b8', roughness: 0.85 })
);
scene.add(floorMesh);

const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 18),
  new THREE.MeshStandardMaterial({ color: '#d8d2c8', roughness: 0.95 })
);
backdrop.position.set(0, 6, -9);
scene.add(backdrop);

const stillLife = new THREE.Group();
scene.add(stillLife);

const redBall = new THREE.Mesh(
  new THREE.SphereGeometry(1.35, 40, 28),
  new THREE.MeshStandardMaterial({ color: '#c8452a', roughness: 0.25, metalness: 0.05 })
);
redBall.position.set(-1.7, 1.15, 0.2);
stillLife.add(redBall);

const blueBox = new THREE.Mesh(
  new THREE.BoxGeometry(1.5, 1.9, 1.5),
  new THREE.MeshStandardMaterial({ color: '#274b8f', roughness: 0.3, metalness: 0.15 })
);
blueBox.position.set(1.9, 0.95, 0.3);
blueBox.rotation.y = 0.6;
stillLife.add(blueBox);

const amberCyl = new THREE.Mesh(
  new THREE.CylinderGeometry(0.55, 0.62, 1.7, 28),
  new THREE.MeshStandardMaterial({ color: '#d9963a', roughness: 0.35 })
);
amberCyl.position.set(0.3, 0.85, -1.6);
stillLife.add(amberCyl);

const mintBall = new THREE.Mesh(
  new THREE.SphereGeometry(0.5, 28, 20),
  new THREE.MeshStandardMaterial({ color: '#3f8f7a', roughness: 0.3 })
);
mintBall.position.set(0.9, 0.5, 1.9);
stillLife.add(mintBall);

const chromeKnot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.55, 0.18, 160, 24),
  new THREE.MeshStandardMaterial({ color: '#e6e6e6', metalness: 1, roughness: 0.12 })
);
chromeKnot.position.set(-0.6, 2.9, -2.6);
stillLife.add(chromeKnot);

// Post chain: render, then the crack pass.
const composer = new EffectComposer(renderer);
composer.setPixelRatio(1);
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const crackPass = new ShaderPass(CrackShader);
crackPass.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
composer.addPass(crackPass);

// Impact bookkeeping: A is the live web, B the previous one dissolving.
let impactT0 = -2.0; // pre-roll: the load-time hit is already fully grown
let newImpactAt = -10;
function shatter(u, v, t) {
  crackPass.uniforms.uImpactB.value.copy(crackPass.uniforms.uImpactA.value);
  crackPass.uniforms.uWeightB.value = 1.0;
  crackPass.uniforms.uImpactA.value.set(u, v, 0.001);
  impactT0 = t;
  newImpactAt = t;
  readoutEl.innerHTML = `IMPACT <b>${u.toFixed(2)} · ${v.toFixed(2)}</b>`;
}
shatter(START_IMPACT[0], START_IMPACT[1], 0);

stage.addEventListener('pointerdown', (event) => {
  const u = event.clientX / window.innerWidth;
  const v = 1 - event.clientY / window.innerHeight;
  shatter(u, v, clockNow());
});

function clockNow() {
  return (performance.now() - start) / 1000;
}

function frame(now) {
  const t = (now - start) / 1000;
  crackPass.uniforms.uTime.value = t;
  crackPass.uniforms.uImpactA.value.z = t - impactT0;
  crackPass.uniforms.uWeightB.value = 1 - clamp((t - newImpactAt) / FADE, 0, 1);

  camera.position.set(Math.sin(t * 0.23) * 0.35, 1.6 + Math.sin(t * 0.17) * 0.12, 7.2);
  camera.lookAt(0, 1.1, 0);
  chromeKnot.rotation.set(t * 0.35, t * 0.5, 0);
  blueBox.rotation.y = 0.6 + t * 0.1;

  composer.render();
  requestAnimationFrame(frame);
}
composer.render();

const start = performance.now();
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  crackPass.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
});
