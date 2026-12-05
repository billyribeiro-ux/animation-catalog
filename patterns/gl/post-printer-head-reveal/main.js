/**
 * Dot-matrix printer head reveal.
 *
 * The 3D scene renders into a buffer the way a printer sees the page: a post pass only
 * lets through rows the head has already swept, broken into phosphor dots with per-line
 * noise. Scroll feeds the paper — the head travels down the frame line by line while the
 * planet turns and its moon orbits, so the print is never twice the same. Unprinted paper
 * keeps a faint carbon ghost of the scene.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 44; // print lines down the frame
const SCRUB = 0.9; // seconds the feed lags behind the scroll
const REVEAL_HEADSTART = 1.14; // print completes at 1 / this share of the scroll
const TRACK_VH = 560; // scrollable height of the paper feed, in vh
// ---------------------------------------------------------------------------------------------

const DotMatrixShader = {
  uniforms: {
    tDiffuse: { value: null },
    uRow: { value: 0 }, // head row, counted from the top; ROWS means finished
    uHeadX: { value: 0 }, // how far the head has swept across the current row
    uTime: { value: 0 },
    uRows: { value: ROWS },
    uAspect: { value: 1 },
    uProg: { value: 0 },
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
    uniform float uRow;
    uniform float uHeadX;
    uniform float uTime;
    uniform float uRows;
    uniform float uAspect;
    uniform float uProg;
    varying vec2 vUv;

    float hash11(float p) {
      p = fract(p * 0.1031);
      p *= p + 33.33;
      p *= p + p;
      return fract(p);
    }

    void main() {
      vec2 uv = vUv;
      float row = floor(uv.y * uRows);
      float headRow = (uRows - 1.0) - uRow;
      vec3 sceneCol = texture2D(tDiffuse, uv).rgb;

      // Square dot cells, one row per print line.
      vec2 cell = vec2(uv.x * uRows * uAspect, uv.y * uRows);
      vec2 f = fract(cell);
      float dot_ = 1.0 - smoothstep(0.26, 0.42, length(f - 0.5));

      // Blank paper keeps a faint carbon ghost of the scene.
      float paperN = hash11(dot(floor(uv * vec2(420.0, 236.0)), vec2(1.0, 57.0)));
      vec3 paper = vec3(0.020, 0.024, 0.028) + paperN * 0.010;
      vec3 ghost = paper + sceneCol * 0.055;

      // Printed region: every screen row above the head line, plus the head row up to uHeadX.
      float isPast = step(headRow + 1.0, row);
      float isCur = 1.0 - min(1.0, abs(row - headRow));
      float printed = max(isPast, isCur * step(uv.x, uHeadX));

      // Noisy line density: every line prints slightly differently, the head line flickers.
      float lineNoise = 0.72 + 0.28 * hash11(row * 7.31 + 2.7);
      lineNoise *= 1.0 - isCur * 0.14 * hash11(row + floor(uTime * 20.0) * 0.61);

      vec3 printedCol = sceneCol * (0.45 + 0.75 * dot_) * lineNoise;
      vec3 col = mix(ghost, printedCol, printed);

      // The head: a phosphor trail just behind the head, plus its bright nozzle.
      float head = isCur * step(uv.x, uHeadX) * (1.0 - smoothstep(0.0, 0.02, uHeadX - uv.x));
      col += vec3(0.55, 1.0, 0.75) * head * 1.4;
      vec2 hp = vec2(uHeadX, (headRow + 0.5) / uRows);
      float nozzle = 1.0 - smoothstep(0.0, 0.012, length((uv - hp) * vec2(uAspect, 1.0)));
      float live = step(0.001, uProg) * (1.0 - step(0.999, uProg));
      col += vec3(0.85, 1.0, 0.9) * nozzle * live * 1.8;

      float vig = 1.0 - smoothstep(0.35, 1.25, length(uv - 0.5));
      col *= 0.55 + 0.45 * vig;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const stage = document.querySelector('[data-stage]');
const readoutEl = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04050a');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.7, 8.4);
camera.lookAt(0, 2.5, 0);

scene.add(new THREE.AmbientLight(0x22303a, 0.6));
const key = new THREE.DirectionalLight(0xffe3c0, 2.2);
key.position.set(5, 7, 4);
scene.add(key);
const rim = new THREE.PointLight(0x6fd8ff, 40, 40, 2);
rim.position.set(-6, 3.5, -5);
scene.add(rim);

// The printed subject: a ringed planet on a dark stage.
const planet = new THREE.Mesh(
  new THREE.SphereGeometry(2.3, 48, 32),
  new THREE.MeshStandardMaterial({ color: '#4d7d8a', metalness: 0.35, roughness: 0.42 })
);
planet.position.set(0, 2.7, -0.5);
scene.add(planet);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(3.5, 0.17, 10, 96),
  new THREE.MeshStandardMaterial({ color: '#d8cdb4', metalness: 0.6, roughness: 0.3 })
);
ring.position.copy(planet.position);
ring.rotation.set(1.35, 0, 0.18);
scene.add(ring);

const moonPivot = new THREE.Group();
moonPivot.position.copy(planet.position);
scene.add(moonPivot);
const moon = new THREE.Mesh(
  new THREE.SphereGeometry(0.55, 24, 18),
  new THREE.MeshStandardMaterial({ color: '#b9b2a4', metalness: 0.15, roughness: 0.7 })
);
moon.position.set(4.1, 1.0, 0);
moonPivot.add(moon);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(22, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#10151b', roughness: 0.9 })
);
scene.add(floor);

[[4.6, 1.4, -2.4, 0.5], [-4.9, 0.9, -3.6, 0.7], [3.2, 0.6, 3.4, 0.35]].forEach(([x, y, z, s], i) => {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.4, 0),
    new THREE.MeshStandardMaterial({ color: '#2a333c', roughness: 0.85 })
  );
  rock.position.set(x, y, z);
  rock.scale.setScalar(s);
  rock.rotation.set(i * 1.3, i * 2.1, i * 0.7);
  scene.add(rock);
});

// Post: render, then the dot-matrix pass.
const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const printPass = new ShaderPass(DotMatrixShader);
printPass.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
composer.addPass(printPass);

// Scroll feeds the paper.
const feed = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(feed, { progress: 1, ease: 'none', duration: 1 }, 0);

function apply(progress, time) {
  const total = Math.min(1, progress * REVEAL_HEADSTART) * ROWS;
  printPass.uniforms.uRow.value = Math.floor(total);
  printPass.uniforms.uHeadX.value = total % 1;
  printPass.uniforms.uProg.value = progress;
  printPass.uniforms.uTime.value = time;

  planet.rotation.y = 0.5 + progress * 2.8;
  moonPivot.rotation.y = 0.6 + progress * 3.2;
  ring.rotation.z = 0.18 + progress * 0.5;

  const line = Math.min(ROWS, Math.round(total));
  readoutEl.innerHTML = `LINE <b>${String(line).padStart(2, '0')}/${ROWS}</b> · FEED <b>${String(
    Math.round(progress * 100)
  ).padStart(3, '0')}%</b>`;
}

apply(0, 0);
composer.render();

renderer.setAnimationLoop((time) => {
  apply(feed.progress, time / 1000);
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  printPass.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
});
