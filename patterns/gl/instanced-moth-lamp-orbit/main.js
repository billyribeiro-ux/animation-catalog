/**
 * Moths looping around a pointer-driven porch lamp.
 *
 * Each moth is one instance of a shared three-quad geometry (body plus two wings); the
 * vertex shader flaps the wings around the body axis and orients every moth along its own
 * flight direction, both fed by per-instance attributes. On the CPU each moth chases a
 * wandering orbit around the lamp with its own lag, so when the lamp glides after the
 * pointer the swarm streams after it instead of teleporting. A warm point light rides with
 * the lamp and pools on the porch wall and floor.
 */
import * as THREE from 'three';

// --- Tunables --------------------------------------------------------------------------------
const MOTHS = 240; // instanced moths
const CHASE_MIN = 2.2; // slowest per-moth pursuit of its orbit point (1/s)
const CHASE_MAX = 5.2; // fastest pursuit
const ORBIT_R_MIN = 0.8; // closest loop to the lamp
const ORBIT_R_MAX = 3.1; // farthest loop
const FLUTTER = 1.6; // jitter amplitude of the erratic loop
const LAMP_RATE = 3.2; // how fast the lamp chases the pointer
const LAMP_X = 11; // pointer clamp, half width
const LAMP_LOW = 2.2; // pointer clamp, lowest lamp height
const LAMP_HIGH = 8.4; // pointer clamp, highest lamp height
const IDLE_AFTER = 2.6; // seconds without pointer movement before the lamp drifts on its own
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const lampOut = document.querySelector('[data-lamp]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a120e');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 4.6, 15.5);
camera.lookAt(0, 4.2, 0);

// Porch: a wall to catch the lamp's pool of light, a floor, and a beam up top.
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 30),
  new THREE.MeshStandardMaterial({ color: 0x1a241e, roughness: 0.95 })
);
wall.position.set(0, 5, -7.5);
scene.add(wall);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 26),
  new THREE.MeshStandardMaterial({ color: 0x101713, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.1;
scene.add(floor);
const beam = new THREE.Mesh(
  new THREE.BoxGeometry(30, 0.55, 0.7),
  new THREE.MeshStandardMaterial({ color: 0x3a2b1c, roughness: 0.8 })
);
beam.position.set(0, 10.6, 2.2);
scene.add(beam);
scene.add(new THREE.HemisphereLight('#2c3d33', '#0c110d', 0.5));
const moon = new THREE.DirectionalLight('#9fc4b2', 0.22);
moon.position.set(-8, 14, -4);
scene.add(moon);

// The lamp: glowing core, a thin cage, and one warm light that moves with it.
const lamp = new THREE.Group();
const core = new THREE.Mesh(
  new THREE.SphereGeometry(0.24, 18, 14),
  new THREE.MeshStandardMaterial({ color: 0x4a3417, emissive: 0xffc06a, emissiveIntensity: 2.6 })
);
lamp.add(core);
const cageMat = new THREE.MeshStandardMaterial({ color: 0x1c1710, roughness: 0.6, metalness: 0.4 });
for (let i = 0; i < 4; i++) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.62, 0.035), cageMat);
  const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
  bar.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3);
  lamp.add(bar);
}
const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 24), cageMat);
topRing.rotation.x = Math.PI / 2;
topRing.position.y = 0.31;
lamp.add(topRing);
const botRing = topRing.clone();
botRing.position.y = -0.31;
lamp.add(botRing);
const hook = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 20), cageMat);
hook.position.y = 0.44;
lamp.add(hook);
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const lampGlow = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb45e, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
);
lampGlow.scale.setScalar(4.6);
lamp.add(lampGlow);
const lampLight = new THREE.PointLight(0xffb45e, 55, 40, 2);
lamp.add(lampLight);
lamp.position.set(0, 5.4, 1.5);
scene.add(lamp);

