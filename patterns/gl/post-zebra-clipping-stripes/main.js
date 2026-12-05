/**
 * Zebra clipping stripes. The scene renders into a half-float target so highlights keep
 * their over-unity values; a full-screen pass multiplies by a scroll-driven exposure,
 * hard-clips the result the way a sensor would, and flags every pixel past the zebra level
 * with marching 45-degree stripes, the way a cinema camera flags overexposure. A HUD chip
 * reads out the EV the scroll has dialed in.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;
const EXPOSURE_BASE = 0.9;  // exposure at EV 0
const EXPOSURE_PEAK = 1.5;  // extra at mid-scroll: about EV +1.4
const ZEBRA_LEVEL = 0.95;   // fraction of full well where the zebras start
const STRIPE_FREQ = 14.0;   // stripe cycles across the frame diagonal
const MARCH = 24.0;         // stripe phase travel over the full scroll
const RT_SCALE = 0.75;      // resolution fraction of the half-float target
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const evEl = document.querySelector('[data-ev]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// A bright, backlit studio: a hot window panel and a practical lamp give the sensor
// highlights worth flagging; matte pieces keep midtones for the exposure to eat through.
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9d5cb');
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: 0xb8b4aa, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), new THREE.MeshStandardMaterial({ color: 0xc9c4b8, roughness: 1 }));
backWall.position.set(0, 8, -10);
scene.add(backWall);

const windowPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.7), new THREE.MeshBasicMaterial({ color: 0xffffff }));
windowPanel.position.set(-4.6, 3.1, -6.2);
windowPanel.rotation.y = 0.55;
scene.add(windowPanel);
const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.0, 0.12), new THREE.MeshStandardMaterial({ color: 0x3a352c, roughness: 0.7 }));
frame.position.set(-4.75, 3.0, -6.45);
frame.rotation.y = 0.55;
scene.add(frame);

const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), new THREE.MeshBasicMaterial({ color: 0xfff4dc }));
lamp.position.set(3.1, 2.6, -1.6);
scene.add(lamp);
const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.3, 10), new THREE.MeshStandardMaterial({ color: 0x2e2a24, roughness: 0.6, metalness: 0.3 }));
stand.position.set(3.1, 1.15, -1.6);
scene.add(stand);

const table = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.16, 2.2), new THREE.MeshStandardMaterial({ color: 0x6b6255, roughness: 0.8 }));
table.position.set(0.2, 1.0, -1.4);
scene.add(table);

const vasePoints = [[0.02, 0], [0.3, 0.05], [0.4, 0.5], [0.28, 1.0], [0.2, 1.3], [0.28, 1.7], [0.22, 1.9], [0.3, 2.0]].map(([r, y]) => new THREE.Vector2(r, y));
const vase = new THREE.Mesh(new THREE.LatheGeometry(vasePoints, 40), new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.5 }));
vase.position.set(-0.9, 1.08, -1.4);
scene.add(vase);
const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 40, 28), new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.25, metalness: 0.15 }));
orb.position.set(0.9, 1.72, -1.2);
scene.add(orb);
const cube = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshStandardMaterial({ color: 0x26221c, roughness: 0.6 }));
cube.position.set(2.0, 1.43, -1.6);
cube.rotation.y = 0.6;
scene.add(cube);

scene.add(new THREE.AmbientLight(0xfff4e4, 0.5));
const key = new THREE.DirectionalLight(0xfff2df, 1.1);
key.position.set(-4, 6, 2);
scene.add(key);
const bounce = new THREE.DirectionalLight(0xe8f0ff, 0.3);
bounce.position.set(4, 3, 5);
scene.add(bounce);

// Half-float target: the sensor's raw values must survive past 1.0 for the zebras to read.
function makeRT() {
  return new THREE.WebGLRenderTarget(
    Math.max(2, Math.round(window.innerWidth * RT_SCALE)),
    Math.max(2, Math.round(window.innerHeight * RT_SCALE)),
    { type: THREE.HalfFloatType },
  );
}
let rt = makeRT();

const uniforms = {
  tScene: { value: rt.texture },
  uExposure: { value: EXPOSURE_BASE },
  uZebra: { value: ZEBRA_LEVEL },
  uFreq: { value: STRIPE_FREQ },
  uPhase: { value: 0 },
};
const post = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tScene;
    uniform float uExposure;
    uniform float uZebra;
    uniform float uFreq;
    uniform float uPhase;

    float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

    void main() {
      vec3 lin = texture2D(tScene, vUv).rgb * uExposure;
      float e = luma(lin); // the pre-clip sensor value
      vec3 col = pow(min(lin, vec3(1.0)), vec3(0.4545));

      // marching 45-degree stripes over everything the sensor would clip
      float flag = smoothstep(uZebra, uZebra + 0.05, e);
      float stripes = step(0.5, 0.5 + 0.5 * sin((vUv.x + vUv.y) * uFreq * 6.28318 + uPhase));
      col = mix(col, col * 0.12, flag * stripes * 0.85);

      // a thin bright rim marks the clipping boundary, like a focus-peaking overlay
      float edge = smoothstep(uZebra - 0.015, uZebra, e) * (1.0 - smoothstep(uZebra, uZebra + 0.05, e));
      col += vec3(1.0, 0.85, 0.55) * edge * 0.6;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
})));

const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const exposure = EXPOSURE_BASE + EXPOSURE_PEAK * Math.sin(self.progress * Math.PI);
      const ev = Math.log2(exposure / EXPOSURE_BASE);
      evEl.textContent = `+${ev.toFixed(1)}`;
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const orbit = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const p = move.progress;
  const angle = -0.45 + p * 0.9;
  orbit.set(Math.sin(angle) * 8.2, 2.4 + p * 0.4, Math.cos(angle) * 8.2);
  camera.position.copy(orbit);
  camera.lookAt(0, 1.6, -1.2);
  uniforms.uExposure.value = EXPOSURE_BASE + EXPOSURE_PEAK * Math.sin(p * Math.PI);
  uniforms.uPhase.value = p * MARCH;
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(post, postCam);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  rt.dispose();
  rt = makeRT();
  uniforms.tScene.value = rt.texture;
});
