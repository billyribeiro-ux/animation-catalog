/**
 * Stencil portal window. The gallery wall carries a circular aperture drawn as a
 * Shape-with-a-hole. A first pass renders only an invisible disc inside the aperture and
 * writes stencil bit 1 where it lands; every "other world" object tests against that bit, so
 * the violet universe with its floating shapes is visible strictly through the opening while
 * the warm gallery renders over it everywhere else. The camera drifts on an arc so the
 * parallax through the window sells the depth.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const APERTURE = { r: 2.0, cy: 3.2 }; // radius and height of the opening in the wall
const WALL = { w: 26, h: 9 };
const ALT_TINT = '#12082a';
const FLOATERS = 8; // drifting shapes in the other world
const CAMERA = { radius: 8.2, height: 3.4, speed: 0.14 };
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const azEl = document.querySelector('[data-az]');

// Stencil must be requested on the context: this three.js version defaults it to false.
const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e2d5bd');
scene.fog = new THREE.Fog('#e2d5bd', 14, 30);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 90);

// --- The gallery (warm side, stencil-off) -----------------------------------------------------
const sun = new THREE.DirectionalLight(0xffe8c4, 2.6);
sun.position.set(6, 9, 7);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xbfae95, 1.1));

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 16),
  new THREE.MeshStandardMaterial({ color: 0xcbb896, roughness: 0.55, metalness: 0.04 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, 8);
scene.add(floor);

// The wall with the aperture: one Shape, one hole.
const wallShape = new THREE.Shape();
wallShape.moveTo(-WALL.w / 2, 0);
wallShape.lineTo(WALL.w / 2, 0);
wallShape.lineTo(WALL.w / 2, WALL.h);
wallShape.lineTo(-WALL.w / 2, WALL.h);
wallShape.closePath();
const hole = new THREE.Path();
hole.absarc(0, APERTURE.cy, APERTURE.r, 0, Math.PI * 2, true);
wallShape.holes.push(hole);
const wall = new THREE.Mesh(
  new THREE.ShapeGeometry(wallShape, 48),
  new THREE.MeshStandardMaterial({ color: 0xead9ba, roughness: 0.8, metalness: 0, side: THREE.DoubleSide })
);
wall.position.z = 0;
scene.add(wall);

// Stone ring around the opening plus a glowing seal just in front of it.
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(APERTURE.r + 0.22, 0.3, 18, 72),
  new THREE.MeshStandardMaterial({ color: 0x8f7d5e, roughness: 0.42, metalness: 0.35 })
);
ring.position.set(0, APERTURE.cy, 0.25);
scene.add(ring);
const seal = new THREE.Mesh(
  new THREE.TorusGeometry(APERTURE.r + 0.02, 0.045, 8, 72),
  new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.85, 1.35), toneMapped: false })
);
seal.position.set(0, APERTURE.cy, 0.34);
scene.add(seal);

// Two pedestals flanking the aperture.
[-4.6, 4.6].forEach((x) => {
  const pedestal = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.5, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xa7946f, roughness: 0.6 })
  );
  pedestal.position.set(x, 0.75, 1.6);
  scene.add(pedestal);
  const orb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.34, 1),
    new THREE.MeshStandardMaterial({ color: 0xd8c9a8, roughness: 0.25, metalness: 0.7 })
  );
  orb.position.set(x, 1.95, 1.6);
  scene.add(orb);
});

// --- Stencil passes ---------------------------------------------------------------------------
// Pass 1: the punch. Invisible disc that writes stencil 1 over the aperture.
const punchMat = new THREE.MeshBasicMaterial();
punchMat.colorWrite = false;
punchMat.depthWrite = false;
punchMat.depthTest = false;
punchMat.stencilWrite = true;
punchMat.stencilRef = 1;
punchMat.stencilFunc = THREE.AlwaysStencilFunc;
punchMat.stencilZPass = THREE.ReplaceStencilOp;
punchMat.stencilZFail = THREE.KeepStencilOp;
punchMat.stencilFail = THREE.KeepStencilOp;
const punch = new THREE.Mesh(new THREE.CircleGeometry(APERTURE.r, 64), punchMat);
punch.position.set(0, APERTURE.cy, -0.02); // just behind the wall face
punch.renderOrder = -10;
scene.add(punch);

// Every other-world material must carry this: test against stencil 1, write nothing.
// fog:false keeps the gallery's warm fog from washing over the violet side.
const behindStencil = {
  fog: false,
  stencilWrite: true,
  stencilWriteMask: 0,
  stencilRef: 1,
  stencilFunc: THREE.EqualStencilFunc,
  stencilFail: THREE.KeepStencilOp,
  stencilZFail: THREE.KeepStencilOp,
  stencilZPass: THREE.KeepStencilOp,
};
const applyStencil = (mat) => Object.assign(mat, behindStencil);

// --- The other world (violet side, stencil-tested) --------------------------------------------
const altGroup = new THREE.Group();
scene.add(altGroup);

// Sky dome: vertical gradient on a canvas, inside-out sphere.
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 4;
skyCanvas.height = 256;
const skyCtx = skyCanvas.getContext('2d');
const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
skyGrad.addColorStop(0, '#050211');
skyGrad.addColorStop(0.55, ALT_TINT);
skyGrad.addColorStop(0.8, '#241040');
skyGrad.addColorStop(1, '#3a1560');
skyCtx.fillStyle = skyGrad;
skyCtx.fillRect(0, 0, 4, 256);
const skyTexture = new THREE.CanvasTexture(skyCanvas);
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(34, 24, 16),
  applyStencil(new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide }))
);
sky.position.set(0, 2, -10);
altGroup.add(sky);

// Alien ground: dark plane with a glowing violet grid fading with distance.
const gridCanvas = document.createElement('canvas');
gridCanvas.width = 512;
gridCanvas.height = 512;
const gctx = gridCanvas.getContext('2d');
gctx.fillStyle = '#080414';
gctx.fillRect(0, 0, 512, 512);
gctx.strokeStyle = 'rgba(190,110,255,0.75)';
gctx.lineWidth = 2;
for (let i = 0; i <= 8; i++) {
  const p = (i / 8) * 512;
  gctx.beginPath();
  gctx.moveTo(p, 0); gctx.lineTo(p, 512);
  gctx.moveTo(0, p); gctx.lineTo(512, p);
  gctx.stroke();
}
const gridTexture = new THREE.CanvasTexture(gridCanvas);
gridTexture.wrapS = gridTexture.wrapT = THREE.RepeatWrapping;
gridTexture.repeat.set(10, 10);
const altGround = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  applyStencil(new THREE.MeshBasicMaterial({ map: gridTexture }))
);
altGround.rotation.x = -Math.PI / 2;
altGround.position.set(0, 0, -18);
altGroup.add(altGround);

// Floating polyhedra, wireframe shells with dark cores, drifting and turning.
const floaters = [];
const shapes = [new THREE.IcosahedronGeometry(1, 0), new THREE.OctahedronGeometry(1, 0), new THREE.TetrahedronGeometry(1, 0)];
for (let i = 0; i < FLOATERS; i++) {
  const size = 0.5 + (i % 3) * 0.35;
  const geo = shapes[i % shapes.length];
  const shell = new THREE.Mesh(
    geo,
    applyStencil(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.9, 1.25), wireframe: true, toneMapped: false }))
  );
  const core = new THREE.Mesh(
    geo,
    applyStencil(new THREE.MeshBasicMaterial({ color: 0x090318 }))
  );
  core.scale.setScalar(0.55);
  const group = new THREE.Group();
  group.add(core, shell);
  group.position.set(
    -5.5 + ((i * 5.3) % 11),
    1.6 + ((i * 2.7) % 5),
    -1.5 - (i * 1.35)
  );
  group.scale.setScalar(size);
  altGroup.add(group);
  floaters.push({
    group,
    spin: 0.2 + (i % 4) * 0.12,
    bobPhase: i * 1.9,
    bobAmp: 0.25 + (i % 3) * 0.12,
  });
}

// A pink moon low over the alien horizon, with an additive halo.
const altMoon = new THREE.Mesh(
  new THREE.SphereGeometry(1.5, 24, 24),
  applyStencil(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.7, 1.0), toneMapped: false }))
);
altMoon.position.set(-7, 5.4, -26);
altGroup.add(altMoon);
const haloCanvas = document.createElement('canvas');
haloCanvas.width = 64;
haloCanvas.height = 64;
const hctx = haloCanvas.getContext('2d');
const haloGrad = hctx.createRadialGradient(32, 32, 4, 32, 32, 31);
haloGrad.addColorStop(0, 'rgba(255,150,210,0.55)');
haloGrad.addColorStop(1, 'rgba(255,150,210,0)');
hctx.fillStyle = haloGrad;
hctx.fillRect(0, 0, 64, 64);
const halo = new THREE.Sprite(applyStencil(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(haloCanvas), blending: THREE.AdditiveBlending, depthWrite: false })));
halo.scale.setScalar(9);
halo.position.copy(altMoon.position);
halo.position.z += 2; // in front of the moon's surface so the depth test keeps it visible
altGroup.add(halo);

// Stars in the other world's sky.
const starPos = new Float32Array(260 * 3);
for (let i = 0; i < 260; i++) {
  const r = 20 + Math.random() * 10;
  const th = Math.random() * Math.PI * 2;
  const ph = Math.acos(2 * Math.random() - 1);
  starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
  starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.7 + 0.5;
  starPos[i * 3 + 2] = -10 + r * Math.sin(ph) * Math.sin(th) * 0.6;
}
const altStars = new THREE.Points(
  new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(starPos, 3)),
  applyStencil(new THREE.PointsMaterial({ color: 0xd8c8ff, size: 1.6, sizeAttenuation: false, toneMapped: false }))
);
altGroup.add(altStars);

// renderOrder does not inherit from a group: a Group's renderOrder only becomes the sort's
// groupOrder, which ranked the whole subtree ahead of the stencil punch. Tag every other-world
// object directly, so the order is punch (-10) -> other world (-5) -> warm gallery (0).
altGroup.traverse((o) => {
  if (o.material) o.renderOrder = -5;
});

const lookTarget = new THREE.Vector3(0, APERTURE.cy, 0);
let azimuth = 0;

renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  azimuth = Math.sin(time * CAMERA.speed) * 34;
  const rad = (azimuth * Math.PI) / 180;
  camera.position.set(
    Math.sin(rad) * CAMERA.radius,
    CAMERA.height + Math.sin(time * 0.21) * 0.22,
    Math.cos(rad) * CAMERA.radius + 1.2
  );
  camera.lookAt(lookTarget);
  floaters.forEach((f) => {
    f.group.rotation.y = time * f.spin;
    f.group.rotation.x = time * f.spin * 0.6;
    f.group.position.y += Math.sin(time * 0.6 + f.bobPhase) * f.bobAmp * 0.004;
  });
  seal.material.color.setRGB(0.3, 0.8 + 0.25 * Math.sin(time * 2.2), 1.3);
  renderer.render(scene, camera);
});
// Render one frame synchronously so the first capture is never blank.
renderer.render(scene, camera);

setInterval(() => {
  azEl.textContent = String(Math.round((azimuth + 360) % 360)).padStart(3, '0') + '\u00b0';
}, 120);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
