/**
 * Graphene sheet rolls itself into a carbon nanotube, scrubbed by scroll.
 *
 * The sheet is one plane whose vertex shader curls it: arc length s along the width maps to
 * angle s / R of curvature, with R shrinking from near-infinite (flat) to the tube radius as
 * scroll progress rises, so the sheet stays arc-length true while it wraps and the two seam
 * edges meet exactly at full roll. Normals are analytic, inner wraps darken like real
 * layered tube walls, and the closing seam lights up as it zips shut. Everything is a pure
 * function of scroll progress, so scrubbed frames settle cleanly.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the roll lags behind the scroll
const TUBE_R = 1.0; // radius of the finished tube (sheet width is its circumference)
const SHEET_LEN = 4.4; // length of the sheet along the tube axis
const SEGMENTS_X = 256; // resolution along the roll direction
const FLAT_RC = 42.0; // radius of curvature while flat (bigger = flatter)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-track]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b1016');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.25, 7.2);

/* Soft glow behind the sheet, baked once. */
{
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(128, 128, 4, 128, 128, 128);
  g.addColorStop(0, 'rgba(72, 168, 208, 0.30)');
  g.addColorStop(0.5, 'rgba(60, 120, 170, 0.10)');
  g.addColorStop(1, 'rgba(60, 120, 170, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  glow.position.set(0, 0, -3.6);
  glow.scale.set(11, 8, 1);
  scene.add(glow);
}

/* Hexagonal lattice texture, drawn with wrap-around copies so the seam is seamless. */
function buildHexTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 512;
  const c = cv.getContext('2d');
  c.fillStyle = '#1b2530';
  c.fillRect(0, 0, 1024, 512);
  const grad = c.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(110, 165, 205, 0.14)');
  grad.addColorStop(1, 'rgba(24, 36, 48, 0)');
  c.fillStyle = grad;
  c.fillRect(0, 0, 1024, 512);
  const r = 22;
  const hexW = Math.sqrt(3) * r;
  const rowH = 1.5 * r;
  const hexPath = (cx, cy) => {
    c.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 6 + (k * Math.PI) / 3;
      const px = cx + r * Math.cos(a);
      const py = cy + r * Math.sin(a);
      if (k === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  };
  let rowIdx = 0;
  for (let y = r; y < 512 + rowH; y += rowH, rowIdx++) {
    const offset = (rowIdx % 2) * hexW * 0.5;
    for (let x = 0; x < 1024 + hexW; x += hexW) {
      const cx = x + offset;
      const tint = Math.random();
      const stroke = tint > 0.982 ? 'rgba(170, 230, 255, 0.95)' : 'rgba(165, 195, 218, 0.55)';
      for (const wx of [cx - 1024, cx, cx + 1024]) {
        if (wx < -hexW || wx > 1024 + hexW) continue;
        if (tint > 0.965 && tint <= 0.982) {
          c.fillStyle = 'rgba(94, 224, 196, 0.13)';
          hexPath(wx, y);
          c.fill();
        } else if (tint > 0.945) {
          c.fillStyle = 'rgba(255, 122, 60, 0.11)';
          hexPath(wx, y);
          c.fill();
        }
        c.strokeStyle = stroke;
        c.lineWidth = 2;
        hexPath(wx, y);
        c.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

const uniforms = {
  uK: { value: 0 },
  uOffset: { value: 0 },
  uSeam: { value: 0 },
  uMap: { value: buildHexTexture() },
};
const WIDTH = TUBE_R * Math.PI * 2;
const tubeGroup = new THREE.Group();
scene.add(tubeGroup);

const sheetMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms,
  vertexShader: /* glsl */ `
    uniform float uK;
    uniform float uOffset;
    varying vec2 vUv;
    varying float vArc;
    varying vec3 vNrmW;
    varying vec3 vWpos;
    void main() {
      vUv = uv;
      float s = position.x + ${WIDTH.toFixed(4)} * 0.5;
      vArc = s;
      float curvature = mix(1.0 / ${FLAT_RC.toFixed(1)}, 1.0 / ${TUBE_R.toFixed(2)}, pow(uK, 1.5));
      float rc = 1.0 / curvature;
      float phi = s / rc;
      vec3 p;
      p.x = -${WIDTH.toFixed(4)} * 0.5 + rc * sin(phi) + uOffset;
      p.y = position.y;
      p.z = rc * cos(phi) - rc + uK;
      vNrmW = normalize(mat3(modelMatrix) * vec3(sin(phi), 0.0, cos(phi)));
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWpos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uK;
    uniform float uSeam;
    uniform sampler2D uMap;
    varying vec2 vUv;
    varying float vArc;
    varying vec3 vNrmW;
    varying vec3 vWpos;
    void main() {
      vec3 n = normalize(vNrmW);
      if (!gl_FrontFacing) n = -n;
      vec3 v = normalize(cameraPosition - vWpos);
      vec3 L = normalize(vec3(0.45, 0.75, 0.5));
      float dif = clamp(dot(n, L) * 0.6 + 0.48, 0.24, 1.0);
      vec3 base = texture2D(uMap, vUv).rgb;
      float core = mix(1.0, 0.36, uK * (1.0 - smoothstep(0.15, 2.6, vArc)));
      vec3 col = base * dif * core;
      float rim = pow(1.0 - abs(dot(n, v)), 2.6);
      col += vec3(0.4, 0.72, 0.9) * rim * 0.16;
      float edge = 1.0 - smoothstep(0.05, 0.18, min(vArc, ${WIDTH.toFixed(4)} - vArc));
      col += vec3(0.35, 0.95, 1.0) * edge * uSeam * 1.5;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sheetMesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, SHEET_LEN, SEGMENTS_X, 12), sheetMat);
tubeGroup.add(sheetMesh);

/* End collars scale in as the tube closes. */
const collarMat = new THREE.MeshStandardMaterial({ color: 0x27333e, roughness: 0.5, metalness: 0.6 });
const collars = [-SHEET_LEN / 2, SHEET_LEN / 2].map((y) => {
  const collar = new THREE.Mesh(new THREE.TorusGeometry(TUBE_R * 1.03, 0.022, 8, 72), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = y;
  tubeGroup.add(collar);
  return collar;
});

/* One master timeline, duration 1 by construction, scrubbed by scroll. */
const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

gsap.set(captions[0], { autoAlpha: 1, yPercent: 0 });
gsap.set(captions[1], { autoAlpha: 0, yPercent: 8 });
gsap.set(captions[2], { autoAlpha: 0, yPercent: 8 });
timeline
  .to(captions[0], { autoAlpha: 0, yPercent: -8, duration: 0.08, ease: 'power2.in' }, 0.3)
  .fromTo(captions[1], { autoAlpha: 0, yPercent: 8 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.42)
  .to(captions[1], { autoAlpha: 1, duration: 0.22 }, 0.5)
  .to(captions[1], { autoAlpha: 0, yPercent: -8, duration: 0.08, ease: 'power2.in' }, 0.74)
  .fromTo(captions[2], { autoAlpha: 0, yPercent: 8 }, { autoAlpha: 1, yPercent: 0, duration: 0.1, ease: 'power2.out' }, 0.84);

function render() {
  const p = state.progress;
  uniforms.uK.value = p;
  uniforms.uOffset.value = Math.PI * TUBE_R * p;
  uniforms.uSeam.value = Math.max(0, Math.min(1, (p - 0.55) / 0.4));
  const collarScale = Math.max(0.001, (p - 0.82) / 0.18);
  collars.forEach((collar) => {
    collar.scale.setScalar(Math.max(0.001, collarScale));
    collar.visible = p > 0.84;
  });
  tubeGroup.rotation.y = (p - 0.5) * 0.5;
  camera.position.x = (p - 0.5) * -0.9;
  camera.position.y = 0.25 + (p - 0.5) * 0.22;
  camera.lookAt(0, 0, -0.2);
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(render);
render(); // synchronous first frame so the earliest capture is never blank

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
