/**
 * Anamorphic stretch reveal. A hidden word is sliced across a hedge of 132 tall thin fins.
 * Each fragment casts a ray from the camera through its world position onto a virtual image
 * plane behind the hedge and samples the word there — the classic anamorphic billboard. From
 * the hedge's single magic point the slices line up and the word resolves; from anywhere else
 * adjacent fins sample wildly different slices and the wall reads as streaks. Scroll swings
 * the camera along a spline that ends exactly at the magic point.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the camera lags behind the scroll
const WORD = 'HELLO';
const FIN_COUNT = 132; // fins in the hedge
const ARRAY_W = 8.6; // hedge width in world units
const FIN_H = 3.5; // fin height in world units
const MAGIC = new THREE.Vector3(0, 1.8, 7.0); // the single true viewpoint
const PLANE_Z = -2.8; // z of the virtual image plane behind the hedge
const CAMERA_STOPS = [
  [8.2, 3.4, 5.2],
  [4.6, 2.6, 5.6],
  [0, 1.8, 7.0], // exactly the magic point
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const vantageEl = document.querySelector('[data-vantage]');

function makeTextTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 416;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 300;
  g.font = `900 ${size}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  size = Math.max(80, Math.floor(size * Math.min(1, 950 / g.measureText(WORD).width)));
  g.font = `900 ${size}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  g.fillStyle = '#fff';
  g.fillText(WORD, 512, 212);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

// Virtual plane geometry: from the magic point, the hedge maps exactly onto this plane.
const scale = (MAGIC.z - PLANE_Z) / MAGIC.z;
const planeW = scale * ARRAY_W;
const planeH = scale * FIN_H;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050609');
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);

// Build the hedge: one merged geometry, each fin yawed to face the magic point.
const finGeos = [];
for (let i = 0; i < FIN_COUNT; i++) {
  const x = -ARRAY_W / 2 + ((i + 0.5) * ARRAY_W) / FIN_COUNT;
  const yaw = Math.atan2(MAGIC.x - x, MAGIC.z);
  const g = new THREE.BoxGeometry(0.065, FIN_H, 0.024);
  const m = new THREE.Matrix4().makeRotationY(yaw);
  m.setPosition(x, MAGIC.y, 0);
  g.applyMatrix4(m);
  finGeos.push(g);
}
const fins = new THREE.Mesh(
  mergeGeometries(finGeos),
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uText: { value: makeTextTexture() },
      uPlane: { value: new THREE.Vector4(-planeW / 2, MAGIC.y - planeH / 2, planeW, planeH) },
      uPlaneZ: { value: PLANE_Z },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vW;
      varying vec3 vN;
      uniform sampler2D uText;
      uniform vec4 uPlane;
      uniform float uPlaneZ;

      void main() {
        vec3 dir = vW - cameraPosition;
        float img = 0.0;
        if (abs(dir.z) > 0.0005) {
          float t = (uPlaneZ - cameraPosition.z) / dir.z;
          if (t > 0.0) {
            vec2 uv = (cameraPosition.xy + dir.xy * t - uPlane.xy) / uPlane.zw;
            if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
              img = texture2D(uText, uv).r;
            }
          }
        }
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float facing = abs(dot(n, v));
        vec3 col = vec3(0.05, 0.055, 0.06) * (0.5 + facing * 0.8);
        vec3 r = reflect(-v, n);
        float glint = pow(max(dot(r, normalize(vec3(0.3, 0.6, 0.7))), 0.0), 30.0);
        col += vec3(0.35, 0.4, 0.45) * glint * 0.6;
        col += vec3(1.0, 0.92, 0.78) * (img * 1.5 + pow(img, 3.0) * 0.8);
        col += vec3(0.4, 0.45, 0.5) * pow(img, 6.0) * 0.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(fins);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 50),
  new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vW;
      void main() {
        float glow = exp(-length(vW.xz - vec2(0.0, 2.5)) * 0.18) * 0.8;
        vec3 col = mix(vec3(0.016, 0.02, 0.028), vec3(0.05, 0.07, 0.1), glow);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const lookTarget = new THREE.Vector3(0, 1.8, 0);

// Dwell easing: linger on each vantage, travel smoothly between them.
const dwell = (p) => {
  const scaled = p * (CAMERA_STOPS.length - 1);
  const segment = Math.min(CAMERA_STOPS.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (CAMERA_STOPS.length - 1);
};

const move = { progress: 0 };
gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      move.progress = self.progress;
    },
  },
}).to(move, { progress: 1, ease: 'none' }, 0);

renderer.setAnimationLoop(() => {
  const p = dwell(move.progress);
  cameraPath.getPointAt(p, camera.position);
  camera.lookAt(lookTarget);
  const yaw = Math.abs(Math.atan2(camera.position.x, camera.position.z)) * (180 / Math.PI);
  vantageEl.innerHTML = `vantage ${String(Math.round(yaw)).padStart(3, '0')}°<br /><b>true point 000°</b>`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
