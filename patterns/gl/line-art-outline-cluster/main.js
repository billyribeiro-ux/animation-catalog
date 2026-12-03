/**
 * Line-Art Outline Cluster.
 *
 * A floating cluster of geometric primitives rendered in technical-drawing line art. Each
 * primitive combines a depth-only occluder pass, a Fresnel silhouette outline shader, bold
 * front-facing crease edges (depthFunc <=), and faded back-facing edges (depthFunc >) so
 * hidden lines remain faintly visible like vellum drafting work.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FRONT_INK = '#181715'; // color of visible front edges and silhouette contours
const BACK_FADE = 0.18; // opacity of occluded back-face lines
const ACCENT_INK = '#c84b2a'; // drafting accent on primary axis rings and key form
const EDGE_THRESHOLD = 16; // crease angle in degrees for EdgesGeometry
const ORBIT_SPEED = 0.42; // radians per second for cluster rotation
const FLOAT_AMP = 0.28; // vertical harmonic drift of individual primitives
const CLUSTER_OFFSET_X = 2.1; // shifts cluster right to balance left editorial headline
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const angleEl = document.querySelector('[data-angle]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.sortObjects = true;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.2, 13.5);
camera.lookAt(0, 0, 0);

// Depth-only occluder material: writes depth with slight polygon offset so front/back lines
// never z-fight against the solid silhouette.
const occluderMat = new THREE.MeshBasicMaterial({
  colorWrite: false,
  depthWrite: true,
  polygonOffset: true,
  polygonOffsetFactor: 1.5,
  polygonOffsetUnits: 1.5,
});

// Fresnel contour shader for smooth curved surfaces (spheres, tori, capsules, cones) so they
// hold crisp ink silhouettes while their interior remains paper-transparent.
function makeContourMaterial(hexColor, opacity = 0.94, backOpacity = BACK_FADE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uFrontAlpha: { value: opacity },
      uBackAlpha: { value: backOpacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uFrontAlpha;
      uniform float uBackAlpha;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float ndotv = dot(n, v);
        float rim = 1.0 - abs(ndotv);
        float stroke = smoothstep(0.58, 0.86, rim);
        if (stroke < 0.02) discard;
        float alpha = gl_FrontFacing ? stroke * uFrontAlpha : stroke * uBackAlpha;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

function makeEdgeMaterial(hexColor, opacity, depthFunc) {
  return new THREE.LineBasicMaterial({
    color: hexColor,
    transparent: true,
    opacity,
    depthTest: true,
    depthWrite: false,
    depthFunc,
  });
}

const frontEdgeInk = makeEdgeMaterial(FRONT_INK, 0.92, THREE.LessEqualDepth);
const backEdgeInk = makeEdgeMaterial(FRONT_INK, BACK_FADE, THREE.GreaterDepth);
const frontEdgeAccent = makeEdgeMaterial(ACCENT_INK, 0.95, THREE.LessEqualDepth);
const backEdgeAccent = makeEdgeMaterial(ACCENT_INK, BACK_FADE * 1.15, THREE.GreaterDepth);
const contourInk = makeContourMaterial(FRONT_INK, 0.9, BACK_FADE);
const contourAccent = makeContourMaterial(ACCENT_INK, 0.94, BACK_FADE * 1.2);

function createLineArtPrimitive(geometry, { accent = false, smooth = false, threshold = EDGE_THRESHOLD } = {}) {
  const group = new THREE.Group();

  // 1. Depth prepass occluder
  const occ = new THREE.Mesh(geometry, occluderMat);
  occ.renderOrder = 1;
  group.add(occ);

  // 2. Edges (crease edges or latitude/longitude wireframe for smooth primitives)
  const edgeGeo = new THREE.EdgesGeometry(geometry, threshold);
  const backLines = new THREE.LineSegments(edgeGeo, accent ? backEdgeAccent : backEdgeInk);
  backLines.renderOrder = 2;
  group.add(backLines);

  const frontLines = new THREE.LineSegments(edgeGeo, accent ? frontEdgeAccent : frontEdgeInk);
  frontLines.renderOrder = 3;
  group.add(frontLines);

  // 3. Fresnel silhouette contour for curved solids
  if (smooth) {
    const silhouette = new THREE.Mesh(geometry, accent ? contourAccent : contourInk);
    silhouette.renderOrder = 4;
    group.add(silhouette);
  }

  return group;
}

const cluster = new THREE.Group();
cluster.position.set(CLUSTER_OFFSET_X, 0.05, 0);
scene.add(cluster);

// Build an architectural composition of varied solids.
const specs = [
  {
    geo: new THREE.IcosahedronGeometry(1.55, 0),
    pos: [0.0, 0.15, 0.0],
    rot: [0.4, 0.6, 0.2],
    spin: [0.22, 0.38, 0.12],
    phase: 0.0,
    accent: true,
    smooth: false,
    threshold: 8,
  },
  {
    geo: new THREE.TorusGeometry(1.15, 0.34, 14, 32),
    pos: [-2.15, 1.45, -0.6],
    rot: [0.9, 0.3, 0.5],
    spin: [0.35, -0.25, 0.18],
    phase: 1.1,
    accent: false,
    smooth: true,
    threshold: 22,
  },
  {
    geo: new THREE.BoxGeometry(1.35, 1.35, 1.35),
    pos: [2.35, -1.05, 0.55],
    rot: [0.5, 0.8, 0.15],
    spin: [-0.28, 0.32, 0.2],
    phase: 2.3,
    accent: false,
    smooth: false,
    threshold: 10,
  },
  {
    geo: new THREE.OctahedronGeometry(1.05, 0),
    pos: [2.15, 1.6, -0.8],
    rot: [0.2, 0.4, 0.7],
    spin: [0.18, 0.45, -0.24],
    phase: 3.4,
    accent: false,
    smooth: false,
    threshold: 8,
  },
  {
    geo: new THREE.CylinderGeometry(0.68, 0.68, 1.9, 14, 1),
    pos: [-1.85, -1.55, 0.7],
    rot: [0.6, 0.2, 1.05],
    spin: [-0.22, -0.3, 0.26],
    phase: 4.5,
    accent: false,
    smooth: true,
    threshold: 18,
  },
  {
    geo: new THREE.ConeGeometry(0.9, 1.85, 12, 1),
    pos: [0.25, 2.35, -1.2],
    rot: [0.3, 0.1, -0.45],
    spin: [0.3, 0.24, -0.18],
    phase: 5.2,
    accent: false,
    smooth: true,
    threshold: 18,
  },
  {
    geo: new THREE.DodecahedronGeometry(0.88, 0),
    pos: [0.45, -2.25, -0.65],
    rot: [0.7, 0.9, 0.2],
    spin: [0.26, -0.34, 0.16],
    phase: 1.8,
    accent: true,
    smooth: false,
    threshold: 10,
  },
  {
    geo: new THREE.CapsuleGeometry(0.45, 1.05, 8, 16),
    pos: [-2.85, -0.05, -1.1],
    rot: [0.4, 0.5, 0.85],
    spin: [-0.32, 0.26, -0.2],
    phase: 3.9,
    accent: false,
    smooth: true,
    threshold: 22,
  },
];

const primitives = specs.map((spec) => {
  const item = createLineArtPrimitive(spec.geo, spec);
  item.position.set(...spec.pos);
  item.rotation.set(...spec.rot);
  cluster.add(item);
  return { item, spec };
});

// Add fine technical construction rings & crosshairs around the cluster.
function makeOrbitRing(radius, color, opacity, tiltX, tiltZ) {
  const pts = [];
  const segs = 96;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineDashedMaterial({
    color,
    dashSize: 0.22,
    gapSize: 0.16,
    transparent: true,
    opacity,
  });
  const line = new THREE.Line(geo, mat);
  line.computeLineDistances();
  line.rotation.set(tiltX, 0, tiltZ);
  return line;
}

cluster.add(makeOrbitRing(3.55, ACCENT_INK, 0.42, 0.38, -0.22));
cluster.add(makeOrbitRing(4.25, FRONT_INK, 0.16, -0.52, 0.34));

// Thin connecting axis lines between key nodes
const axisGeo = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(-4.5, 0, 0),
  new THREE.Vector3(4.5, 0, 0),
  new THREE.Vector3(0, -3.5, 0),
  new THREE.Vector3(0, 3.5, 0),
]);
const axisLines = new THREE.LineSegments(
  axisGeo,
  new THREE.LineBasicMaterial({ color: FRONT_INK, transparent: true, opacity: 0.12 }),
);
cluster.add(axisLines);

const startTime = performance.now();

function update(elapsed) {
  cluster.rotation.y = 0.35 + elapsed * ORBIT_SPEED;
  cluster.rotation.x = Math.sin(elapsed * 0.32) * 0.14;

  for (const { item, spec } of primitives) {
    item.rotation.x = spec.rot[0] + elapsed * spec.spin[0];
    item.rotation.y = spec.rot[1] + elapsed * spec.spin[1];
    item.rotation.z = spec.rot[2] + elapsed * spec.spin[2];
    item.position.y = spec.pos[1] + Math.sin(elapsed * 1.15 + spec.phase) * FLOAT_AMP;
  }

  const az = ((cluster.rotation.y * 180) / Math.PI) % 360;
  const el = 18 + Math.sin(elapsed * 0.32) * 8;
  angleEl.textContent = `AZ ${az.toFixed(1).padStart(5, '0')}° · EL ${el >= 0 ? '+' : ''}${el.toFixed(1)}°`;
  renderer.render(scene, camera);
}

// Render synchronously on load so software WebGL never captures a blank first frame.
update(0);

function frame(now) {
  update((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
