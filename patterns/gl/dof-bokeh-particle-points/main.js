/**
 * Depth-of-field bokeh on a particle field. Each point measures its view-space depth against
 * the focal distance in the vertex shader: the circle of confusion scales the disc up and
 * dims its core, and the fragment shader draws a soft disc with a brighter rim — the classic
 * bokeh look. The camera orbits and the focal plane breathes, so particles bloom in and out
 * of focus continuously. No depth texture, no blur pass: it is all in the point sprite.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 11000; // particles in the field
const FIELD_R = 26; // radius of the particle disc
const ORBIT_SPEED = 0.07; // radians per second around the field
const APERTURE = 0.16; // circle-of-confusion growth per metre out of focus
const FOCUS_BREATH = 0.9; // metres the focal plane breathes in and out
const BREATH_SPEED = 0.5; // speed of the breathing
const POINT_CAP = 64; // largest bokeh disc, in device pixels
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const focusEl = document.querySelector('[data-focus]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04151c');
scene.fog = new THREE.FogExp2('#04151c', 0.012);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120);

// The field: denser toward the middle, gold near the harbour light, teal at the rim.
const gold = new THREE.Color('#ffc37e');
const teal = new THREE.Color('#5ad1c8');
const tint = new THREE.Color();
const positions = new Float32Array(COUNT * 3);
const colors = new Float32Array(COUNT * 3);
const sizes = new Float32Array(COUNT);
for (let i = 0; i < COUNT; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = FIELD_R * Math.pow(Math.random(), 0.65);
  positions[i * 3] = Math.cos(a) * r;
  positions[i * 3 + 1] = -3 + Math.random() * 11 + Math.sin(a * 3.0) * 1.2;
  positions[i * 3 + 2] = Math.sin(a) * r;
  tint.lerpColors(gold, teal, Math.min(1, r / FIELD_R));
  const hero = Math.random() < 0.02;
  const gain = (0.45 + Math.random() * 0.35) * (hero ? 1.2 : 1);
  colors[i * 3] = tint.r * gain;
  colors[i * 3 + 1] = tint.g * gain;
  colors[i * 3 + 2] = tint.b * gain;
  sizes[i] = hero ? 0.42 + Math.random() * 0.18 : 0.10 + Math.pow(Math.random(), 2) * 0.14;
}
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

const material = new THREE.ShaderMaterial({
  uniforms: {
    uFocus: { value: 15 },
    uAperture: { value: APERTURE },
    uPixelH: { value: 720 },
    uPointCap: { value: POINT_CAP },
  },
  vertexShader: /* glsl */ `
    uniform float uFocus;
    uniform float uAperture;
    uniform float uPixelH;
    uniform float uPointCap;
    attribute float aSize;
    attribute vec3 aColor;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float depth = max(1.0, -mv.z);
      float coc = abs(depth - uFocus) * uAperture;
      float px = aSize * (uPixelH / depth) * (1.0 + coc * 2.8);
      gl_PointSize = clamp(px, 1.0, uPointCap);
      gl_Position = projectionMatrix * mv;
      vColor = aColor;
      vAlpha = (1.0 / (1.0 + coc * 1.4)) * smoothstep(48.0, 26.0, depth);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0;
      float d = length(q);
      if (d > 1.0) discard;
      float disc = 1.0 - smoothstep(0.45, 1.0, d);
      float rim = smoothstep(0.3, 0.85, d) * (1.0 - smoothstep(0.85, 1.0, d));
      float alpha = (disc * 0.16 + rim * 0.42) * vAlpha;
      gl_FragColor = vec4(vColor, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
scene.add(new THREE.Points(geometry, material));

// A harbour spire at the centre of the field: sharp when the focal plane crosses it.
const spire = new THREE.Mesh(
  new THREE.CylinderGeometry(0.22, 0.3, 5.6, 16),
  new THREE.MeshBasicMaterial({ color: 0xffd9a0 })
);
spire.position.y = 2.8;
scene.add(spire);
const lamp = new THREE.PointLight(0xffc37e, 26, 30, 2);
lamp.position.set(0, 5.4, 0);
scene.add(lamp);

const lookTarget = new THREE.Vector3(0, 2.2, 0);
const updatePixelScale = () => {
  material.uniforms.uPixelH.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
};
updatePixelScale();

function renderFrame(ms) {
  const t = ms / 1000;
  const a = t * ORBIT_SPEED;
  camera.position.set(Math.cos(a) * 15, 3.4 + Math.sin(t * 0.13) * 0.9, Math.sin(a) * 15);
  camera.lookAt(lookTarget);
  const focus = camera.position.distanceTo(lookTarget) + Math.sin(t * BREATH_SPEED) * FOCUS_BREATH;
  material.uniforms.uFocus.value = focus;
  focusEl.textContent = `${focus.toFixed(1)} m`;
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(renderFrame);
renderFrame(0); // one synchronous frame so the first capture never meets a blank canvas

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updatePixelScale();
});
