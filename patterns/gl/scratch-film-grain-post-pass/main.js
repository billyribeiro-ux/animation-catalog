/**
 * Film-damage post pass. The scene renders once into the composer, then a single ShaderPass
 * grades it to sepia and applies everything that makes footage look archival: per-frame hash
 * grain, exposure flicker quantised to the projector's frame rate, two hairline scratches
 * that drift down the gate and break into segments, and dust specks. Everything is a pure
 * function of time, so the damage animates without any state.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_RATE = 18; // projector cadence: flicker steps and the timecode
const GRAIN = 0.11; // peak grain amplitude
const SEPIA = 0.82; // 0 keeps scene colour, 1 is full sepia grade
const FLICKER = 0.1; // peak exposure wobble per projected frame
const SPIN = 0.22; // radians per second the knot turns
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tcEl = document.querySelector('[data-tc]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#191512');
scene.fog = new THREE.FogExp2('#191512', 0.045);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 80);

// Studio set: a turning knot on a pedestal, two spheres, warm key and cool fill.
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.15, 0.42, 160, 24),
  new THREE.MeshStandardMaterial({ color: 0xd8c9ae, metalness: 0.85, roughness: 0.3 })
);
knot.position.y = 2.4;
scene.add(knot);

const pedestal = new THREE.Mesh(
  new THREE.BoxGeometry(1.5, 1.1, 1.5),
  new THREE.MeshStandardMaterial({ color: 0x241d16, roughness: 0.8 })
);
pedestal.position.y = 0.55;
scene.add(pedestal);

const sphereA = new THREE.Mesh(
  new THREE.SphereGeometry(0.5, 32, 24),
  new THREE.MeshStandardMaterial({ color: 0xb09a78, metalness: 0.6, roughness: 0.35 })
);
sphereA.position.set(-2.2, 0.5, 1.1);
const sphereB = new THREE.Mesh(
  new THREE.SphereGeometry(0.38, 32, 24),
  new THREE.MeshStandardMaterial({ color: 0x8f7a5c, metalness: 0.5, roughness: 0.45 })
);
sphereB.position.set(2.3, 0.38, 0.6);
scene.add(sphereA, sphereB);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(30, 48),
  new THREE.MeshStandardMaterial({ color: 0x1d1813, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

scene.add(new THREE.HemisphereLight(0x5a4a38, 0x191512, 0.7));
const keyLight = new THREE.DirectionalLight(0xffd9b0, 2.2);
keyLight.position.set(4, 6, 3);
scene.add(keyLight);
const fill = new THREE.DirectionalLight(0x8fa3c0, 0.5);
fill.position.set(-4, 3, -2);
scene.add(fill);

// The damage pass.
const FilmShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uGrain: { value: GRAIN },
    uSepia: { value: SEPIA },
    uFlicker: { value: FLICKER },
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
    uniform vec2 uRes;
    uniform float uGrain;
    uniform float uSepia;
    uniform float uFlicker;
    varying vec2 vUv;
    float hash1(float n) { return fract(sin(n) * 43758.5453123); }
    float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float frame = floor(uTime * 18.0);

      // Sepia grade off the luminance.
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 toned = vec3(lum) * vec3(1.18, 1.0, 0.76) + vec3(0.045, 0.02, 0.0);
      col = mix(col, toned, uSepia);

      // Gate flicker: exposure re-rolls every projected frame, plus a slow arc wander.
      float flick = 1.0 + (hash1(frame) - 0.5) * 2.0 * uFlicker + sin(uTime * 2.3) * 0.02;
      col *= flick;

      // Grain re-rolls every projected frame at screen resolution.
      float g = hash21(vUv * uRes + vec2(frame * 13.1, frame * 7.7)) - 0.5;
      col += g * uGrain;

      // Two hairline scratches drifting down the gate, broken into segments.
      for (int k = 0; k < 2; k++) {
        float fk = float(k);
        float x = fract(0.31 + fk * 0.47 + uTime * (0.010 + fk * 0.007));
        float w = 0.0016 + 0.0009 * hash1(fk + 3.0);
        float line = 1.0 - smoothstep(0.0, w * 2.4, abs(vUv.x - x));
        float seg = step(0.35, hash21(vec2(floor(vUv.y * 140.0), floor(uTime * 6.0) + fk * 10.0)));
        col = mix(col, vec3(0.96, 0.93, 0.86), line * seg * 0.5);
      }

      // Dust specks, re-rolled at the projector cadence.
      float dust = step(0.9987, hash21(floor(vUv * vec2(240.0, 135.0)) + frame));
      col += dust * 0.4;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());
const filmPass = new ShaderPass(FilmShader);
composer.addPass(filmPass);

const bufferSize = new THREE.Vector2();
const syncSizes = () => {
  renderer.getDrawingBufferSize(bufferSize);
  filmPass.uniforms.uRes.value.copy(bufferSize);
};
syncSizes();

const pad = (n) => String(n).padStart(2, '0');

function renderFrame(ms) {
  const t = ms / 1000;
  knot.rotation.y = t * SPIN;
  knot.rotation.x = Math.sin(t * 0.13) * 0.25;
  camera.position.set(Math.sin(t * 0.07) * 0.4, 2.5, 7.4);
  camera.lookAt(0, 2.0, 0);

  filmPass.uniforms.uTime.value = t;
  const frames = t * FRAME_RATE;
  const tc = `REEL 07 · TC ${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(Math.floor(t % 60))}:${pad(Math.floor(frames % FRAME_RATE))}`;
  tcEl.textContent = tc;

  composer.render();
}

renderer.setAnimationLoop(renderFrame);
renderFrame(0); // one synchronous frame so the first capture never meets a blank canvas

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  syncSizes();
});
