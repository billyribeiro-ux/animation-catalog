/**
 * Dot-screen post pass with an animating dot pitch.
 *
 * Pass 1 renders a small lit scene (a spinning knot and an orbiting satellite on cream paper)
 * into a render target. Pass 2 reprints that buffer through a halftone shader: a rotated grid
 * of cells where the dot radius carries the tone — dark pixels print big ink dots, bright
 * pixels print paper. The dot pitch breathes from fine to coarse on a slow sine and the grid
 * angle drifts, so the same spinning geometry reads as a living print run.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PITCH_RANGE = [6, 13]; // dot pitch in device pixels, fine to coarse
const PITCH_PERIOD = 12.0; // seconds for one fine→coarse→fine breath
const ANGLE_DRIFT = 0.06; // radians per second the grid rotates
const INK = '#241d14';
const PAPER = '#f0e8d9';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const pitchOut = document.querySelector('[data-pitch]');
const angleOut = document.querySelector('[data-angle]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe8d9');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.2, 6.6);

scene.add(new THREE.AmbientLight('#fff6e8', 1.8));
const key = new THREE.DirectionalLight('#ffe6c4', 3.4);
key.position.set(-3.5, 4.5, 3);
scene.add(key);
const rim = new THREE.DirectionalLight('#8fc0d2', 2.4);
rim.position.set(4, -2.5, -3);
scene.add(rim);

const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.15, 0.4, 200, 36),
  new THREE.MeshStandardMaterial({ color: '#49635b', roughness: 0.38, metalness: 0.15 })
);
scene.add(knot);

const satellite = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.42, 0),
  new THREE.MeshStandardMaterial({ color: '#c25e30', roughness: 0.5, metalness: 0.1, flatShading: true })
);
scene.add(satellite);

let renderTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight);

// Pass 2: the halftone reprint, gamma-corrected here because the target is linear.
const halftoneMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTex: { value: renderTarget.texture },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uPitch: { value: 12.0 },
    uAngle: { value: 0.21 },
    uInk: { value: new THREE.Color(INK) },
    uPaper: { value: new THREE.Color(PAPER) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D uTex;
    uniform vec2 uRes;
    uniform float uPitch;
    uniform float uAngle;
    uniform vec3 uInk;
    uniform vec3 uPaper;

    varying vec2 vUv;

    void main() {
      vec3 src = pow(texture2D(uTex, vUv).rgb, vec3(2.2)); // linear → perceptual for tone
      float luma = dot(src, vec3(0.299, 0.587, 0.114));

      // Rotated dot grid: cell coordinates in pitch units.
      vec2 p = (vUv * uRes) / max(uPitch, 2.0);
      float ca = cos(uAngle);
      float sa = sin(uAngle);
      p = mat2(ca, -sa, sa, ca) * p;
      vec2 cell = fract(p) - 0.5;
      float d = length(cell);

      // Dark ink prints the biggest dots.
      float radius = sqrt(1.0 - clamp(luma, 0.0, 1.0)) * 0.7;
      float ink = 1.0 - smoothstep(radius - 0.06, radius + 0.03, d);

      vec3 col = mix(uPaper, uInk, ink);
      // A little colour memory of the source keeps it from feeling flat.
      col = mix(col, col * (0.55 + 0.9 * src), 0.2);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quadScene = new THREE.Scene();
const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), halftoneMaterial));

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();

  knot.rotation.x = t * 0.42;
  knot.rotation.y = t * 0.31;
  satellite.position.set(Math.cos(t * 0.6) * 3.1, Math.sin(t * 0.45) * 1.7, Math.sin(t * 0.6) * 1.2);
  satellite.rotation.set(t * 0.7, t * 0.9, 0);

  // The press breathes: pitch sweeps fine → coarse → fine, the grid slowly rotates.
  const pitch = PITCH_RANGE[0] + (PITCH_RANGE[1] - PITCH_RANGE[0]) * (0.5 + 0.5 * Math.sin((t / PITCH_PERIOD) * Math.PI * 2));
  halftoneMaterial.uniforms.uPitch.value = pitch;
  halftoneMaterial.uniforms.uAngle.value = 0.21 + t * ANGLE_DRIFT;
  pitchOut.textContent = `${String(Math.round(pitch)).padStart(3, '0')} px`;
  angleOut.textContent = `${String(Math.round((halftoneMaterial.uniforms.uAngle.value * 180) / Math.PI)).padStart(3, '0')}°`;

  renderer.setRenderTarget(renderTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(quadScene, quadCamera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderTarget.setSize(window.innerWidth, window.innerHeight);
  halftoneMaterial.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
  halftoneMaterial.uniforms.uTex.value = renderTarget.texture;
});
