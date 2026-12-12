/**
 * Silk reeling. A cocoon floats in a hot bath while one endless filament runs up through a
 * guide eye onto a reel above, laid in a figure-eight. Scroll pulls the thread: the shell
 * tumbles and shrinks, the spool fills with pale iridescent silk, and at the end only the
 * empty shell floats. Everything on screen is a pure function of scroll progress; steam and
 * a slow bob drift on top.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620; // scroll track height, in viewport heights
const REEL_TURNS = 24; // reel revolutions across the full scroll
const SPOOL_R0 = 0.15; // empty spool radius
const SPOOL_R1 = 0.68; // full spool radius
const SAG_REST = 1.6; // slack of the filament before reeling starts
const SAG_RUN = 0.42; // slack while reeling
const COCOON_SCALE = 1.3; // cocoon size at the start
const SHELL_SCALE = 0.3; // cocoon size when only the shell is left
const FILAMENT_R = 0.02; // thread radius
const STEAM_COUNT = 4;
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
renderer.toneMappingExposure = 1.02;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e8e0cf');
scene.fog = new THREE.Fog('#e8e0cf', 16, 36);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 90);

let seed = 11;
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

function fiberTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8a8a8a';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const a = rnd() * Math.PI * 2;
    const l = 6 + rnd() * 22;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(40,40,40,0.16)';
    g.lineWidth = 0.8 + rnd();
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 + 3, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  return t;
}

// --- Bath -------------------------------------------------------------------------------------
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: '#d7cdbb', roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const wood = new THREE.MeshStandardMaterial({ color: '#4a382a', roughness: 0.72 });
const tub = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.4, 1.05, 48, 1, true), wood);
tub.position.y = 0.525;
scene.add(tub);
const tubBottom = new THREE.Mesh(
  new THREE.CircleGeometry(3.42, 48),
  new THREE.MeshStandardMaterial({ color: '#3a2c20', roughness: 0.85 })
);
tubBottom.rotation.x = -Math.PI / 2;
tubBottom.position.y = 0.03;
scene.add(tubBottom);
const tubRim = new THREE.Mesh(
  new THREE.TorusGeometry(3.5, 0.075, 10, 60),
  new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.6 })
);
tubRim.rotation.x = Math.PI / 2;
tubRim.position.y = 1.05;
scene.add(tubRim);
const water = new THREE.Mesh(
  new THREE.CircleGeometry(3.4, 48),
  new THREE.MeshStandardMaterial({ color: '#20413c', roughness: 0.09, metalness: 0.35, envMapIntensity: 1.3 })
);
water.rotation.x = -Math.PI / 2;
water.position.y = 0.82;
scene.add(water);

// --- Cocoon -----------------------------------------------------------------------------------
const cocoonMat = new THREE.MeshPhysicalMaterial({
  color: '#f1e7d2',
  roughness: 0.58,
  transparent: true,
  sheen: 1,
  sheenColor: new THREE.Color('#fff8ea'),
  sheenRoughness: 0.6,
  clearcoat: 0.06,
  bumpMap: fiberTexture(),
  bumpScale: 0.5,
});
const cocoon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 32), cocoonMat);
scene.add(cocoon);
const cocoonShadow = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: radialTexture('rgba(10,14,16,0.6)'), transparent: true, depthWrite: false })
);
cocoonShadow.scale.set(2.2, 1.3, 1);
scene.add(cocoonShadow);
const cocoonPos = new THREE.Vector3(-1.5, 1.18, 0.9);

// --- Reel -------------------------------------------------------------------------------------
const reel = new THREE.Group();
reel.position.set(2.7, 4.35, -1.1);
reel.rotation.y = -0.55;
scene.add(reel);
const spin = new THREE.Group();
reel.add(spin);
const discMat = new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.6 });
const discGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.05, 36);
discGeo.rotateX(Math.PI / 2);
const discA = new THREE.Mesh(discGeo, discMat);
discA.position.z = 0.3;
spin.add(discA);
const discB = discA.clone();
discB.position.z = -0.3;
spin.add(discB);
const hubGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.72, 16);
hubGeo.rotateX(Math.PI / 2);
spin.add(new THREE.Mesh(hubGeo, new THREE.MeshStandardMaterial({ color: '#a8802e', metalness: 1, roughness: 0.35 })));
for (let i = 0; i < 6; i++) {
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.7, 0.05), discMat);
  spoke.rotation.z = (i / 6) * Math.PI;
  spin.add(spoke);
}
const silkMat = new THREE.MeshPhysicalMaterial({
  color: '#f2ead6',
  roughness: 0.42,
  sheen: 0.8,
  sheenColor: new THREE.Color('#ffffff'),
  iridescence: 0.5,
  iridescenceIOR: 1.2,
});
const spoolGeo = new THREE.CylinderGeometry(1, 1, 0.52, 36);
spoolGeo.rotateX(Math.PI / 2);
const spool = new THREE.Mesh(spoolGeo, silkMat);
spin.add(spool);

// Stand and guide eye
const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.6, 0.16), wood);
post.position.set(2.7, 2.3, -1.75);
scene.add(post);
const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.8), discMat);
arm.position.set(2.7, 4.35, -1.45);
scene.add(arm);
const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.2), discMat);
bracket.position.set(2.7, 3.3, -1.175);
scene.add(bracket);
const jib = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 0.07), discMat);
jib.position.set(1.65, 3.3, -0.6);
scene.add(jib);
const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6), discMat);
drop.position.set(0.7, 3.08, -0.6);
scene.add(drop);
const guidePos = new THREE.Vector3(0.7, 2.8, -0.6);
const eye = new THREE.Mesh(
  new THREE.TorusGeometry(0.075, 0.02, 8, 20),
  new THREE.MeshStandardMaterial({ color: '#a8802e', metalness: 1, roughness: 0.35 })
);
eye.position.copy(guidePos);
scene.add(eye);

// --- Filament ---------------------------------------------------------------------------------
const filamentMat = new THREE.MeshPhysicalMaterial({
  color: '#ffffff',
  roughness: 0.16,
  clearcoat: 1,
  clearcoatRoughness: 0.18,
  iridescence: 1,
  iridescenceIOR: 1.3,
  iridescenceThicknessRange: [120, 380],
  envMapIntensity: 1.7,
});
let filament = null;

// --- Steam ------------------------------------------------------------------------------------
const steamTex = radialTexture('rgba(255,255,255,0.9)');
const steams = [];
for (let i = 0; i < STEAM_COUNT; i++) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: steamTex, color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false })
  );
  s.userData = {
    phase: rnd() * Math.PI * 2,
    speed: 0.16 + rnd() * 0.12,
    x0: -1.5 + (rnd() - 0.5) * 1.8,
    z: 0.9 + (rnd() - 0.5) * 1.6,
  };
  steams.push(s);
  scene.add(s);
}

// --- Lights -----------------------------------------------------------------------------------
const key = new THREE.DirectionalLight('#ffe9cf', 1.5);
key.position.set(-5, 7, 6);
scene.add(key);
const coolFill = new THREE.DirectionalLight('#dfe8f2', 0.45);
coolFill.position.set(5, 4, -4);
scene.add(coolFill);
scene.add(new THREE.HemisphereLight('#f6efe2', '#6a5844', 0.5));

// --- Scroll -----------------------------------------------------------------------------------
let progress = 0;
function readScroll() {
  const total = track.offsetHeight - window.innerHeight;
  progress = total > 0 ? THREE.MathUtils.clamp(-track.getBoundingClientRect().top / total, 0, 1) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

const ZAXIS = new THREE.Vector3(0, 0, 1);
const CAPTION_CENTERS = [0.05, 0.5, 0.95];

function update(p, t) {
  // Reel and spool
  const spinAngle = p * REEL_TURNS * Math.PI * 2;
  spin.rotation.z = spinAngle;
  const spoolR = THREE.MathUtils.lerp(SPOOL_R0, SPOOL_R1, THREE.MathUtils.smoothstep(p, 0.1, 0.96));
  spool.scale.set(spoolR, spoolR, 1);

  // Cocoon tumbles and shrinks
  const shell = THREE.MathUtils.lerp(COCOON_SCALE, SHELL_SCALE, THREE.MathUtils.smoothstep(p, 0.16, 0.94));
  cocoon.scale.set(1.5 * shell, shell, shell);
  cocoon.rotation.z = p * Math.PI * 16;
  cocoon.position.set(cocoonPos.x, cocoonPos.y + Math.sin(t * 1.1) * 0.03, cocoonPos.z);
  cocoonMat.opacity = THREE.MathUtils.lerp(1, 0.62, THREE.MathUtils.smoothstep(p, 0.7, 1));
  cocoonShadow.position.set(cocoonPos.x, 0.85, cocoonPos.z);
  const shs = 1.2 * (shell / COCOON_SCALE) + 0.6;
  cocoonShadow.scale.set(shs * 1.5, shs, 1);

  // Filament: cocoon surface -> sag -> guide eye -> figure-eight point on the spool face
  const sag = THREE.MathUtils.lerp(SAG_REST, SAG_RUN, THREE.MathUtils.smoothstep(p, 0.0, 0.18));
  const attach = new THREE.Vector3(0, 0.5 * shell, 0).applyAxisAngle(ZAXIS, cocoon.rotation.z).add(cocoon.position);
  attach.y += 0.02;
  const mid = attach.clone().lerp(guidePos, 0.5);
  mid.y = Math.max(mid.y - sag, 0.92);
  reel.updateMatrixWorld(true);
  const spoolPoint = new THREE.Vector3(
    Math.cos(spinAngle) * (spoolR + 0.03),
    Math.sin(spinAngle) * (spoolR + 0.03),
    Math.sin(spinAngle * 0.5) * 0.16
  );
  spin.localToWorld(spoolPoint);
  const mid2 = guidePos.clone().lerp(spoolPoint, 0.5);
  mid2.y -= sag * 0.25;
  const curve = new THREE.CatmullRomCurve3([attach, mid, guidePos, mid2, spoolPoint], false, 'catmullrom', 0.8);
  const geo = new THREE.TubeGeometry(curve, 42, FILAMENT_R, 6, false);
  if (filament) {
    filament.geometry.dispose();
    filament.geometry = geo;
  } else {
    filament = new THREE.Mesh(geo, filamentMat);
    scene.add(filament);
  }

  // Steam
  steams.forEach((s) => {
    const cyc = ((t * s.userData.speed + s.userData.phase) % 1.6) / 1.6;
    s.position.y = 1.15 + cyc * 1.5;
    s.position.x = s.userData.x0 + Math.sin(t * 0.5 + s.userData.phase) * 0.25;
    s.position.z = s.userData.z;
    s.material.opacity = 0.13 * Math.sin(cyc * Math.PI);
    const sc = 0.8 + cyc * 1.3;
    s.scale.set(sc, sc, 1);
  });

  // Camera
  camera.position.set(-1.3 + p * 0.7, 2.9 + p * 0.9, 7.7 - p * 0.5);
  camera.lookAt(0.55, 1.95, 0.1);

  // Captions and rail
  captions.forEach((el, i) => {
    const a = 1 - THREE.MathUtils.smoothstep(Math.abs(p - CAPTION_CENTERS[i]), 0.1, 0.19);
    el.style.opacity = a.toFixed(3);
    el.style.transform = `translateY(${((1 - a) * 16).toFixed(1)}px)`;
  });
  readout.textContent = String(Math.round(p * 1180)).padStart(4, '0') + ' m';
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
