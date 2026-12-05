/**
 * One hundred thousand instanced boxes in a shader wave. The whole field is one
 * InstancedBufferGeometry: each instance carries only its grid offset, and a vertex
 * shader turns scroll progress into a travelling gaussian ridge that raises the boxes
 * it passes through — the rest collapse flat and rasterise as nothing, so only the
 * crest is ever really drawn. Rendering happens on demand: the wave is a pure function
 * of progress, so the page draws once per scroll change and idles otherwise.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 500;           // instances across; COLS * ROWS is the instance count
const ROWS = 200;           // instances deep
const FIELD_W = 132;        // world width of the field
const FIELD_D = 54;         // world depth of the field
const CREST_H = 5.4;        // peak height of the leading crest
const RIDGE_W = 5.5;        // gaussian width of a crest
const SWEEP = 135.0;        // world units the crest travels over the full scroll
const CREST2 = 0.6;         // height fraction of the counter-running crest
const SCRUB = 0.5;          // seconds the wave lags the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const crestEl = document.querySelector('[data-crest]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#0a0c14', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(0, 24, 44);
camera.lookAt(0, 1.5, -8);

// --- The field ----------------------------------------------------------------------------------
const COUNT = COLS * ROWS;
const box = new THREE.BoxGeometry(0.26, 1, 0.26);
box.translate(0, 0.5, 0);

const geo = new THREE.InstancedBufferGeometry();
geo.index = box.index;
geo.attributes.position = box.attributes.position;

const offsets = new Float32Array(COUNT * 2);
const rnds = new Float32Array(COUNT);
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
let k = 0;
for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS; i++) {
    offsets[k * 2] = (i / (COLS - 1) - 0.5) * FIELD_W;
    offsets[k * 2 + 1] = (j / (ROWS - 1) - 0.5) * FIELD_D - 8;
    rnds[k] = rnd();
    k++;
  }
}
geo.setAttribute('iOffset', new THREE.InstancedBufferAttribute(offsets, 2));
geo.setAttribute('iRnd', new THREE.InstancedBufferAttribute(rnds, 1));
geo.instanceCount = COUNT;

const uniforms = {
  uProgress: { value: 0 },
  uRest: { value: new THREE.Color(0.26, 0.3, 0.44) },
  uDeep: { value: new THREE.Color(0.055, 0.07, 0.13) },
  uCrest: { value: new THREE.Color(1.0, 0.416, 0.239) },
  uTip: { value: new THREE.Color(1.0, 0.914, 0.824) },
  uBg: { value: new THREE.Color(0.039, 0.047, 0.078) },
};

const fieldMaterial = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    attribute vec2 iOffset;
    attribute float iRnd;
    uniform float uProgress;
    varying float vN;
    varying float vShade;
    varying float vFog;

    float ridgeBand(vec2 p, vec2 c, float angle, float width) {
      vec2 d = p - c;
      float across = d.x * cos(angle) + d.y * sin(angle);
      float along = -d.x * sin(angle) + d.y * cos(angle);
      return exp(-across * across / (width * width)) * (0.72 + 0.28 * sin(along * 0.35));
    }

    void main() {
      float travel = uProgress * SWEEP - 62.0;
      float r1 = ridgeBand(iOffset, vec2(travel, -6.0), 0.22, RIDGE_W) * CREST_H * smoothstep(0.02, 0.14, uProgress);
      float r2 = ridgeBand(iOffset, vec2(58.0 - travel * 0.9, 8.0), -0.42, RIDGE_W * 0.8) * CREST_H * CREST2;
      float wave = r1 + r2;
      float h = max(0.0, wave - 0.08) * (0.88 + 0.24 * iRnd);
      float rest = 0.45 + 0.75 * iRnd; // resting stubble keeps the field findable
      vec3 transformed = position;
      transformed.y *= max(h, rest);
      vec3 world = vec3(iOffset.x, 0.0, iOffset.y) + transformed;
      vec4 mv = modelViewMatrix * vec4(world, 1.0);
      gl_Position = projectionMatrix * mv;
      vN = clamp(wave / 2.6, 0.0, 1.0);
      vShade = 0.62 + 0.55 * iRnd;
      vFog = smoothstep(42.0, 104.0, length(world - cameraPosition));
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uRest;
    uniform vec3 uDeep;
    uniform vec3 uCrest;
    uniform vec3 uTip;
    uniform vec3 uBg;
    varying float vN;
    varying float vShade;
    varying float vFog;
    void main() {
      vec3 col = uRest * vShade;
      col = mix(col, uCrest, smoothstep(0.04, 0.85, vN));
      col = mix(col, uTip, smoothstep(0.72, 1.0, vN));
      col = mix(col, uBg, vFog);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  defines: {
    CREST_H: CREST_H.toFixed(1),
    CREST2: CREST2.toFixed(2),
    RIDGE_W: RIDGE_W.toFixed(1),
    SWEEP: SWEEP.toFixed(1),
  },
});

const field = new THREE.Mesh(geo, fieldMaterial);
field.frustumCulled = false;
scene.add(field);

// The plain the boxes rise from: one quad, a soft pool of light fading into the background.
const groundUniforms = {
  uGround: { value: new THREE.Color(0.1, 0.115, 0.2) },
  uBg: { value: new THREE.Color(0.039, 0.047, 0.078) },
};
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 320),
  new THREE.ShaderMaterial({
    uniforms: groundUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGround;
      uniform vec3 uBg;
      varying vec3 vWorld;
      void main() {
        float d = length(vWorld.xz - vec2(0.0, -12.0));
        gl_FragColor = vec4(mix(uGround, uBg, smoothstep(10.0, 92.0, d)), 1.0);
      }
    `,
  })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);

// --- Scroll ---------------------------------------------------------------------------------------
const state = { progress: 0 };
let dirty = true;

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.progress = self.progress;
      crestEl.textContent = `${(CREST_H * self.progress).toFixed(1)} m`;
      dirty = true;
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

function frame() {
  if (dirty) {
    uniforms.uProgress.value = state.progress;
    renderer.render(scene, camera);
    dirty = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  dirty = true;
});