// Moth geometry: body quad plus two wing quads; the shader flaps the wings.
//   aPart: 0 body, 1 left wing, 2 right wing. Local forward is +z, up is +y.
const mothVerts = [];
const mothParts = [];
const pushQuad = (verts, part) => {
  const [a, b, c, d] = verts;
  mothVerts.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < 6; i++) mothParts.push(part);
};
pushQuad(
  [
    [-0.05, 0, -0.16],
    [0.05, 0, -0.16],
    [0.05, 0, 0.16],
    [-0.05, 0, 0.16],
  ],
  0
);
pushQuad(
  [
    [0.03, 0, -0.1],
    [0.3, 0, -0.18],
    [0.3, 0, 0.1],
    [0.03, 0, 0.12],
  ],
  2
);
pushQuad(
  [
    [-0.03, 0, -0.1],
    [-0.3, 0, -0.18],
    [-0.3, 0, 0.1],
    [-0.03, 0, 0.12],
  ],
  1
);
const mothGeo = new THREE.InstancedBufferGeometry();
mothGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mothVerts), 3));
mothGeo.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(mothParts), 1));
const iPos = new Float32Array(MOTHS * 3);
const iDir = new Float32Array(MOTHS * 3);
const iSeed = new Float32Array(MOTHS * 4); // phase, scale, flapRate, tint
const posArr = new Float32Array(MOTHS * 3);
const prevArr = new Float32Array(MOTHS * 3);
const chase = new Float32Array(MOTHS);
const radius = new Float32Array(MOTHS);
const speed1 = new Float32Array(MOTHS);
const speed2 = new Float32Array(MOTHS);
const wobble = new Float32Array(MOTHS);
for (let i = 0; i < MOTHS; i++) {
  radius[i] = ORBIT_R_MIN + Math.random() * (ORBIT_R_MAX - ORBIT_R_MIN);
  speed1[i] = 0.5 + Math.random() * 0.9;
  speed2[i] = 0.9 + Math.random() * 1.4;
  wobble[i] = Math.random() * Math.PI * 2;
  chase[i] = CHASE_MIN + Math.random() * (CHASE_MAX - CHASE_MIN);
  const a = Math.random() * Math.PI * 2;
  iPos[i * 3] = Math.cos(a) * radius[i];
  iPos[i * 3 + 1] = 5.4 + (Math.random() - 0.5) * 2;
  iPos[i * 3 + 2] = 1.5 + Math.sin(a) * radius[i];
  prevArr.set(iPos.subarray(i * 3, i * 3 + 3), i * 3);
  iDir[i * 3] = 1;
  iDir[i * 3 + 2] = 0.2;
  iSeed[i * 4] = Math.random();
  iSeed[i * 4 + 1] = 0.8 + Math.random() * 0.5;
  iSeed[i * 4 + 2] = (6 + Math.random() * 5) * Math.PI * 2; // wingbeat 6–11 Hz
  iSeed[i * 4 + 3] = Math.random();
}
posArr.set(iPos);
prevArr.set(iPos);
mothGeo.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 3).setUsage(THREE.DynamicDrawUsage));
mothGeo.setAttribute('iDir', new THREE.InstancedBufferAttribute(iDir, 3).setUsage(THREE.DynamicDrawUsage));
mothGeo.setAttribute('iSeed', new THREE.InstancedBufferAttribute(iSeed, 4));
mothGeo.instanceCount = MOTHS;
const mothMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uLamp: { value: new THREE.Vector3() } },
  vertexShader: /* glsl */ `
    attribute vec3 iPos;
    attribute vec3 iDir;
    attribute vec4 iSeed; // phase, scale, flapRate, tint
    attribute float aPart;
    uniform float uTime;
    varying float vPart;
    varying float vTint;
    void main() {
      // Wings beat around the body axis; the beat slows and deepens like a real flutter.
      float beat = sin(uTime * iSeed.z + iSeed.x * 40.0);
      float a = beat * (0.55 + 0.35 * sin(uTime * 0.31 + iSeed.x * 20.0));
      float side = aPart > 1.5 ? 1.0 : -1.0;
      vec3 p = position;
      if (aPart > 0.5) {
        float ang = a * side;
        float c = cos(ang);
        float s = sin(ang);
        p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
      }
      vec3 f = normalize(iDir);
      vec3 upGuess = abs(f.y) > 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
      vec3 r = normalize(cross(upGuess, f));
      vec3 u2 = cross(f, r);
      vec3 world = iPos + (r * p.x + u2 * p.y + f * p.z) * iSeed.y;
      gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      vPart = aPart;
      vTint = iSeed.w;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uLamp;
    varying float vPart;
    varying float vTint;
    void main() {
      vec3 body = vec3(0.14, 0.11, 0.08);
      vec3 wing = vec3(0.9, 0.84, 0.66);
      vec3 col = mix(wing, body, step(0.5, vPart));
      col *= 0.82 + 0.18 * vTint;
      gl_FragColor = vec4(col, vPart > 0.5 ? 0.9 : 1.0);
    }
  `,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const moths = new THREE.Mesh(mothGeo, mothMat);
