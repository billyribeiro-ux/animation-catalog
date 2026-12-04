/**
 * Particle spiral galaxy. Twenty thousand stars each carry a scatter position and a slot on
 * a spiral arm; the vertex shader mixes between the two under scroll progress, winding the
 * arms as the disc forms and staggering formation from the core outward, while a slow
 * ambient spin keeps the galaxy alive between stops.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the formation lags behind the scroll
const STARS = 20000; // particle count
const ARMS = 2; // spiral arms
const RADIUS = 11; // disc radius in world units
const WIND = 14; // radians the arms wind up at full formation
const SCATTER_R = 13; // radius of the starting cloud
const TILT = { x: -0.92, z: 0.16 }; // presentation tilt of the disc
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const formationEl = document.querySelector('[data-formation]');
const windEl = document.querySelector('[data-wind]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04050a);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 2.5, 16);

const uniforms = {
  uProgress: { value: 0 },
  uTime: { value: 0 },
  uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
};

const positions = new Float32Array(STARS * 3);
const data = new Float32Array(STARS * 4);
for (let i = 0; i < STARS; i++) {
  const t = Math.pow(Math.random(), 1.6); // denser core, thinner rim
  const spread = 0.34 + t * 0.42; // arms smear outward
  const gauss = Math.random() + Math.random() - 1;
  data[i * 4 + 0] = t;
  data[i * 4 + 1] = ((i % ARMS) / ARMS) * Math.PI * 2 + gauss * spread;
  data[i * 4 + 2] = 0.55 + Math.random() * 0.9;
  data[i * 4 + 3] = Math.random() * 100;
  const a = Math.random() * Math.PI * 2;
  const b = Math.acos(2 * Math.random() - 1);
  const r = SCATTER_R * Math.cbrt(Math.random());
  positions[i * 3 + 0] = r * Math.sin(b) * Math.cos(a);
  positions[i * 3 + 1] = r * Math.sin(b) * Math.sin(a) * 0.7;
  positions[i * 3 + 2] = r * Math.cos(b);
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aData', new THREE.BufferAttribute(data, 4));

const material = new THREE.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec4 aData;
    uniform float uProgress;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vGlow;

    float hashf(float n) { return fract(sin(n) * 43758.5453123); }

    void main() {
      float t = aData.x;
      float arm = aData.y;
      float size = aData.z;
      float phase = aData.w;

      float form = clamp(uProgress * 1.4 - t * 0.4, 0.0, 1.0);
      form = form * form * (3.0 - 2.0 * form);

      float radius = 0.35 + t * ${RADIUS.toFixed(1)};
      float ang = arm + t * ${WIND.toFixed(1)} * uProgress + uTime * 0.05 + uProgress * 2.6;
      vec3 spiral;
      spiral.x = cos(ang) * radius;
      spiral.z = sin(ang) * radius;
      spiral.y = (hashf(phase * 17.13) - 0.5) * (1.1 - t * 0.85) + sin(ang * 3.0 + t * 9.0) * 0.14;
      spiral += position * 0.05;
      vec3 pos = mix(position, spiral, form);

      float wave = 0.5 + 0.5 * sin(t * 11.0 - uProgress * 6.5 + arm * 1.9 + phase);
      vGlow = mix(1.9, 0.85, t) * mix(0.7, wave, 0.55) * mix(0.45, 1.0, form);
      vec3 warm = vec3(1.0, 0.84, 0.58);
      vec3 cool = vec3(0.6, 0.72, 1.0);
      vColor = mix(warm, cool, smoothstep(0.04, 0.6, t + (hashf(phase * 3.17) - 0.5) * 0.3));

      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = size * uPixelRatio * clamp(90.0 / -mv.z, 0.4, 3.4);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vGlow;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = smoothstep(0.5, 0.06, d);
      gl_FragColor = vec4(vColor * vGlow, a * 0.9);
    }
  `,
});

const points = new THREE.Points(geometry, material);
points.frustumCulled = false;

const group = new THREE.Group();
group.add(points);
group.rotation.set(TILT.x, 0, TILT.z);
scene.add(group);

// Core glow that brightens as the bulge condenses.
const glowCanvas = document.createElement('canvas');
glowCanvas.width = glowCanvas.height = 128;
const gctx = glowCanvas.getContext('2d');
const grad = gctx.createRadialGradient(64, 64, 0, 64, 64, 64);
grad.addColorStop(0, 'rgba(255, 216, 154, 0.9)');
grad.addColorStop(0.35, 'rgba(255, 178, 110, 0.35)');
grad.addColorStop(1, 'rgba(255, 160, 90, 0)');
gctx.fillStyle = grad;
gctx.fillRect(0, 0, 128, 128);
const coreMat = new THREE.SpriteMaterial({
  map: new THREE.CanvasTexture(glowCanvas),
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  opacity: 0,
});
const core = new THREE.Sprite(coreMat);
core.scale.setScalar(6.5);
group.add(core);

// Static far-field stars for depth.
{
  const bg = [];
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * Math.PI * 2;
    const b = Math.acos(2 * Math.random() - 1);
    const r = 70 + Math.random() * 80;
    bg.push(r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a));
  }
  const bgGeo = new THREE.BufferGeometry();
  bgGeo.setAttribute('position', new THREE.Float32BufferAttribute(bg, 3));
  scene.add(
    new THREE.Points(
      bgGeo,
      new THREE.PointsMaterial({
        color: 0xaebadd,
        size: 1.3,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    )
  );
}

const state = { p: 0 };

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      uniforms.uProgress.value = p;
      formationEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      windEl.textContent = `${((p * WIND) / Math.PI).toFixed(2)}\u03c0 RAD`;
      gsap.set(fill, { scaleX: p });
      state.p = p;
    },
  },
}).to(state, { p: 1, duration: 1 }, 0);

renderer.setAnimationLoop((time) => {
  uniforms.uTime.value = time / 1000;
  coreMat.opacity = Math.max(0, Math.min(1, (state.p - 0.12) / 0.4)) * 0.85;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 1.5);
});
