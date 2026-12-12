/**
 * TIG weld bead travel. A torch travels a seam across a brushed steel plate: the arc flares
 * at the tip, a molten puddle ripples just behind it, and the bead freezes ripple by ripple,
 * cooling through cherry into straw and blue heat-tint. Scroll drives the torch; sparks and
 * the arc flicker are pure functions of the same progress.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620; // scroll track height, in viewport heights
const SEAM_X0 = -6.3; // torch start
const SEAM_X1 = 6.3; // torch end
const COOL_LEN = 6.5; // world units over which the bead cools to steel
const RIPPLE_FREQ = 30; // weld ripple frequency along the bead
const SPARK_N = 220;
const SPARK_LIFE = 0.045; // progress units a spark lives
const ARC_WATTS = 140;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const track = document.querySelector('[data-track]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

track.style.height = TRACK_VH + 'vh';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101114');
scene.fog = new THREE.Fog('#101114', 14, 34);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function radialTexture(inner) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// --- Plate and bench --------------------------------------------------------------------------
const brushTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#9c9c9c';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 800; i++) {
    const y = rnd() * 512;
    const a = 0.04 + rnd() * 0.09;
    g.strokeStyle = rnd() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(30,30,30,${a})`;
    g.lineWidth = 1 + rnd() * 2;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y + (rnd() - 0.5) * 6);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
})();

const bench = new THREE.Mesh(
  new THREE.BoxGeometry(17, 0.3, 9.4),
  new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.85, envMapIntensity: 0.3 })
);
bench.position.y = -0.65;
scene.add(bench);
const plate = new THREE.Mesh(
  new THREE.BoxGeometry(14.6, 0.5, 7.4),
  new THREE.MeshStandardMaterial({ color: '#9aa2ac', metalness: 0.9, roughness: 0.42, roughnessMap: brushTex, envMapIntensity: 0.8 })
);
plate.position.y = -0.25;
plate.rotation.y = -0.14;
scene.add(plate);

// --- Bead -------------------------------------------------------------------------------------
const BEAD_X0 = SEAM_X0;
const beadGeo = new THREE.CylinderGeometry(0.14, 0.14, 1, 20, 1, false);
beadGeo.rotateZ(Math.PI / 2);
beadGeo.scale(1, 0.6, 1);
const beadMat = new THREE.ShaderMaterial({
  uniforms: {
    uTorchX: { value: SEAM_X0 },
    uX0: { value: BEAD_X0 },
    uCool: { value: COOL_LEN },
    uArcI: { value: 1 },
  },
  vertexShader: `
    varying vec3 vWorld;
    varying vec3 vNorm;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vNorm = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTorchX;
    uniform float uX0;
    uniform float uCool;
    uniform float uArcI;
    varying vec3 vWorld;
    varying vec3 vNorm;
    vec3 heatTint(float a) {
      vec3 c1 = vec3(1.0, 0.96, 0.82);
      vec3 c2 = vec3(1.0, 0.62, 0.20);
      vec3 c3 = vec3(0.86, 0.30, 0.10);
      vec3 c4 = vec3(0.94, 0.72, 0.28);
      vec3 c5 = vec3(0.35, 0.45, 0.62);
      vec3 c6 = vec3(0.42, 0.44, 0.47);
      vec3 col = mix(c1, c2, smoothstep(0.0, 0.10, a));
      col = mix(col, c3, smoothstep(0.10, 0.30, a));
      col = mix(col, c4, smoothstep(0.30, 0.55, a));
      col = mix(col, c5, smoothstep(0.55, 0.80, a));
      col = mix(col, c6, smoothstep(0.80, 1.0, a));
      return col;
    }
    void main() {
      float a = clamp((uTorchX - vWorld.x) / uCool, 0.0, 1.0);
      vec3 base = heatTint(a);
      float band = 0.5 + 0.5 * sin(vWorld.x * ${RIPPLE_FREQ.toFixed(1)});
      float formed = smoothstep(0.0, 0.06, a);
      float shade = 0.35 + 0.65 * clamp(vNorm.y, 0.0, 1.0);
      vec3 col = base * shade * (1.0 - band * 0.22 * formed);
      float heat = (1.0 - smoothstep(0.02, 0.42, a)) * uArcI;
      col += base * heat * 1.6;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const bead = new THREE.Mesh(beadGeo, beadMat);
bead.position.y = 0.02;
scene.add(bead);

// --- Puddle -----------------------------------------------------------------------------------
const puddleGeo = new THREE.CircleGeometry(0.5, 32);
puddleGeo.rotateX(-Math.PI / 2);
const puddleMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uArcI: { value: 1 } },
  transparent: true,
  depthWrite: false,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uArcI;
    varying vec2 vUv;
    void main() {
      float r = length(vUv - 0.5) * 2.0;
      float rip = 0.5 + 0.5 * sin(r * 16.0 - uTime * 7.0);
      vec3 col = mix(vec3(1.0, 0.88, 0.5), vec3(0.98, 0.4, 0.09), clamp(r * 1.2, 0.0, 1.0));
      col *= 0.75 + 0.5 * rip;
      float a = (1.0 - smoothstep(0.72, 1.0, r)) * uArcI;
      gl_FragColor = vec4(col * 1.5, a);
    }
  `,
});
const puddle = new THREE.Mesh(puddleGeo, puddleMat);
puddle.scale.set(1.25, 1, 0.7);
scene.add(puddle);

// --- Torch, arc, sparks -----------------------------------------------------------------------
const torch = new THREE.Group();
const ceramicMat = new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.45, metalness: 0.2 });
const torchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 16), ceramicMat);
torchBody.position.y = -0.25;
torch.add(torchBody);
const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.42, 16), ceramicMat);
nozzle.position.y = -0.68;
torch.add(nozzle);
const collet = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16), new THREE.MeshStandardMaterial({ color: '#3d4148', metalness: 0.8, roughness: 0.3 }));
collet.position.y = 0.05;
torch.add(collet);
const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.7, 12), new THREE.MeshStandardMaterial({ color: '#181a1e', roughness: 0.7 }));
handle.position.y = 0.45;
torch.add(handle);
const tungsten = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), new THREE.MeshStandardMaterial({ color: '#c9c4d4', emissive: '#fff2d8', emissiveIntensity: 2.4 }));
tungsten.position.y = -0.92;
torch.add(tungsten);
torch.rotation.z = 0.5;
scene.add(torch);

const arcGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture('rgba(255,220,160,1)'), color: '#ffd9a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
arcGlow.scale.set(2.0, 2.0, 1);
scene.add(arcGlow);
const arcCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture('rgba(255,255,240,1)'), color: '#fff6e0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
arcCore.scale.set(0.6, 0.6, 1);
scene.add(arcCore);
const arcLight = new THREE.PointLight('#ffb168', ARC_WATTS, 18, 2);
scene.add(arcLight);

const sparkDirs = [];
for (let i = 0; i < SPARK_N; i++) {
  const a = rnd() * Math.PI * 2;
  sparkDirs.push({
    v: new THREE.Vector3(Math.cos(a) * 0.7, 0.7 + rnd() * 0.9, Math.sin(a) * 0.7).normalize().multiplyScalar(0.9 + rnd() * 1.7),
    spawn: 0.03 + 0.9 * ((i * 0.61803) % 1),
  });
}
const sparkTex = radialTexture('rgba(255,255,255,1)');
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARK_N * 3);
const sparkCol = new Float32Array(SPARK_N * 3);
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
sparkGeo.setDrawRange(0, 0);
const sparks = new THREE.Points(
  sparkGeo,
  new THREE.PointsMaterial({ size: 0.055, map: sparkTex, transparent: true, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false })
);
sparks.frustumCulled = false;
scene.add(sparks);

// --- Backdrop and lights ----------------------------------------------------------------------
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 40),
  new THREE.MeshStandardMaterial({ color: '#141519', roughness: 1, envMapIntensity: 0.1 })
);
backdrop.position.set(0, 10, -13);
scene.add(backdrop);
const fill2 = new THREE.DirectionalLight('#8fa4c0', 0.5);
fill2.position.set(4, 6, 5);
scene.add(fill2);
scene.add(new THREE.HemisphereLight('#2e3440', '#141210', 0.5));

// --- Scroll -----------------------------------------------------------------------------------
let progress = 0;
function readScroll() {
  const total = track.offsetHeight - window.innerHeight;
  progress = total > 0 ? THREE.MathUtils.clamp(-track.getBoundingClientRect().top / total, 0, 1) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

const CAPTION_CENTERS = [0.05, 0.5, 0.95];
const TORCH_OFFSET = 0.44; // tip lands this far ahead of the torch origin

function update(p, t) {
  const torchX = THREE.MathUtils.lerp(SEAM_X0, SEAM_X1, p);
  const tipX = torchX + TORCH_OFFSET;
  const arcI = 1 - THREE.MathUtils.smoothstep(p, 0.94, 0.985);

  // Torch
  torch.position.set(tipX - Math.sin(0.5) * 0.92, 0.89 + Math.sin(t * 1.7) * 0.012, 0);
  const arcPos = new THREE.Vector3(tipX, 0.1, 0);
  arcGlow.position.copy(arcPos);
  arcCore.position.copy(arcPos);
  arcLight.position.set(tipX, 0.6, 0.3);
  const flicker = 0.86 + 0.1 * Math.sin(t * 41) + 0.06 * Math.sin(t * 77 + 1.3);
  arcGlow.material.opacity = 0.7 * arcI * flicker;
  arcCore.material.opacity = 0.9 * arcI * flicker;
  arcLight.intensity = ARC_WATTS * arcI * flicker;

  // Bead grows behind the tip
  const len = Math.max(0.02, tipX - BEAD_X0);
  bead.scale.x = len;
  bead.position.x = (BEAD_X0 + tipX) / 2;
  beadMat.uniforms.uTorchX.value = tipX;
  beadMat.uniforms.uArcI.value = arcI;

  // Puddle
  puddle.position.set(tipX - 0.12, 0.09, 0);
  const pulse = 1 + 0.06 * Math.sin(t * 9);
  puddle.scale.set(1.25 * pulse * arcI, 1, 0.7 * pulse * arcI);
  puddleMat.uniforms.uTime.value = t;
  puddleMat.uniforms.uArcI.value = arcI;

  // Sparks
  let visible = 0;
  if (arcI > 0.3) {
    for (let i = 0; i < SPARK_N; i++) {
      const s = sparkDirs[i];
      const age = (p - s.spawn) / SPARK_LIFE;
      if (age < 0 || age > 1) continue;
      sparkPos[visible * 3] = arcPos.x + s.v.x * age;
      sparkPos[visible * 3 + 1] = arcPos.y + s.v.y * age - 2.6 * age * age;
      sparkPos[visible * 3 + 2] = arcPos.z + s.v.z * age;
      const al = 1 - age;
      sparkCol[visible * 3] = al;
      sparkCol[visible * 3 + 1] = 0.62 * al;
      sparkCol[visible * 3 + 2] = 0.24 * al;
      visible++;
    }
  }
  sparkGeo.setDrawRange(0, visible);
  sparkGeo.attributes.position.needsUpdate = true;
  sparkGeo.attributes.color.needsUpdate = true;

  // Camera follows the torch
  const camX = THREE.MathUtils.lerp(SEAM_X0, SEAM_X1, p) * 0.75;
  camera.position.set(camX, 3.0, 8.4);
  camera.lookAt(camX * 0.9, 0.1, 0);

  // Captions and rail
  captions.forEach((el, i) => {
    const a = 1 - THREE.MathUtils.smoothstep(Math.abs(p - CAPTION_CENTERS[i]), 0.1, 0.19);
    el.style.opacity = a.toFixed(3);
    el.style.transform = `translateY(${((1 - a) * 16).toFixed(1)}px)`;
  });
  readout.textContent = arcI > 0.5 ? `${Math.round(150 + 14 * Math.sin(t * 9) + 6 * Math.sin(t * 23))} A` : '0 A';
  fillBar.style.transform = `scaleX(${p.toFixed(4)})`;
}

update(progress, 0);

function frame(nowMs) {
  update(progress, nowMs / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
