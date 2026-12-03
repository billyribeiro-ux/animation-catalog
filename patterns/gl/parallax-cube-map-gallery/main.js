/**
 * Parallax cube-map gallery.
 *
 * A small gallery room — walls, frames at two depths, ceiling light strips — is rendered
 * into a cube map every frame from the centre of a chrome sphere. Moving the pointer
 * orbits the camera around the sphere, so the reflection reads as a parallax: distant
 * artworks slide slowly across the chrome while the nearby ones sweep past.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CUBE_SIZE = 128; // cube-map face resolution
const ORBIT_RADIUS = 5.4; // camera distance from the sphere
const YAW_RANGE = 0.55; // radians of orbit the pointer can reach
const HEIGHT_RANGE = 0.85; // metres of height the pointer can reach
const FOLLOW = 0.07; // per-frame lerp toward the pointer pose
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tiltOut = document.querySelector('[data-tilt]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);

// The room: one back-faced box plus frames and light strips.
const room = new THREE.Mesh(
  new THREE.BoxGeometry(13, 5.2, 19),
  new THREE.MeshStandardMaterial({ color: '#ece7de', roughness: 0.92, metalness: 0, side: THREE.BackSide })
);
room.position.y = 2.6;
scene.add(room);

const floorMat = new THREE.MeshStandardMaterial({ color: '#3a332c', roughness: 0.55, metalness: 0.1 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 19), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = 0.011;
scene.add(floor);

scene.add(new THREE.AmbientLight('#fff2df', 0.85));
for (const [x, z] of [[-4.5, -6], [4.5, -6], [-4.5, 6], [4.5, 6]]) {
  const lamp = new THREE.PointLight('#ffe2c0', 42, 20, 2);
  lamp.position.set(x, 4.9, z);
  scene.add(lamp);
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.06, 0.24),
    new THREE.MeshBasicMaterial({ color: '#fff3e0' })
  );
  strip.position.set(x, 5.05, z);
  scene.add(strip);
}

// Artworks: frames at two depths per wall so the reflection carries parallax.
const loader = new THREE.TextureLoader();
const artworks = [
  { wall: 'left', z: -5.5, w: 2.3, h: 1.5, tex: 1 },
  { wall: 'left', z: 0.2, w: 1.7, h: 1.15, tex: 2 },
  { wall: 'left', z: 5.2, w: 2.3, h: 1.5, tex: 3 },
  { wall: 'right', z: -5.0, w: 1.7, h: 1.15, tex: 4 },
  { wall: 'right', z: 0.8, w: 2.3, h: 1.5, tex: 5 },
  { wall: 'right', z: 5.6, w: 1.7, h: 1.15, tex: 6 },
  { wall: 'far', z: 0, w: 3.4, h: 2.1, tex: 7 },
];
for (const art of artworks) {
  const texture = loader.load('/assets/abstract-0' + art.tex + '.jpg');
  texture.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(art.w + 0.18, art.h + 0.18, 0.07),
    new THREE.MeshStandardMaterial({ color: '#17150f', roughness: 0.4, metalness: 0.3 })
  );
  const canvasMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(art.w, art.h),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85 })
  );
  canvasMesh.position.z = 0.045;
  group.add(frame, canvasMesh);
  if (art.wall === 'left') {
    group.position.set(-6.42, 2.35, art.z);
    group.rotation.y = Math.PI / 2;
  } else if (art.wall === 'right') {
    group.position.set(6.42, 2.35, art.z);
    group.rotation.y = -Math.PI / 2;
  } else {
    group.position.set(0, 2.5, -9.42);
  }
  scene.add(group);
}

// Plinth and the chrome sphere that wears the room.
const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(0.68, 0.72, 0.72, 28),
  new THREE.MeshStandardMaterial({ color: '#c9c2b4', roughness: 0.6 })
);
plinth.position.y = 0.36;
scene.add(plinth);

const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(CUBE_SIZE, {
  generateMipmaps: true,
  minFilter: THREE.LinearMipmapLinearFilter,
});
const cubeCamera = new THREE.CubeCamera(0.2, 60, cubeRenderTarget);
scene.add(cubeCamera);

const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1.05, 64, 48),
  new THREE.MeshStandardMaterial({
    color: '#ffffff',
    metalness: 1,
    roughness: 0.045,
    envMap: cubeRenderTarget.texture,
    envMapIntensity: 1.15,
  })
);
sphere.position.y = 1.85;
scene.add(sphere);

// A slowly turning emissive piece gives the reflection something alive to parallax.
const kinetic = new THREE.Mesh(
  new THREE.TorusGeometry(0.42, 0.09, 14, 44),
  new THREE.MeshStandardMaterial({ color: '#502800', emissive: '#ff9a3d', emissiveIntensity: 2.2, roughness: 0.4 })
);
kinetic.position.set(4.1, 2.6, -5.6);
scene.add(kinetic);

function layout() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', layout);

// Pointer pose with an ambient drift on top, so the scene is never frozen.
const pointer = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
});

const pose = { yaw: 0, height: 2.15 };

renderer.setAnimationLoop((timeMs) => {
  const seconds = timeMs / 1000;
  kinetic.rotation.y = seconds * 0.55;
  kinetic.rotation.x = Math.sin(seconds * 0.4) * 0.5;
  kinetic.position.y = 2.6 + Math.sin(seconds * 0.8) * 0.18;

  const targetYaw = pointer.x * YAW_RANGE + Math.sin(seconds * 0.1) * 0.1;
  const targetHeight = 2.15 + pointer.y * HEIGHT_RANGE;
  pose.yaw += (targetYaw - pose.yaw) * FOLLOW;
  pose.height += (targetHeight - pose.height) * FOLLOW;

  camera.position.set(
    Math.sin(pose.yaw) * ORBIT_RADIUS,
    pose.height,
    Math.cos(pose.yaw) * ORBIT_RADIUS
  );
  camera.lookAt(0, 1.8, 0);

  // Wear the room: render the cube map from the sphere's centre, sphere hidden.
  sphere.visible = false;
  cubeCamera.position.copy(sphere.position);
  cubeCamera.update(renderer, scene);
  sphere.visible = true;

  tiltOut.textContent = pose.yaw.toFixed(2) + ' rad';
  renderer.render(scene, camera);
});

// One synchronous frame so the first capture shows the lit room in the chrome.
renderer.render(scene, camera);