moths.frustumCulled = false;
moths.renderOrder = 4;
scene.add(moths);

// Pointer → lamp goal on the z = 0 plane.
const lampGoal = new THREE.Vector3(0, 5.4, 1.5);
const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
let lastMove = -10;
let tNow = 0;
window.addEventListener('pointermove', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (ray.ray.intersectPlane(planeZ, hit)) {
    lampGoal.set(
      THREE.MathUtils.clamp(hit.x, -LAMP_X, LAMP_X),
      THREE.MathUtils.clamp(hit.y, LAMP_LOW, LAMP_HIGH),
      1.5
    );
    lastMove = tNow;
  }
});

let tPrev = 0;
renderer.setAnimationLoop((ms) => {
  tNow = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, tNow - tPrev));
  tPrev = tNow;

  // The lamp follows the pointer, or drifts a slow loop when the pointer rests.
  const active = tNow - lastMove < IDLE_AFTER;
  if (!active) {
    lampGoal.set(Math.sin(tNow * 0.4) * 4.5, 5.4 + Math.sin(tNow * 0.7) * 1.2, 1.5);
  }
  lamp.position.lerp(lampGoal, 1 - Math.exp(-dt * LAMP_RATE));
  lampOut.textContent = active ? 'following' : 'drifting';
  const flicker = 1 + Math.sin(tNow * 9.3) * 0.04 + Math.sin(tNow * 23.7) * 0.03;
  lampLight.intensity = 55 * flicker;
  core.material.emissiveIntensity = 2.6 * flicker;
  lampGlow.scale.setScalar(4.6 * flicker);
  mothMat.uniforms.uLamp.value.copy(lamp.position);

  // Each moth chases a wandering orbit point around the lamp with its own lag.
  const lx = lamp.position.x;
  const ly = lamp.position.y;
  const lz = lamp.position.z;
  for (let i = 0; i < MOTHS; i++) {
    const ix = i * 3;
    const px = posArr[ix];
    const py = posArr[ix + 1];
    const pz = posArr[ix + 2];
    const ph = iSeed[i * 4] * Math.PI * 2;
    const dx =
      lx + Math.cos(tNow * speed1[i] + ph) * radius[i] + Math.sin(tNow * speed2[i] + ph * 2.1) * radius[i] * 0.35;
    const dy =
      ly + Math.sin(tNow * speed2[i] * 0.8 + ph * 1.7) * radius[i] * 0.45 + Math.cos(tNow * speed1[i] * 1.3 + ph) * 0.22;
    const dz =
      lz + Math.sin(tNow * speed1[i] * 0.9 + ph * 1.3) * radius[i] * 0.7 + Math.cos(tNow * speed2[i] + ph * 3.1) * radius[i] * 0.2;
    const k = 1 - Math.exp(-dt * chase[i]);
    let nx = px + (dx - px) * k + (Math.random() - 0.5) * FLUTTER * dt;
    let ny = py + (dy - py) * k + (Math.random() - 0.5) * FLUTTER * dt;
    let nz = pz + (dz - pz) * k + (Math.random() - 0.5) * FLUTTER * dt;
    let vx = nx - prevArr[ix];
    let vy = ny - prevArr[ix + 1];
    let vz = nz - prevArr[ix + 2];
    const vl = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (vl > 1e-5) {
      iDir[ix] = vx / vl;
      iDir[ix + 1] = vy / vl;
      iDir[ix + 2] = vz / vl;
    }
    prevArr[ix] = px;
    prevArr[ix + 1] = py;
    prevArr[ix + 2] = pz;
    posArr[ix] = nx;
    posArr[ix + 1] = ny;
    posArr[ix + 2] = nz;
    iPos[ix] = nx;
    iPos[ix + 1] = ny;
    iPos[ix + 2] = nz;
  }
  mothGeo.attributes.iPos.needsUpdate = true;
  mothGeo.attributes.iDir.needsUpdate = true;
  mothMat.uniforms.uTime.value = tNow;

  renderer.render(scene, camera);
});
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
