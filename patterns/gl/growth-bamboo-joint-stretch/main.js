/**
 * Bamboo culms growing node by node in fast spurts.
 *
 * Every internode, sheath half and leaf lives in an InstancedMesh whose matrix is a pure
 * function of the clock: a node snaps out with a slight overshoot, its sheath clings for a
 * beat then peels away, and leaves pop after their node is done. Because nothing carries
 * state, the grove can loop and warm-start anywhere.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPURT = 0.42; // seconds one internode takes to snap out
const PAUSE = 0.14; // rest between two nodes
const LEAF_DELAY = 0.55; // seconds after its node before a leaf pops
const SHEATH_LIFE = 0.7; // seconds a sheath clings before it peels
const HOLD_END = 6.6; // when the paper veil starts closing
const LOOP = 7.3; // seconds of the whole grow / hold / fade cycle
const HEIGHT_CM = 46; // world units to centimetres for the readout
const STALKS = [
  // x, z, nodes, delay, lean, scale
  [-2.0, 0.5, 7, 0.1, 0.06, 1.0],
  [0.5, -0.6, 6, 0.62, -0.08, 1.14],
  [1.7, 0.8, 5, 1.14, 0.1, 0.94],
  [-0.9, 1.6, 6, 1.62, -0.05, 0.86],
  [2.8, -1.2, 5, 2.08, 0.12, 0.8],
  [-3.0, -1.4, 5, 2.5, -0.1, 0.72],
];
const NODE_LEN = [0.6, 0.54, 0.49, 0.44, 0.4, 0.36, 0.32]; // internode rest length by index
const CULM_R = 0.052;
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (x) => x - Math.floor(x);
const rnd = (i) => frac(Math.sin(i * 127.1) * 43758.5453);
const easeOutBack = (x) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('[data-stage]');
const veil = document.querySelector('[data-veil]');
const dayEl = document.querySelector('[data-day]');
const heightEl = document.querySelector('[data-height]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#e7eedb');
scene.fog = new THREE.Fog('#e7eedb', 10, 24);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(5.4, 2.4, 7.0);

// Node schedule ------------------------------------------------------------------------------
// nodeStart(s, j): when internode j of stalk s fires. Bases are the resting stack heights.
const schedule = STALKS.map(([x, z, nodes, delay, lean, scale], s) => {
  const bases = [];
  let acc = 0;
  for (let j = 0; j < nodes; j++) {
    bases.push(acc);
    acc += NODE_LEN[j] * scale;
  }
  return { x, z, nodes, delay, lean, scale, bases, top: acc };
});
const nodeStart = (stalk, j) => stalk.delay + j * (SPURT + PAUSE);

// Ground, grass, stones ------------------------------------------------------
scene.add(new THREE.HemisphereLight(0xf7f9ea, 0x93a06a, 0.95));
const sun = new THREE.DirectionalLight(0xfff1d4, 1.35);
sun.position.set(6, 9, 5);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(11, 48).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#a9b87e', roughness: 1 })
);
scene.add(ground);

const mound = new THREE.Mesh(
  new THREE.SphereGeometry(3.4, 24, 16),
  new THREE.MeshStandardMaterial({ color: '#b3c088', roughness: 1 })
);
mound.scale.set(1.6, 0.28, 1);
mound.position.set(-2.5, -0.05, -3.5);
scene.add(mound);

const grassCount = 240;
const grass = new THREE.InstancedMesh(
  new THREE.ConeGeometry(0.014, 0.3, 5),
  new THREE.MeshStandardMaterial({ color: '#8fa568', roughness: 1 }),
  grassCount
);
{
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < grassCount; i++) {
    const a = rnd(i) * Math.PI * 2;
    const r = 0.7 + rnd(i + 91) * 5.4;
    dummy.position.set(Math.cos(a) * r, 0.12, Math.sin(a) * r - 1);
    dummy.rotation.set((rnd(i + 7) - 0.5) * 0.5, rnd(i + 3) * Math.PI, (rnd(i + 11) - 0.5) * 0.5);
    dummy.scale.setScalar(0.6 + rnd(i + 17) * 0.9);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    grass.setColorAt(i, tint.setHSL(0.24 + rnd(i + 5) * 0.05, 0.32, 0.4 + rnd(i + 9) * 0.16));
  }
}
scene.add(grass);

const stoneGeo = new THREE.DodecahedronGeometry(0.3, 0);
const stoneMat = new THREE.MeshStandardMaterial({ color: '#9aa287', roughness: 0.95 });
[[3.6, -2.4, 0.9], [-4.2, -1.2, 0.6], [2.2, 2.8, 0.45]].forEach(([x, z, s], i) => {
  const stone = new THREE.Mesh(stoneGeo, stoneMat);
  stone.position.set(x, 0.1 + s * 0.12, z);
  stone.scale.setScalar(s);
  stone.rotation.set(rnd(i) * 2, rnd(i + 2) * 3, rnd(i + 4) * 2);
  scene.add(stone);
});

// Soft contact shadows under each culm ------------------------
const shadowTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(46, 53, 36, 0.55)');
  grad.addColorStop(1, 'rgba(46, 53, 36, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
schedule.forEach((stalk) => {
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2), shadowMat);
  blob.position.set(stalk.x, 0.012, stalk.z);
  blob.scale.setScalar(0.7 + stalk.scale * 0.5);
  scene.add(blob);
});

// Instanced culms, sheaths, leaves ------------------------------------------
const internodes = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(0.86, 1, 1, 9),
  new THREE.MeshStandardMaterial({ color: '#9db56f', roughness: 0.62 }),
  schedule.reduce((n, s) => n + s.nodes, 0)
);
internodes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

const sheaths = new THREE.InstancedMesh(
  new THREE.ConeGeometry(1, 1, 8, 1, true, 0, Math.PI),
  new THREE.MeshStandardMaterial({ color: '#b39a66', roughness: 0.9, side: THREE.DoubleSide }),
  schedule.reduce((n, s) => n + s.nodes * 2, 0)
);
sheaths.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

// A leaf outline drawn once, reused by every leaf instance.
const leafGeo = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.28, 0.1, 0.62, 0.02);
  shape.quadraticCurveTo(0.9, -0.04, 1.05, -0.16);
  shape.quadraticCurveTo(0.72, -0.14, 0.42, -0.12);
  shape.quadraticCurveTo(0.16, -0.1, 0, 0);
  return new THREE.ShapeGeometry(shape, 12);
})();
const leafList = [];
schedule.forEach((stalk, s) => {
  for (let j = 2; j < stalk.nodes; j++) {
    leafList.push({ stalk, j, s, len: 0.5 + rnd(s * 31 + j) * 0.28, yaw: rnd(s * 7 + j * 3) * Math.PI * 2, even: leafList.length % 2 === 0 });
  }
});
const leaves = new THREE.InstancedMesh(
  leafGeo,
  new THREE.MeshStandardMaterial({ color: '#7fae5c', roughness: 0.7, side: THREE.DoubleSide }),
  leafList.length
);
leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

scene.add(internodes, sheaths, leaves);

// Young top internodes are brighter; the colour is fixed per instance.
{
  const tint = new THREE.Color();
  let k = 0;
  schedule.forEach((stalk) => {
    for (let j = 0; j < stalk.nodes; j++) {
      internodes.setColorAt(k, tint.setHSL(0.23, 0.34, 0.34 + (j / stalk.nodes) * 0.12));
      k++;
    }
  });
}

const dummy = new THREE.Object3D();
const zero = new THREE.Matrix4().makeScale(0, 0, 0);

// Height of the tallest culm right now, for the readout.
function tallestTop(t) {
  let top = 0;
  schedule.forEach((stalk) => {
    let h = 0;
    for (let j = 0; j < stalk.nodes; j++) {
      const g = clamp((t - nodeStart(stalk, j)) / SPURT, 0, 1);
      if (g <= 0) break;
      h += NODE_LEN[j] * stalk.scale * easeOutCubic(g);
    }
    if (h > top) top = h;
  });
  return top;
}

function update(t) {
  let k = 0;
  let sk = 0; // running instance offset for sheaths, global across stalks
  schedule.forEach((stalk, s) => {
    const sway = Math.sin(t * 0.85 + s * 1.7) * 0.02;
    for (let j = 0; j < stalk.nodes; j++, k++) {
      const g = clamp((t - nodeStart(stalk, j)) / SPURT, 0, 1);
      if (g <= 0) {
        internodes.setMatrixAt(k, zero);
      } else {
        const len = NODE_LEN[j] * stalk.scale * easeOutBack(g);
        const r = CULM_R * stalk.scale * (1 - j * 0.08);
        dummy.position.set(stalk.x + j * stalk.lean * 0.06, stalk.bases[j] + len / 2, stalk.z);
        dummy.rotation.set(0, 0, stalk.lean + sway * (0.3 + j / stalk.nodes));
        dummy.scale.set(r, len, r);
        dummy.updateMatrix();
        internodes.setMatrixAt(k, dummy.matrix);
      }

      // Two half-cones cling to the joint, then peel apart and fall away. Every instance is
      // written every frame so an unstarted node never leaves an identity matrix behind.
      const at = clamp((t - nodeStart(stalk, j)) / 0.25, 0, 1);
      const peel = clamp((t - nodeStart(stalk, j) - SPURT - SHEATH_LIFE) / 0.55, 0, 1);
      for (let half = 0; half < 2; half++) {
        const inst = sk + j * 2 + half;
        if (at <= 0 || peel >= 1) {
          sheaths.setMatrixAt(inst, zero);
          continue;
        }
        const dir = half === 0 ? 1 : -1;
        const yaw = rnd(s * 13 + j * 5 + half) * Math.PI * 2;
        const fall = easeOutCubic(peel);
        dummy.position.set(
          stalk.x + Math.sin(yaw) * fall * 0.08,
          stalk.bases[j] + 0.03 - fall * 0.18,
          stalk.z + Math.cos(yaw) * fall * 0.08
        );
        dummy.rotation.set(0, yaw, dir * fall * 1.35);
        dummy.scale.setScalar(Math.max(0.001, (0.5 + 0.5 * easeOutBack(at)) * CULM_R * 1.5 * stalk.scale * (1 - peel)));
        dummy.scale.y *= 0.45;
        dummy.updateMatrix();
        sheaths.setMatrixAt(inst, dummy.matrix);
      }
    }
    sk += stalk.nodes * 2;
  });
  internodes.instanceMatrix.needsUpdate = true;
  sheaths.instanceMatrix.needsUpdate = true;

  leafList.forEach((leaf, i) => {
    const st = nodeStart(leaf.stalk, leaf.j) + SPURT + LEAF_DELAY + (leaf.even ? 0.2 : 0);
    const lp = clamp((t - st) / 0.5, 0, 1);
    if (lp <= 0) {
      leaves.setMatrixAt(i, zero);
      return;
    }
    const s = leaf.stalk.scale;
    const yaw = leaf.yaw;
    const droop = 0.45 + Math.sin(t * 1.15 + leaf.yaw * 4) * 0.06 - easeOutBack(lp) * 0.08;
    dummy.position.set(
      leaf.stalk.x + Math.sin(yaw) * 0.05 + leaf.j * leaf.stalk.lean * 0.06,
      (leaf.stalk.bases[leaf.j] + NODE_LEN[leaf.j] * 0.85) * s,
      leaf.stalk.z + Math.cos(yaw) * 0.05
    );
    dummy.rotation.set(0, yaw, -droop);
    dummy.scale.setScalar(Math.max(0.001, easeOutBack(lp) * leaf.len));
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  });
  leaves.instanceMatrix.needsUpdate = true;

  // Readout + veil.
  const cm = Math.round(tallestTop(t) * HEIGHT_CM);
  const day = 3 + Math.round(26 * clamp(t / 4.0, 0, 1));
  dayEl.textContent = `DAY ${String(day).padStart(2, '0')}`;
  heightEl.textContent = `${String(cm).padStart(3, '0')} CM`;
  veil.style.opacity = String(
    Math.max(
      smooth(HOLD_END, LOOP, t),
      1 - smooth(0, 0.45, t)
    )
  );
}

update(0);
renderer.render(scene, camera);

function frame(now) {
  const t = (now - start) / 1000;
  camera.position.set(5.4 + Math.sin(t * 0.12) * 0.25, 2.4 + Math.sin(t * 0.09) * 0.12, 7.0);
  camera.lookAt(0.2, 1.6, 0);
  update(t % LOOP);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
const start = performance.now();
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
