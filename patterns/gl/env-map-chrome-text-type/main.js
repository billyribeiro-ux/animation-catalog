/**
 * Chrome 3D lettering lit by a moving environment map.
 *
 * The word is drawn to a canvas once fonts are ready, then sampled as an alpha height
 * field: a dense plane pushes its vertices forward through a plateau plus a bevel ramp,
 * which reads as extruded lettering with beveled flanks. The material is fully metallic
 * with a physical anisotropy term, and the environment — a black studio with striped
 * lightbanks — rotates on scene.environmentRotation while the polish angle drifts, so
 * streak highlights sweep across the faces continuously.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'LUMEN';
const CANVAS_W = 2048;
const CANVAS_H = 440;
const PLATE_W = 9.4; // world width of the lettering plate
const DEPTH = 0.6; // extrusion height of the letter faces
const BEVEL = 0.32; // share of DEPTH spent on the beveled flank ramp
const ROUGHNESS = 0.16; // chrome roughness; lower is mirror-crisp
const ANISO = 0.9; // how strongly highlights stretch into streaks, 0-1
const ENV_SPEED = 0.17; // rad/s the striped lightbank turns
const POLISH_SPIN = 0.24; // rad/s the anisotropy direction rotates
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0f');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.3, 7.8);
camera.lookAt(0, 1.7, 0);

// The environment: a black room with elongated emissive panels. Long thin lights are what
// produce the streaky reflections the anisotropy then stretches further.
const envScene = new THREE.Scene();
const lamp = (color, w, h, x, y, z, rotY = 0, rotX = 0, rotZ = 0) => {
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
  );
  panel.position.set(x, y, z);
  panel.rotation.set(rotX, rotY, rotZ);
  envScene.add(panel);
};
lamp(0xffffff, 9, 0.45, 0, 2.7, -1.6); // long white bank, high back
lamp(0xfff3e2, 8, 0.4, -0.5, -1.1, 2.6, 0.4); // warm low bank, front left
lamp(0xffd2a6, 0.5, 8, -4.2, 0.2, -2, Math.PI / 2); // warm vertical strip, left
lamp(0xbcd6ff, 0.5, 8, 4.4, 0.6, 1, -Math.PI / 2); // cool vertical strip, right
lamp(0xffffff, 7, 7, 0, 5.6, 0, 0, Math.PI / 2); // soft overhead panel

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(envScene, 0.08).texture;
scene.environmentIntensity = 1.2;

scene.add(new THREE.DirectionalLight(0xdfe8ff, 0.3).translateX(2).translateY(5).translateZ(3));

// Mirror-soft floor so the plate sits in a real space.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(26, 64),
  new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.4, metalness: 0.55, envMapIntensity: 0.5 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Soft contact shadow under the lettering.
const shadowCv = document.createElement('canvas');
shadowCv.width = 256;
shadowCv.height = 128;
const sctx = shadowCv.getContext('2d');
const sgrad = sctx.createRadialGradient(128, 64, 8, 128, 64, 120);
sgrad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
sgrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
sctx.fillStyle = sgrad;
sctx.fillRect(0, 0, 256, 128);
const shadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(11, 2.8),
  new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(shadowCv),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  })
);
shadowMesh.rotation.x = -Math.PI / 2;
shadowMesh.position.y = 0.02;
scene.add(shadowMesh);

const chromeMat = new THREE.MeshPhysicalMaterial({
  color: 0xe6eaf2,
  metalness: 1,
  roughness: ROUGHNESS,
  anisotropy: ANISO,
  anisotropyRotation: 0,
  envMapIntensity: 1.3,
});

const group = new THREE.Group();
group.position.y = 1.85;
scene.add(group);

const smoothStep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

let letterMesh = null;

function buildLetters() {
  const cv = document.createElement('canvas');
  cv.width = CANVAS_W;
  cv.height = CANVAS_H;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#ffffff';
  cx.font = `900 ${Math.round(CANVAS_H * 0.78)}px 'Inter Var', 'Arial Black', sans-serif`;
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText(WORD, CANVAS_W / 2, CANVAS_H / 2 + 12);
  const img = cx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;

  const alphaAt = (px, py) => {
    px = Math.max(0, Math.min(CANVAS_W - 1.001, px));
    py = Math.max(0, Math.min(CANVAS_H - 1.001, py));
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const fx = px - x0;
    const fy = py - y0;
    const i = (y0 * CANVAS_W + x0) * 4 + 3;
    const a00 = img[i];
    const a10 = img[i + 4];
    const a01 = img[i + CANVAS_W * 4];
    const a11 = img[i + CANVAS_W * 4 + 4];
    return (a00 * (1 - fx) + a10 * fx) * (1 - fy) + (a01 * (1 - fx) + a11 * fx) * fy;
  };

  const plateH = PLATE_W * (CANVAS_H / CANVAS_W);
  const geo = new THREE.PlaneGeometry(PLATE_W, plateH, 260, 64);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / PLATE_W + 0.5;
    const v = 0.5 - pos.getY(i) / plateH;
    const a = alphaAt(u * (CANVAS_W - 1), v * (CANVAS_H - 1)) / 255;
    const h = smoothStep(0.45, 0.72, a) * DEPTH + smoothStep(0.12, 0.45, a) * DEPTH * BEVEL;
    pos.setZ(i, h);
  }
  geo.computeVertexNormals();
  letterMesh = new THREE.Mesh(geo, chromeMat);
  group.add(letterMesh);
  renderer.render(scene, camera); // synchronous frame with the letters in place
}

document.fonts.ready.then(buildLetters);
renderer.render(scene, camera); // first frame with floor and shadow before fonts settle

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  scene.environmentRotation.y = t * ENV_SPEED;
  chromeMat.anisotropyRotation = t * POLISH_SPIN;
  if (letterMesh) {
    letterMesh.rotation.y = Math.sin(t * 0.3) * 0.24;
    letterMesh.rotation.x = Math.sin(t * 0.21) * 0.06;
  }
  const envDeg = String(Math.round(((t * ENV_SPEED * 180) / Math.PI) % 360)).padStart(3, '0');
  const polDeg = String(Math.round(((t * POLISH_SPIN * 180) / Math.PI) % 360)).padStart(3, '0');
  readout.textContent = `ENV ${envDeg}° · POLISH ${polDeg}°`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
