/**
 * Expanding RGB-shift shockwave ring distorting a 3D perspective grid.
 *
 * A repeating pulse drives two synchronized layers:
 * 1. In 3D world space, an instanced matrix of grid nodes ripples upward and illuminates
 *    as the circular energy wavefront passes over it.
 * 2. In a single screen-space post-processing shader, the expanding annulus warps UVs
 *    radially with separate R, G, and B offsets, creating crisp chromatic fringes along
 *    the distorting grid lines. Clicking re-seeds the epicenter at the clicked grid point.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_PERIOD = 3.2; // seconds per expanding shockwave cycle
const WAVE_WARMUP = 0.62; // initial elapsed offset so the first frame already shows a live ring
const DISTORTION = 0.088; // peak radial UV displacement along the shockwave crest
const CHROMA_SPLIT = 0.68; // fractional separation between R, G, and B channels
const RING_WIDTH = 0.11; // width of the Gaussian wavefront annulus in aspect-corrected UV space
const GRID_SIZE = 15; // instanced architectural nodes per side (GRID_SIZE x GRID_SIZE)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const radiusEl = document.querySelector('[data-radius]');
const cycleEl = document.querySelector('[data-cycle]');

const initW = Math.max(1, stage.clientWidth || window.innerWidth);
const initH = Math.max(1, stage.clientHeight || window.innerHeight);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const pr = Math.min(window.devicePixelRatio || 1, 1.25);
renderer.setPixelRatio(pr);
renderer.setSize(initW, initH);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060810);
scene.fog = new THREE.FogExp2(0x060810, 0.042);

const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.1, 90);
camera.position.set(0.0, 8.2, 11.4);
camera.lookAt(0.2, -0.35, -0.4);

const sceneTarget = new THREE.WebGLRenderTarget(
  Math.round(initW * pr),
  Math.round(initH * pr),
  { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat }
);

// Precision 3D wireframe floor grid (major bright lines + minor grid lines)
function buildGridLines(span, divisions, colorHex, yPos) {
  const verts = [];
  const half = span / 2;
  const step = span / divisions;
  for (let i = 0; i <= divisions; i++) {
    const k = -half + i * step;
    verts.push(-half, yPos, k, half, yPos, k);
    verts.push(k, yPos, -half, k, yPos, half);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: colorHex }));
}
scene.add(buildGridLines(28, 28, 0x20355d, -0.02));
scene.add(buildGridLines(28, 7, 0x4df4ff, 0.0));

// Instanced 3D grid pillars & glowing top caps
const count = GRID_SIZE * GRID_SIZE;
const spacing = 1.28;
const halfSpan = ((GRID_SIZE - 1) * spacing) / 2;

const pillarGeo = new THREE.BoxGeometry(0.56, 1.0, 0.56);
const pillarMat = new THREE.MeshStandardMaterial({
  color: 0x16223a,
  metalness: 0.65,
  roughness: 0.28,
});
const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, count);
scene.add(pillars);

const capGeo = new THREE.BoxGeometry(0.6, 0.07, 0.6);
const capMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const caps = new THREE.InstancedMesh(capGeo, capMat, count);
scene.add(caps);

const nodeCoords = [];
for (let iz = 0; iz < GRID_SIZE; iz++) {
  for (let ix = 0; ix < GRID_SIZE; ix++) {
    nodeCoords.push({
      x: ix * spacing - halfSpan,
      z: iz * spacing - halfSpan,
    });
  }
}

// 3D emissive shockwave ring skimming the grid
const ringMat = new THREE.MeshBasicMaterial({
  color: 0x6ff8ff,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const waveRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.055, 10, 72), ringMat);
waveRing.rotation.x = Math.PI / 2;
waveRing.position.y = 0.28;
scene.add(waveRing);

// Core beacon at the epicenter
const beacon = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.36, 0),
  new THREE.MeshBasicMaterial({ color: 0xff3b93 })
);
beacon.position.y = 0.55;
scene.add(beacon);

scene.add(new THREE.AmbientLight(0x283a66, 1.1));
const keyLight = new THREE.DirectionalLight(0x88dcff, 2.2);
keyLight.position.set(6, 12, 8);
scene.add(keyLight);
const accentLight = new THREE.PointLight(0xff2e88, 28, 26, 1.4);
accentLight.position.set(-4, 4, 2);
scene.add(accentLight);

// Screen-space chromatic shockwave distortion pass
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    tScene: { value: sceneTarget.texture },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uAspect: { value: initW / initH },
    uRadius: { value: 0.22 },
    uWidth: { value: RING_WIDTH },
    uStrength: { value: DISTORTION },
    uChroma: { value: CHROMA_SPLIT },
    uFade: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tScene;
    uniform vec2 uCenter;
    uniform float uAspect;
    uniform float uRadius;
    uniform float uWidth;
    uniform float uStrength;
    uniform float uChroma;
    uniform float uFade;
    varying vec2 vUv;

    void main() {
      vec2 aspectVec = vec2(uAspect, 1.0);
      vec2 delta = (vUv - uCenter) * aspectVec;
      float dist = length(delta);
      vec2 dir = delta / max(dist, 0.0001);

      float diff = dist - uRadius;
      float env = exp(-(diff * diff) / (uWidth * uWidth));
      float waveProfile = (diff / uWidth) * 1.15 + sin(diff * 34.0) * 0.28;
      float disp = env * waveProfile * uStrength * uFade;

      // Secondary trailing ripple for optical shock echo
      float diff2 = dist - max(0.0, uRadius - uWidth * 1.45);
      float env2 = exp(-(diff2 * diff2) / ((uWidth * 0.72) * (uWidth * 0.72)));
      disp += env2 * (diff2 / uWidth) * uStrength * 0.36 * uFade;

      vec2 offsetR = (dir * disp * (1.0 + uChroma)) / aspectVec;
      vec2 offsetG = (dir * disp) / aspectVec;
      vec2 offsetB = (dir * disp * (1.0 - uChroma)) / aspectVec;

      float r = texture2D(tScene, clamp(vUv - offsetR, 0.001, 0.999)).r;
      float g = texture2D(tScene, clamp(vUv - offsetG, 0.001, 0.999)).g;
      float b = texture2D(tScene, clamp(vUv - offsetB, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      // Luminous chromatic sheen right along the shock crest
      float crest = pow(env, 3.0) * uFade;
      col += vec3(0.95, 0.24, 0.58) * smoothstep(-0.04, 0.05, diff) * crest * 0.34;
      col += vec3(0.24, 0.92, 1.0) * smoothstep(0.04, -0.05, diff) * crest * 0.36;

      // Subtle vignette
      float vig = smoothstep(1.22, 0.36, length((vUv - 0.5) * vec2(1.2, 1.0)));
      col *= mix(0.68, 1.0, vig);

      gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
    }
  `,
});
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

// Click-to-reseed epicenter on the y=0 grid plane
const raycaster = new THREE.Raycaster();
const ndcPointer = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPoint = new THREE.Vector3();
const epicenter = new THREE.Vector3(0.4, 0, -0.2);
let cycleOffset = 0;

window.addEventListener('pointerdown', (e) => {
  ndcPointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  ndcPointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndcPointer, camera);
  if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
    epicenter.x = Math.max(-5, Math.min(5, hitPoint.x));
    epicenter.z = Math.max(-5, Math.min(5, hitPoint.z));
    cycleOffset = (performance.now() - startTime) / 1000 + WAVE_WARMUP - 0.25;
  }
});

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
const colIdle = new THREE.Color(0x28497d);
const colCyan = new THREE.Color(0x4df4ff);
const colMagenta = new THREE.Color(0xff2e88);
const projCenter = new THREE.Vector3();
const startTime = performance.now();

function renderAt(elapsed) {
  const totalT = Math.max(0, elapsed + WAVE_WARMUP - cycleOffset);
  const cycleIndex = Math.floor(totalT / WAVE_PERIOD) + 1;
  const phase = (totalT % WAVE_PERIOD) / WAVE_PERIOD;
  // Ease out slightly so the wavefront bursts briskly from the core and sweeps wide
  const eased = 1 - (1 - phase) * (1 - phase);

  const screenRadius = 0.08 + eased * 0.88;
  const worldRadius = 0.7 + eased * 11.4;
  const fade = Math.sin(Math.min(1, phase) * Math.PI);

  // Subtle camera orbit drift
  const drift = elapsed * 0.22;
  camera.position.x = Math.sin(drift) * 1.4;
  camera.position.z = 11.2 + Math.cos(drift) * 0.6;
  camera.lookAt(0.2, -0.35, -0.4);
  camera.updateMatrixWorld();

  // Animate 3D grid pillars & glowing caps along the expanding radial wave
  for (let i = 0; i < count; i++) {
    const { x, z } = nodeCoords[i];
    const dx = x - epicenter.x;
    const dz = z - epicenter.z;
    const d = Math.hypot(dx, dz);
    const diff = d - worldRadius;
    const wave = Math.exp(-((diff / 1.55) ** 2)) * fade;
    const height = 0.32 + wave * 1.85;

    dummy.position.set(x, height * 0.5, z);
    dummy.scale.set(1, height, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    pillars.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, height + 0.04, z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);

    if (wave > 0.05) {
      tmpColor.copy(colCyan).lerp(colMagenta, Math.min(1, Math.max(0, (diff + 1.2) / 2.4)));
      tmpColor.lerp(colIdle, 1 - wave);
    } else {
      tmpColor.copy(colIdle);
    }
    caps.setColorAt(i, tmpColor);
  }
  pillars.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  if (caps.instanceColor) caps.instanceColor.needsUpdate = true;

  waveRing.position.set(epicenter.x, 0.34, epicenter.z);
  waveRing.scale.setScalar(worldRadius);
  ringMat.opacity = 0.85 * fade;

  beacon.position.set(epicenter.x, 0.65 + Math.sin(elapsed * 4.5) * 0.12, epicenter.z);
  beacon.rotation.y = elapsed * 1.8;
  beacon.rotation.x = elapsed * 1.1;

  // Project epicenter to screen UV for synchronized post-process shockwave
  projCenter.set(epicenter.x, 0.25, epicenter.z).project(camera);
  postMat.uniforms.uCenter.value.set(projCenter.x * 0.5 + 0.5, projCenter.y * 0.5 + 0.5);
  postMat.uniforms.uRadius.value = screenRadius;
  postMat.uniforms.uFade.value = 0.35 + 0.65 * fade;

  radiusEl.textContent = screenRadius.toFixed(2);
  cycleEl.textContent = String(cycleIndex).padStart(2, '0');

  renderer.setRenderTarget(sceneTarget);
  renderer.render(scene, camera);

  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

function resize() {
  const w = Math.max(1, stage.clientWidth || window.innerWidth);
  const h = Math.max(1, stage.clientHeight || window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h);
  sceneTarget.setSize(Math.round(w * dpr), Math.round(h * dpr));
  postMat.uniforms.uAspect.value = w / h;
}
window.addEventListener('resize', resize);

// Synchronous initial render
renderAt(0);

function frame(now) {
  renderAt((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
