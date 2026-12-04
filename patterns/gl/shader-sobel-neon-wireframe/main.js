/**
 * Sobel neon edge-detection post-pass over dark 3D geometry.
 *
 * Pass 1 encodes view-space surface normals in RGB and linearized depth in Alpha.
 * Pass 2 applies a 3x3 Sobel operator to both channels simultaneously so silhouettes and
 * hard interior bevels ignite as glowing cyan-to-magenta neon contours.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const EDGE_GAIN = 2.6; // sensitivity of Sobel normal + depth gradient
const EDGE_THRESHOLD = 0.22; // gradient cutoff before an edge illuminates
const GLOW_SPREAD = 2.8; // texel radius for the neon bloom halo
const PULSE_SPEED = 1.4; // speed of the travelling neon color pulse
const BASE_FILL = 0.14; // dark faceted fill inside geometry silhouettes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const scanReadout = document.querySelector('[data-scan] b');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// --- Pass 1: Geometry rendered with Normal + Linear Depth shader ------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 45);
camera.position.set(-1.3, 0.85, 10.5);
camera.lookAt(1.1, 0, 0);

const gBufferMat = new THREE.ShaderMaterial({
  vertexShader: `
    varying vec3 vNormalView;
    varying float vDepth;
    void main() {
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vNormalView = normalize(normalMatrix * normal);
      vDepth = clamp((-mvPos.z - 0.5) / 26.0, 0.0, 1.0);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    varying vec3 vNormalView;
    varying float vDepth;
    void main() {
      vec3 encN = vNormalView * 0.5 + 0.5;
      gl_FragColor = vec4(encN, vDepth);
    }
  `,
});

const rig = new THREE.Group();
rig.position.set(1.85, 0.05, 0);
scene.add(rig);

// Central faceted architectural core + interlocking machined rings + orbiting monoliths.
const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 0), gBufferMat);
rig.add(core);

const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.24, 6, 32), gBufferMat);
rig.add(outerRing);

const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.18, 6, 28), gBufferMat);
innerRing.rotation.x = Math.PI * 0.42;
rig.add(innerRing);

const satellites = [];
for (let i = 0; i < 8; i++) {
  const geom = i % 2 === 0
    ? new THREE.BoxGeometry(0.68, 1.45, 0.68)
    : new THREE.OctahedronGeometry(0.62, 0);
  const mesh = new THREE.Mesh(geom, gBufferMat);
  rig.add(mesh);
  satellites.push({
    mesh,
    angle: (i / 8) * Math.PI * 2,
    radius: 3.4 + (i % 3) * 0.55,
    yBase: ((i % 4) - 1.5) * 0.95,
    speed: (i % 2 === 0 ? 1 : -1) * (0.42 + (i % 3) * 0.14),
  });
}

// --- Pass 2: Sobel Edge Detection + Neon Halo -------------------------------------------------
const rt = new THREE.WebGLRenderTarget(
  Math.max(2, Math.round(window.innerWidth * renderer.getPixelRatio())),
  Math.max(2, Math.round(window.innerHeight * renderer.getPixelRatio())),
  { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
);

const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const sobelMat = new THREE.ShaderMaterial({
  uniforms: {
    tGBuf: { value: rt.texture },
    uTexel: { value: new THREE.Vector2(1 / rt.width, 1 / rt.height) },
    uTime: { value: 0 },
    uGain: { value: EDGE_GAIN },
    uThreshold: { value: EDGE_THRESHOLD },
    uSpread: { value: GLOW_SPREAD },
    uPulseSpeed: { value: PULSE_SPEED },
    uBaseFill: { value: BASE_FILL },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tGBuf;
    uniform vec2 uTexel;
    uniform float uTime;
    uniform float uGain;
    uniform float uThreshold;
    uniform float uSpread;
    uniform float uPulseSpeed;
    uniform float uBaseFill;
    varying vec2 vUv;

    float sobelAt(vec2 uv, float scale) {
      vec2 t = uTexel * scale;
      vec4 tl = texture2D(tGBuf, uv + vec2(-t.x,  t.y));
      vec4 tc = texture2D(tGBuf, uv + vec2( 0.0,  t.y));
      vec4 tr = texture2D(tGBuf, uv + vec2( t.x,  t.y));
      vec4 ml = texture2D(tGBuf, uv + vec2(-t.x,  0.0));
      vec4 mr = texture2D(tGBuf, uv + vec2( t.x,  0.0));
      vec4 bl = texture2D(tGBuf, uv + vec2(-t.x, -t.y));
      vec4 bc = texture2D(tGBuf, uv + vec2( 0.0, -t.y));
      vec4 br = texture2D(tGBuf, uv + vec2( t.x, -t.y));

      vec4 gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
      vec4 gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);

      float nEdge = length(gx.rgb) + length(gy.rgb);
      float dEdge = (abs(gx.a) + abs(gy.a)) * 4.5;
      return (nEdge + dEdge) * uGain;
    }

    void main() {
      vec4 center = texture2D(tGBuf, vUv);
      float isGeom = step(0.001, center.a + center.r + center.g + center.b);

      float fine = sobelAt(vUv, 1.0);
      float wide = sobelAt(vUv, uSpread);

      float crispEdge = smoothstep(uThreshold, uThreshold + 0.55, fine);
      float haloEdge = smoothstep(uThreshold * 0.7, uThreshold + 1.15, wide);

      // Travelling neon gradient wave across screen space.
      float wave = sin((vUv.x * 3.8 - vUv.y * 2.4) - uTime * uPulseSpeed) * 0.5 + 0.5;
      vec3 cyan    = vec3(0.02, 0.94, 1.00);
      vec3 magenta = vec3(1.00, 0.16, 0.56);
      vec3 violet  = vec3(0.45, 0.25, 1.00);
      vec3 neonCol = mix(cyan, magenta, smoothstep(0.2, 0.85, wave));
      neonCol = mix(neonCol, violet, (1.0 - wave) * 0.28);

      // Subtle architectural grid backdrop behind geometry.
      vec2 gridUv = vUv * vec2(26.0, 15.0);
      vec2 gridF = abs(fract(gridUv - 0.5) - 0.5) / max(vec2(0.001), fwidth(gridUv));
      float gridLine = (1.0 - min(min(gridF.x, gridF.y), 1.0)) * 0.075;
      vec3 bg = vec3(0.018, 0.026, 0.048) + vec3(0.04, 0.16, 0.24) * gridLine;

      // Dark shaded geometry interior using encoded normal.
      vec3 nView = center.rgb * 2.0 - 1.0;
      float ndl = max(0.0, dot(normalize(nView + vec3(0.0001)), normalize(vec3(0.5, 0.7, 0.6))));
      vec3 darkGeom = mix(vec3(0.025, 0.038, 0.07), vec3(0.09, 0.16, 0.28), ndl) * uBaseFill * 5.0;

      vec3 col = mix(bg, darkGeom, isGeom);
      col += neonCol * haloEdge * 0.58;
      col += mix(neonCol, vec3(0.95, 0.99, 1.0), 0.52) * crispEdge * 1.15;

      // Subtle radial falloff toward far corners.
      float vig = 1.0 - dot(vUv - 0.5, vUv - 0.5) * 0.65;
      gl_FragColor = vec4(clamp(col * vig, 0.0, 1.0), 1.0);
    }
  `,
});

const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sobelMat);
postScene.add(postQuad);

function renderAt(seconds) {
  core.rotation.y = seconds * 0.65 + 0.3;
  core.rotation.x = seconds * 0.42 + 0.2;
  outerRing.rotation.x = 0.55 + seconds * 0.48;
  outerRing.rotation.y = seconds * 0.35;
  innerRing.rotation.y = -seconds * 0.72;
  innerRing.rotation.z = seconds * 0.38;

  for (const s of satellites) {
    const a = s.angle + seconds * s.speed;
    s.mesh.position.set(
      Math.cos(a) * s.radius,
      s.yBase + Math.sin(a * 1.6) * 0.42,
      Math.sin(a) * s.radius * 0.85
    );
    s.mesh.rotation.x = a * 1.2;
    s.mesh.rotation.y = a * 0.9;
  }

  sobelMat.uniforms.uTime.value = seconds;
  scanReadout.textContent = ((seconds * 12.5) % 99.9).toFixed(1).padStart(4, '0');

  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);
}

renderAt(0.5);

const t0 = performance.now();
function frame(now) {
  renderAt((now - t0) / 1000 + 0.5);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  const dpr = renderer.getPixelRatio();
  const rw = Math.max(2, Math.round(w * dpr));
  const rh = Math.max(2, Math.round(h * dpr));
  rt.setSize(rw, rh);
  sobelMat.uniforms.uTexel.value.set(1 / rw, 1 / rh);
});
