/**
 * Whip pan between framings: the camera holds a composed shot, then snaps across the hall
 * in a fast pan — the target swings in on a strong ease, the field of view punches wide and
 * a few degrees of roll slip in mid-move — before settling on the next framing. Scroll
 * scrubs the whole sequence; the holds land at 0%, 44–62% and 76–100% of the track.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;       // seconds the camera lags behind the scroll
const WHIP = 0.14;       // share of the scroll each whip takes
const W1 = 0.30;         // where the first whip starts (west to hall)
const W2 = 0.62;         // where the second whip starts (hall to east)
const HOLD_FOV = 44;     // field of view while holding a framing
const WHIP_FOV = 62;     // field of view punched to mid-whip
const WHIP_ROLL = 4.5;   // degrees of roll slipped in mid-whip
const FOV = HOLD_FOV;
const WALL = '#e7e2d5';
const FLOOR = '#26231e';
const FRAME = '#14120e';
const ACCENT = '#c73e2a';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const frameReadout = document.querySelector('[data-frame]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e2ddd0');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 120);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8f8878, 0.6));

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(44, 40),
  new THREE.MeshStandardMaterial({ color: FLOOR, roughness: 0.92 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// The atrium wall: painted typography on a canvas texture.
const wallCanvas = document.createElement('canvas');
wallCanvas.width = 2048;
wallCanvas.height = 768;
const wallCtx = wallCanvas.getContext('2d');
const paintWall = () => {
  wallCtx.fillStyle = WALL;
  wallCtx.fillRect(0, 0, wallCanvas.width, wallCanvas.height);
  wallCtx.textAlign = 'center';
  wallCtx.fillStyle = 'rgba(23, 20, 16, 0.88)';
  wallCtx.font = '800 300px "Mona Sans", Inter, sans-serif';
  wallCtx.fillText('FORMA', 1024, 430);
  wallCtx.fillStyle = 'rgba(23, 20, 16, 0.55)';
  wallCtx.font = '500 42px Inter, sans-serif';
  wallCtx.fillText('T R I E N N A L E   —   H A L L   I V', 1024, 530);
  wallTex.needsUpdate = true;
};
const wallTex = new THREE.CanvasTexture(wallCanvas);
wallTex.colorSpace = THREE.SRGBColorSpace;
wallTex.anisotropy = 8;
paintWall();
document.fonts.load('800 300px "Mona Sans"').then(paintWall).catch(() => {});
const atriumWall = new THREE.Mesh(
  new THREE.PlaneGeometry(26, 9.75),
  new THREE.MeshBasicMaterial({ map: wallTex })
);
atriumWall.position.set(0, 4.6, -9.5);
scene.add(atriumWall);

// The two side wings, each with a framed artwork, a bench and a light bar.
const loader = new THREE.TextureLoader();
const wing = (side, image) => {
  const sign = side === 'west' ? -1 : 1;
  const facing = side === 'west' ? Math.PI / 2 : -Math.PI / 2;
  const wallPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 9),
    new THREE.MeshBasicMaterial({ color: WALL })
  );
  wallPanel.position.set(sign * 9, 4.2, -1);
  wallPanel.rotation.y = facing;
  scene.add(wallPanel);
  const artFrame = new THREE.Mesh(
    new THREE.BoxGeometry(3.3, 2.5, 0.12),
    new THREE.MeshStandardMaterial({ color: FRAME, roughness: 0.6 })
  );
  artFrame.position.set(sign * 8.9, 2.7, -1.4);
  artFrame.rotation.y = facing;
  scene.add(artFrame);
  const artMat = new THREE.MeshBasicMaterial();
  loader.load(image, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    artMat.map = texture;
    artMat.needsUpdate = true;
  });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.2), artMat);
  art.position.set(sign * 8.82, 2.7, -1.4);
  art.rotation.y = facing;
  scene.add(art);
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.42, 0.95),
    new THREE.MeshStandardMaterial({ color: FRAME, roughness: 0.8 })
  );
  bench.position.set(sign * 6.4, 0.21, -1.4);
  scene.add(bench);
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.06, 2.6),
    new THREE.MeshBasicMaterial({ color: '#fff6e2' })
  );
  bar.position.set(sign * 8.9, 6.6, -1.4);
  scene.add(bar);
};
wing('west', '/assets/abstract-03.jpg');
wing('east', '/assets/abstract-06.jpg');

// The atrium centrepiece: chrome knot on a plinth, ringed by a red arc on the floor.
const plinth = new THREE.Mesh(
  new THREE.BoxGeometry(1.35, 1.05, 1.35),
  new THREE.MeshStandardMaterial({ color: '#171410', roughness: 0.7 })
);
plinth.position.set(0, 0.525, -5.6);
scene.add(plinth);
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.6, 0.2, 160, 24),
  new THREE.MeshStandardMaterial({ color: '#c9ccd3', metalness: 1, roughness: 0.12, envMapIntensity: 1.2 })
);
knot.position.set(0, 2.25, -5.6);
scene.add(knot);
const arc = new THREE.Mesh(
  new THREE.TorusGeometry(3.2, 0.09, 10, 80),
  new THREE.MeshBasicMaterial({ color: ACCENT })
);
arc.rotation.x = Math.PI / 2;
arc.position.set(0, 0.05, -0.6);
scene.add(arc);
const centreBar = new THREE.Mesh(
  new THREE.BoxGeometry(2.6, 0.06, 0.4),
  new THREE.MeshBasicMaterial({ color: '#fff6e2' })
);
centreBar.position.set(0, 7.2, -5.6);
scene.add(centreBar);

// Framings: position and look-at target for each hold.
const FRAMES = {
  west: { p: [-1.7, 2.3, 1.3], t: [-9, 2.6, -1.4] },
  hall: { p: [0, 2.3, 0.2], t: [0, 2.4, -6] },
  east: { p: [1.7, 2.3, 1.3], t: [9, 2.6, -1.4] },
};
const DEG = Math.PI / 180;
const view = {
  px: FRAMES.west.p[0], py: FRAMES.west.p[1], pz: FRAMES.west.p[2],
  tx: FRAMES.west.t[0], ty: FRAMES.west.t[1], tz: FRAMES.west.t[2],
  fov: HOLD_FOV, roll: 0,
};

// Scroll scrubs the sequence of holds and whips. Durations sum to 1 with a padding marker.
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      frameReadout.textContent =
        p < W1 ? '01 \u00B7 WEST WALL'
        : p < W1 + WHIP ? 'WHIP \u2014'
        : p < W2 ? '02 \u00B7 ATRIUM'
        : p < W2 + WHIP ? 'WHIP \u2014'
        : '03 \u00B7 EAST WALL';
      gsap.set(fill, { scaleX: p });
    },
  },
});
const whipTo = (target, at) => {
  timeline.to(view, { px: target.p[0], py: target.p[1], pz: target.p[2], duration: WHIP, ease: 'power2.inOut' }, at);
  timeline.to(view, { tx: target.t[0], ty: target.t[1], tz: target.t[2], duration: WHIP, ease: 'power4.inOut' }, at);
  timeline.to(view, { fov: WHIP_FOV, duration: WHIP / 2, ease: 'power2.in' }, at);
  timeline.to(view, { fov: HOLD_FOV, duration: WHIP / 2, ease: 'power2.out' }, at + WHIP / 2);
  timeline.to(view, { roll: WHIP_ROLL, duration: WHIP / 2, ease: 'power2.in' }, at);
  timeline.to(view, { roll: 0, duration: WHIP / 2, ease: 'power2.out' }, at + WHIP / 2);
};
whipTo(FRAMES.hall, W1);
whipTo(FRAMES.east, W2);
const pad = {};
timeline.set(pad, {}, 1);

renderer.setAnimationLoop(() => {
  camera.position.set(view.px, view.py, view.pz);
  camera.lookAt(view.tx, view.ty, view.tz);
  camera.rotateZ(view.roll * DEG);
  camera.fov = view.fov;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
