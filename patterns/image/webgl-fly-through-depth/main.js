/**
 * WebGL fly-through depth gallery.
 *
 * Scroll drives a perspective camera along the Z axis through six staggered floating artwork
 * planes. A custom shader handles crisp rounded borders, atmospheric depth fog into the
 * nocturnal backdrop, and smooth near-camera fade-out as each plane glides past the lens.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the camera lags behind the scroll
const LAYER_SPACING = 8.2; // Z distance in world units between consecutive image plates
const CAMERA_START_Z = 10.5; // starting camera Z ahead of the first plate
const CAMERA_END_Z = -31.5; // deepest camera Z framing the final cluster of plates
const SWAY_X = 0.95; // horizontal sinusoidal banking amplitude through the corridor
const SWAY_Y = 0.42; // vertical drift amplitude through the corridor
const PLATES = [
  { url: '/assets/abstract-01.jpg', x: -3.2, y: 0.75, rotY: 0.28, tag: 'Layer 01 · Entry', title: 'Through the Stack', desc: 'Six suspended artwork plates recede along the Z axis as scroll drives the camera through the gallery corridor.' },
  { url: '/assets/abstract-02.jpg', x: 3.1, y: -0.35, rotY: -0.26, tag: 'Layer 02 · Arcs', title: 'Curved Aperture', desc: 'Staggered lateral offsets keep distant plates visible ahead so depth parallax builds with every step.' },
  { url: '/assets/abstract-03.jpg', x: -3.35, y: -0.1, rotY: 0.24, tag: 'Layer 03 · Strata', title: 'Parallel Bands', desc: 'Linear rhythm intensifies perspective foreshortening as the camera glides between flanking frames.' },
  { url: '/assets/abstract-05.jpg', x: 2.85, y: 0.7, rotY: -0.24, tag: 'Layer 04 · Dunes', title: 'Warm Horizon', desc: 'Near-plane attenuation dissolves each plane cleanly once it draws close, keeping every transition unobstructed.' },
  { url: '/assets/abstract-07.jpg', x: -2.9, y: 0.5, rotY: 0.22, tag: 'Layer 05 · Orbits', title: 'Concentric Depth', desc: 'Atmospheric fog pulls distant plates into deep nocturnal shadow until they emerge into full luminance.' },
  { url: '/assets/abstract-08.jpg', x: 1.5, y: 0.35, rotY: -0.14, tag: 'Layer 06 · Terminal', title: 'Final Clearing', desc: 'The corridor resolves on the final artwork frames suspended deep inside the architectural grid.' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const counterEl = document.querySelector('[data-plate-counter]');
const tagEl = document.querySelector('[data-plate-tag]');
const titleEl = document.querySelector('[data-plate-title]');
const descEl = document.querySelector('[data-plate-desc]');
const zReadoutEl = document.querySelector('[data-z-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06070b');

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 140);

const plateVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying float vDist;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vDist = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const plateFragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uMap;
  uniform vec3 uFogColor;
  uniform float uHighlight;

  varying vec2 vUv;
  varying float vDist;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 centered = vUv - 0.5;
    float d = sdRoundBox(centered, vec2(0.492, 0.492), 0.03);
    if (d > 0.004) discard;

    vec3 tex = texture2D(uMap, vUv).rgb;

    // Fine luminous hairline along the perimeter of each suspended plate.
    float rim = smoothstep(-0.012, -0.002, d) * (1.0 - smoothstep(-0.002, 0.004, d));
    vec3 borderColor = mix(vec3(0.45, 0.48, 0.56), vec3(0.92, 0.74, 0.48), uHighlight);
    vec3 col = mix(tex, borderColor, rim * 0.85);

    // Atmospheric distance fade into the nocturnal backdrop.
    float farFog = smoothstep(18.0, 52.0, vDist);
    col = mix(col, uFogColor, farFog * 0.85);

    // Smooth near-camera dissolution so plates glide past without hard clipping.
    float nearFade = smoothstep(1.6, 5.2, vDist);
    float farAlpha = 1.0 - smoothstep(46.0, 60.0, vDist);
    float edgeAA = 1.0 - smoothstep(-0.002, 0.004, d);

    gl_FragColor = vec4(col, edgeAA * nearFade * farAlpha);
  }
`;

const plateGeom = new THREE.PlaneGeometry(5.1, 3.2, 1, 1);
const loader = new THREE.TextureLoader();
const fogColor = new THREE.Color('#06070b');
const plateMeshes = [];

PLATES.forEach((info, index) => {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uFogColor: { value: fogColor },
      uHighlight: { value: 0.0 },
    },
    vertexShader: plateVertexShader,
    fragmentShader: plateFragmentShader,
    transparent: true,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(plateGeom, mat);
  mesh.position.set(info.x, info.y, -index * LAYER_SPACING);
  mesh.rotation.y = info.rotY;
  mesh.renderOrder = PLATES.length - index;
  scene.add(mesh);
  plateMeshes.push(mesh);

  loader.load(info.url, (tex) => {
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    mat.uniforms.uMap.value = tex;
    renderer.render(scene, camera);
  });
});

// Architectural corridor guide rails and depth portals give strong Z-perspective cues.
const railVerts = [];
const railStart = 12;
const railEnd = -(PLATES.length * LAYER_SPACING + 6);
const rw = 5.8;
const rh = 3.4;
[
  [-rw, -rh],
  [rw, -rh],
  [-rw, rh],
  [rw, rh],
].forEach(([rx, ry]) => {
  railVerts.push(rx, ry, railStart, rx, ry, railEnd);
});
for (let z = 4; z >= railEnd; z -= LAYER_SPACING) {
  railVerts.push(
    -rw, -rh, z, rw, -rh, z,
    rw, -rh, z, rw, rh, z,
    rw, rh, z, -rw, rh, z,
    -rw, rh, z, -rw, -rh, z
  );
}
const railGeom = new THREE.BufferGeometry();
railGeom.setAttribute('position', new THREE.Float32BufferAttribute(railVerts, 3));
const rails = new THREE.LineSegments(
  railGeom,
  new THREE.LineBasicMaterial({ color: 0x3b4459, transparent: true, opacity: 0.58 })
);
scene.add(rails);

// Subtle suspended depth motes through the corridor.
const moteCount = 360;
const motePos = new Float32Array(moteCount * 3);
let seed = 19;
const rand01 = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < moteCount; i++) {
  motePos[i * 3] = (rand01() - 0.5) * 18;
  motePos[i * 3 + 1] = (rand01() - 0.5) * 10;
  motePos[i * 3 + 2] = railStart - rand01() * (railStart - railEnd);
}
const moteGeom = new THREE.BufferGeometry();
moteGeom.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
const motes = new THREE.Points(
  moteGeom,
  new THREE.PointsMaterial({ color: 0xd8a96c, size: 0.08, transparent: true, opacity: 0.55 })
);
scene.add(motes);

const state = { progress: 0 };

function updateCamera(p) {
  const camZ = CAMERA_START_Z + (CAMERA_END_Z - CAMERA_START_Z) * p;
  const swayPhase = p * Math.PI * 2.5;
  const damping = 1 - THREE.MathUtils.smoothstep(p, 0.82, 1.0);
  const camX = Math.sin(swayPhase) * SWAY_X * damping;
  const camY = Math.cos(swayPhase * 0.75) * SWAY_Y * damping;

  camera.position.set(camX, camY, camZ);
  camera.lookAt(camX * 0.25, camY * 0.25, camZ - 14);
  camera.rotation.z = -Math.sin(swayPhase) * 0.025 * damping;

  // Highlight the plate currently framed 7–14 units ahead of the camera.
  let bestIdx = 0;
  let bestScore = Infinity;
  plateMeshes.forEach((mesh, idx) => {
    const distAhead = camZ - mesh.position.z;
    const score = Math.abs(distAhead - 9.5);
    if (distAhead > 2.0 && score < bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
    const hl = Math.max(0, 1 - Math.abs(distAhead - 9.5) / 8.5);
    mesh.material.uniforms.uHighlight.value = hl;
  });

  const info = PLATES[bestIdx];
  counterEl.textContent = `Plate 0${bestIdx + 1} / 0${PLATES.length}`;
  tagEl.textContent = info.tag;
  titleEl.textContent = info.title;
  descEl.textContent = info.desc;
  zReadoutEl.textContent = `${camZ >= 0 ? '+' : ''}${camZ.toFixed(1)} m`;

  renderer.render(scene, camera);
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => updateCamera(state.progress),
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
});

updateCamera(0);
