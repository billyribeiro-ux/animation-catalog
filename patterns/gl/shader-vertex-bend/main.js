/**
 * Vertex bend. Every vertex swings on a circular path around one shared centre of
 * curvature: a point at distance x along the panel rotates by x times the curvature, so
 * cross-sections stay rigid and the panel bends like paper instead of stretching. The
 * surface print is a canvas texture, redrawn once the page fonts are ready, and a
 * scrubbed timeline drives the curvature while the camera arcs gently with it.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the bend lags behind the scroll
const BEND_MAX = 0.34; // curvature at full scroll; the reciprocal of the bend radius
const HALF_WIDTH = 4.6; // half the panel width, matching the geometry below
const CAM_DIST = 10.6;
const CAM_HEIGHT = 1.35;
const CAM_ORBIT = 0.44; // radians the camera arcs across the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readoutValue = document.querySelector('[data-value]');
const readoutFill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);

// The panel print: grid, accent bars and a headline drawn once the fonts are in.
const PANEL_W = 1024;
const PANEL_H = 600;
const panelCanvas = document.createElement('canvas');
panelCanvas.width = PANEL_W;
panelCanvas.height = PANEL_H;
const texture = new THREE.CanvasTexture(panelCanvas);

function drawPanel() {
  const g = panelCanvas.getContext('2d');
  g.fillStyle = '#123330';
  g.fillRect(0, 0, PANEL_W, PANEL_H);
  g.strokeStyle = 'rgba(126, 240, 207, 0.14)';
  g.lineWidth = 2;
  for (let i = 1; i < 12; i++) {
    g.beginPath();
    g.moveTo((PANEL_W / 12) * i, 0);
    g.lineTo((PANEL_W / 12) * i, PANEL_H);
    g.stroke();
  }
  for (let j = 1; j < 8; j++) {
    g.beginPath();
    g.moveTo(0, (PANEL_H / 8) * j);
    g.lineTo(PANEL_W, (PANEL_H / 8) * j);
    g.stroke();
  }
  g.fillStyle = '#7ef0cf';
  g.fillRect(0, 0, PANEL_W, 12);
  g.fillRect(0, PANEL_H - 12, PANEL_W, 12);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f0e8d6';
  g.font = 'italic 300 300px Lora, Georgia, serif';
  g.fillText('arc', PANEL_W / 2, PANEL_H * 0.4);
  g.font = '500 40px Inter, Helvetica, sans-serif';
  g.fillStyle = 'rgba(240, 232, 214, 0.75)';
  g.fillText('A R C   B U R E A U', PANEL_W / 2, PANEL_H * 0.58);
  texture.needsUpdate = true;
}
drawPanel();
document.fonts.ready.then(drawPanel);

const uniforms = {
  uProgress: { value: 0 },
  uBendMax: { value: BEND_MAX },
  uMap: { value: texture },
};

const geometry = new THREE.PlaneGeometry(HALF_WIDTH * 2, 5.4, 96, 60);
const material = new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,
  vertexShader: `
    uniform float uProgress;
    uniform float uBendMax;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    varying float vArc;
    void main() {
      vUv = uv;
      float t = uProgress * uProgress * (3.0 - 2.0 * uProgress);
      float k = max(t * uBendMax, 1e-4);
      float r = 1.0 / k;
      float a = position.x * k;
      float sa = sin(a);
      float ca = cos(a);
      vec3 p = position;
      p.x = (r - position.y) * sa;
      p.y = r - (r - position.y) * ca;
      vArc = t;
      vec3 n = normal;
      n.xy = vec2(n.x * ca - n.y * sa, n.x * sa + n.y * ca);
      vN = normalMatrix * n;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    varying float vArc;
    void main() {
      vec3 tex = texture2D(uMap, vUv).rgb;
      vec3 N = normalize(vN);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(vV);
      vec3 L = normalize(vec3(0.32, 0.58, 0.75));
      float diff = max(dot(N, L), 0.0);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
      vec3 col = tex * (0.5 + 0.56 * diff);
      col += vec3(0.42, 0.95, 0.8) * fres * (0.14 + 0.3 * vArc);
      vec3 H = normalize(L + V);
      col += vec3(1.0) * pow(max(dot(N, H), 0.0), 26.0) * 0.16;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const panel = new THREE.Mesh(geometry, material);
panel.frustumCulled = false;
scene.add(panel);

const ease = (x) => x * x * (3 - 2 * x);

const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const degrees = Math.round((ease(self.progress) * BEND_MAX * HALF_WIDTH * 180) / Math.PI);
      readoutValue.textContent = String(degrees).padStart(3, '0') + '°';
      gsap.set(readoutFill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1 }, 0);

function updateCamera(p) {
  const azimuth = -0.22 + p * CAM_ORBIT;
  camera.position.set(Math.sin(azimuth) * CAM_DIST, CAM_HEIGHT, Math.cos(azimuth) * CAM_DIST);
  camera.lookAt(0, 1.2, 0);
}

renderer.setAnimationLoop(() => {
  uniforms.uProgress.value = state.p;
  updateCamera(state.p);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
