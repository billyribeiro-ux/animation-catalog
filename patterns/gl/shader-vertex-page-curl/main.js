/**
 * Page curl through vertex bending.
 *
 * The sheet is one high-resolution plane. In the vertex shader every vertex that sits past
 * the curl front wraps around an invisible cylinder (a half turn, then it lies flat again
 * on top, face down), so the fold is pure geometry and the shading follows the real surface
 * normal. A scrubbed ScrollTrigger drives the front across the sheet.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
THREE.ColorManagement.enabled = false;

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7;         // seconds the curl lags behind the scroll
const SHEET_W = 3.6;       // sheet width, world units
const SHEET_D = 2.4;       // sheet depth, the direction the wave travels
const CURL_RADIUS = 0.26;  // radius of the invisible cylinder the sheet wraps around
const SHEET_SEGMENTS = 150;
const LIGHT_DIR = [-0.45, 0.85, 0.5];
const CAM_POS = [3.3, 2.95, 3.6];
const CAM_TARGET = [-0.45, 0.1, 0.0];
const FOV = 33;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(...CAM_POS);
camera.lookAt(...CAM_TARGET);

// Floor: a warm paper ground that fades into the page background so the canvas has no edge.
const floorMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec2 vXZ;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vXZ = w.xz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vXZ;
    void main() {
      float r = length(vXZ);
      vec3 col = mix(vec3(0.902, 0.882, 0.827), vec3(0.953, 0.937, 0.906), smoothstep(1.5, 15.0, r));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Soft contact shadow under the sheet; it loosens as the sheet lifts.
const shadowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uOpacity: { value: 0.3 } },
  vertexShader: /* glsl */ `
    varying vec2 vUvS;
    void main() {
      vUvS = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uOpacity;
    varying vec2 vUvS;
    void main() {
      float r = length(vUvS - 0.5) * 2.0;
      float a = (1.0 - smoothstep(0.15, 1.0, r)) * uOpacity;
      gl_FragColor = vec4(0.24, 0.21, 0.17, a);
    }
  `,
});
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4), shadowMat);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.012;
shadow.renderOrder = 1;
scene.add(shadow);

// The sheet: vertices past the curl front wrap around a cylinder of radius uRadius.
const blank = new THREE.DataTexture(new Uint8Array([242, 236, 225, 255]), 1, 1);
blank.needsUpdate = true;
const sheetUniforms = {
  uFront: { value: SHEET_D / 2 },
  uRadius: { value: CURL_RADIUS },
  uLightDir: { value: new THREE.Vector3(...LIGHT_DIR) },
  uMap: { value: blank },
};
const sheetMat = new THREE.ShaderMaterial({
  uniforms: sheetUniforms,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
    uniform float uFront;
    uniform float uRadius;
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    void main() {
      vUv = uv;
      vec3 p = position;
      float u = p.y - uFront;
      float theta = clamp(u / uRadius, 0.0, 3.14159265);
      float over = max(u - 3.14159265 * uRadius, 0.0);
      float st = sin(theta);
      float ct = cos(theta);
      if (u > 0.0) {
        p.y = uFront + uRadius * st + over;
        p.z = uRadius - uRadius * ct;
      }
      vec3 n = u > 0.0 ? vec3(0.0, -st, ct) : vec3(0.0, 0.0, 1.0);
      vWorldNormal = normalize(mat3(modelMatrix) * n);
      vec4 w = modelMatrix * vec4(p, 1.0);
      vWorldPos = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform vec3 uLightDir;
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    void main() {
      // gl_FrontFacing is winding-based and cannot see an in-plane flip, so detect the
      // paper's back geometrically: the printed side's normal points away from the eye.
      vec3 g = normalize(vWorldNormal);
      float facing = dot(g, normalize(cameraPosition - vWorldPos));
      vec3 n = facing < 0.0 ? -g : g;
      float diff = max(dot(n, normalize(uLightDir)), 0.0);
      vec3 col = texture2D(uMap, vUv).rgb * (0.40 + 0.68 * diff);
      if (facing < 0.0) {
        vec3 paper = vec3(0.937, 0.918, 0.878);
        col = mix(col, paper * (0.42 + 0.55 * diff), 0.72);
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sheet = new THREE.Mesh(
  new THREE.PlaneGeometry(SHEET_W, SHEET_D, SHEET_SEGMENTS, Math.round((SHEET_SEGMENTS * SHEET_D) / SHEET_W)),
  sheetMat
);
sheet.rotation.x = -Math.PI / 2;
sheet.position.y = 0.02;
sheet.frustumCulled = false;
sheet.renderOrder = 2;
scene.add(sheet);

new THREE.TextureLoader().load('/assets/abstract-05.jpg', (tex) => {
  sheetUniforms.uMap.value = tex;
});

// Scroll drives the curl front from the far edge to past the near edge.
const state = { progress: 0 };
const smooth01 = (x) => x * x * (3 - 2 * x);
const FRONT_START = SHEET_D / 2;
const FRONT_END = -SHEET_D / 2 - Math.PI * CURL_RADIUS;

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0') + '%';
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  const p = smooth01(state.progress);
  sheetUniforms.uFront.value = FRONT_START + (FRONT_END - FRONT_START) * p;
  shadowMat.uniforms.uOpacity.value = 0.3 - 0.14 * p;
  shadow.scale.set(1 + 0.18 * p, 1 + 0.3 * p, 1);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
