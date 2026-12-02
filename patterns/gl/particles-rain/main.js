/**
 * Rain falling in 3D. Every drop is a GPU line segment: the vertex shader wraps each drop
 * through a volume as time advances, leans the streak along its fall direction (gravity plus
 * wind) and fades it where it wraps, so the whole storm is one draw call with no per-frame
 * CPU work. A lit skyline with instanced windows sits behind the rain for depth.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_COUNT = 9000; // rain streaks in the wrapping volume
const BOX = { x: 48, y: 26 }; // width and height the rain wraps through
const FALL_MIN = 15; // units per second for the slowest drop
const FALL_MAX = 26; // units per second for the fastest drop
const WIND = 2.4; // horizontal drift every streak leans with, units per second
const STREAK = 0.07; // seconds of travel drawn as one streak; longer reads heavier
const RAIN_COLOR = '#9fc3de';
const INTENSITY_BASE = 21; // mm/h the rainfall readout swings around
const INTENSITY_SWING = 5;
const WIND_BASE = 16; // km/h the wind readout swings around
// ---------------------------------------------------------------------------------------------

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stage = document.querySelector('.stage');
const intensityEl = document.querySelector('[data-intensity]');
const windEl = document.querySelector('[data-wind]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b1016');
scene.fog = new THREE.FogExp2('#0b1016', 0.024);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 4.6, 16);
camera.lookAt(0, 4.4, -6);

// Skyline: near and far rows of dark towers, a cold moon behind them.
scene.add(new THREE.AmbientLight('#32405a', 1.5));
const moonLight = new THREE.DirectionalLight('#b8c8de', 0.65);
moonLight.position.set(-8, 14, 6);
scene.add(moonLight);

const BUILDINGS = [
  [-22, -9, 3.2, 6.5], [-19, -14, 4.4, 10.5], [-13.5, -18, 4.0, 13.5],
  [-8.5, -11, 3.6, 8.0], [-4.5, -20, 4.6, 15.0], [0.5, -13, 3.8, 9.5],
  [4.5, -19, 4.2, 12.0], [9.5, -11, 3.4, 7.0], [14.5, -17, 4.4, 14.0],
  [19.5, -13, 4.0, 10.0], [23, -10, 3.2, 7.5], [-16, -24, 5.0, 16.5],
  [-6, -27, 5.2, 18.0], [3, -25, 4.8, 15.5], [11, -26, 5.4, 19.5], [20, -23, 4.6, 14.5],
];
const cityMaterial = new THREE.MeshLambertMaterial({ color: '#1e2a3a' });
for (const [x, z, w, h] of BUILDINGS) {
  const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.9), cityMaterial);
  tower.position.set(x, h / 2, z);
  scene.add(tower);
}

// Lit windows: instanced planes scattered over the fronts of the nearer towers.
const windows = [];
BUILDINGS.forEach(([x, z, w, h], index) => {
  if (z < -22 || index % 4 === 3) return;
  const cols = Math.max(2, Math.floor(w / 0.85));
  const rows = Math.floor((h - 1.4) / 1.15);
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (random() > 0.5) continue;
      windows.push([x - w / 2 + ((c + 0.5) * w) / cols, 1.3 + r * 1.15, z + (w * 0.9) / 2 + 0.03]);
    }
  }
});
const windowMesh = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(0.42, 0.6),
  new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  windows.length
);
const windowTint = new THREE.Color();
const dummy = new THREE.Object3D();
windows.forEach(([x, y, z], i) => {
  dummy.position.set(x, y, z);
  dummy.updateMatrix();
  windowMesh.setMatrixAt(i, dummy.matrix);
  const roll = random();
  windowTint.set(roll > 0.85 ? '#b8d2f2' : roll > 0.5 ? '#ffc98e' : '#ffd9a8');
  windowMesh.setColorAt(i, windowTint);
});
scene.add(windowMesh);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(150, 90),
  new THREE.MeshLambertMaterial({ color: '#141e2c' })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const glowCanvas = document.createElement('canvas');
glowCanvas.width = 256;
glowCanvas.height = 256;
const glowCtx = glowCanvas.getContext('2d');
const glowGrad = glowCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
glowGrad.addColorStop(0, 'rgba(200, 216, 234, 0.9)');
glowGrad.addColorStop(0.35, 'rgba(160, 180, 205, 0.28)');
glowGrad.addColorStop(1, 'rgba(160, 180, 205, 0)');
glowCtx.fillStyle = glowGrad;
glowCtx.fillRect(0, 0, 256, 256);
const moon = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(glowCanvas),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    opacity: 0.62,
  })
);
moon.position.set(-14, 16, -34);
moon.scale.set(30, 30, 1);
scene.add(moon);

// The rain: one LineSegments draw call. Each drop carries its fall speed and streak length;
// the shader wraps it through the volume and leans it along the fall direction.
const rainGeometry = new THREE.BufferGeometry();
const basePositions = new Float32Array(DROP_COUNT * 2 * 3);
const dropData = new Float32Array(DROP_COUNT * 2 * 3); // speed, streak length, end flag
for (let i = 0; i < DROP_COUNT; i++) {
  const x = (random() - 0.5) * BOX.x;
  const y = random() * BOX.y;
  const z = -18 + random() * 30;
  const speed = FALL_MIN + random() * (FALL_MAX - FALL_MIN);
  const length = STREAK * speed;
  for (let end = 0; end < 2; end++) {
    const v = (i * 2 + end) * 3;
    basePositions[v] = x;
    basePositions[v + 1] = y;
    basePositions[v + 2] = z;
    dropData[v] = speed;
    dropData[v + 1] = length;
    dropData[v + 2] = end;
  }
}
rainGeometry.setAttribute('position', new THREE.BufferAttribute(basePositions, 3));
rainGeometry.setAttribute('aData', new THREE.BufferAttribute(dropData, 3));
const rainMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uBox: { value: new THREE.Vector3(BOX.x, BOX.y, 0) },
    uWind: { value: WIND },
    uColor: { value: new THREE.Color(RAIN_COLOR) },
  },
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uBox;
    uniform float uWind;
    attribute vec3 aData;
    varying float vAlpha;
    void main() {
      float speed = aData.x;
      float fall = uTime * speed;
      float c = mod(position.y - fall, uBox.y);
      vec3 p = vec3(
        mod(position.x + uWind * uTime + uBox.x * 0.5, uBox.x) - uBox.x * 0.5,
        c,
        position.z
      );
      vec3 direction = normalize(vec3(uWind, -speed, 0.0));
      p += direction * (aData.y * aData.z);
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      float fadeIn = 1.0 - smoothstep(uBox.y - 1.6, uBox.y - 0.2, c);
      float fadeOut = smoothstep(0.2, 1.8, c);
      float viewDist = length(mvPosition.xyz);
      float depthFade = exp(-max(0.0, viewDist - 10.0) * 0.05);
      vAlpha = fadeIn * fadeOut * depthFade;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    varying float vAlpha;
    void main() {
      gl_FragColor = vec4(uColor, vAlpha * 0.5);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const rain = new THREE.LineSegments(rainGeometry, rainMaterial);
rain.frustumCulled = false;
scene.add(rain);

renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  rainMaterial.uniforms.uTime.value = t;
  const gust = Math.sin(t * 0.3) * 0.5 + Math.sin(t * 0.13) * 0.5;
  intensityEl.textContent = (INTENSITY_BASE + Math.sin(t * 0.11) * INTENSITY_SWING + gust).toFixed(1);
  windEl.textContent = String(Math.round(WIND_BASE + gust * 3.5));
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
