/**
 * Plug-and-feather granite split, fired by one click.
 *
 * A quarry face stands charged: nine drilled holes along a horizontal line, each set
 * with two steel feathers and a plug, a maul parked beside the line. Clicking the strike
 * plate swings the maul, a crack races hole to hole across the face trailing quarry
 * dust, and the bottom half of the block slides forward off the top half, parting it
 * clean. Every clock is in seconds; at rest the page is still, so the gate settles
 * before it presses.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLE_COUNT = 9;     // drilled holes along the split line
const CRACK_RUN = 0.85;   // seconds the crack takes to cross the face
const STRIKE_AT = 0.98;   // seconds from click to maul contact
const PART_AT = 1.45;     // seconds from click when the far half tips open
const PART_TIP = 0.16;    // radians the far half tips back from the near half
const PART_SLIDE = 0.14;  // how far the near half slides forward
const DUST_LIFE_MAX = 0.95;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xedcfa3, 12, 34);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const CAM = new THREE.Vector3(-0.9, 3.3, 8.8);
const LOOK = new THREE.Vector3(2.4, 1.4, 0);
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 160);
camera.position.copy(CAM);
camera.lookAt(LOOK);

// --- Sky --------------------------------------------------------------------------------------
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
    uZenith: { value: new THREE.Color('#9db8c9') },
    uHorizon: { value: new THREE.Color('#edcfa3') },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.16, 0.5).normalize() },
  },
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform vec3 uSunDir;
    varying vec3 vDir;
    void main() {
      float h = clamp(vDir.y, 0.0, 1.0);
      vec3 col = mix(uHorizon, uZenith, smoothstep(0.02, 0.5, h));
      float s = max(dot(normalize(vDir), uSunDir), 0.0);
      col += vec3(1.0, 0.85, 0.62) * (pow(s, 22.0) * 0.8 + pow(s, 5.0) * 0.2);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 12), skyMat);
sky.renderOrder = -1;
scene.add(sky);

// --- Ground and contact shadow ------------------------------------------------------------------
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(60, 40),
  new THREE.MeshStandardMaterial({ color: 0xcabb9f, roughness: 1, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(30, 24, 16, 0.42)');
  grad.addColorStop(1, 'rgba(30, 24, 16, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const blockShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(9, 4.2),
  new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false })
);
blockShadow.rotation.x = -Math.PI / 2;
blockShadow.position.set(3.2, 0.01, 0.5);
scene.add(blockShadow);

// --- Textures -----------------------------------------------------------------------------------
function graniteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#8f8c85';
  g.fillRect(0, 0, 512, 512);
  let seed = 21;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(60, 58, 54, 0.5)' : 'rgba(225, 222, 214, 0.55)';
    g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.06 + rnd() * 0.08;
    g.fillStyle = '#4a463f';
    g.beginPath();
    g.ellipse(rnd() * 512, rnd() * 512, 20 + rnd() * 60, 12 + rnd() * 40, rnd() * 3.14, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 90; i++) {
    g.fillStyle = 'rgba(240, 238, 230, 0.8)';
    g.fillRect(rnd() * 512, rnd() * 512, 2, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- The block: two halves stacked with a hairline joint at y = 1.6 ------------------------------
const stoneMat = new THREE.MeshStandardMaterial({
  map: graniteTexture(),
  roughness: 0.92,
  metalness: 0,
  envMapIntensity: 0.35,
});
const bottomHalf = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 2.4), stoneMat);
bottomHalf.position.set(3.2, 0.8, 0);
scene.add(bottomHalf);
// the far half hangs on a hinge at its back-bottom edge so it can tip back open
const topPivot = new THREE.Group();
topPivot.position.set(3.2, 1.6, -1.2);
const topHalf = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 2.4), stoneMat);
topHalf.position.set(0, 0.804, 1.2);
topPivot.add(topHalf);
scene.add(topPivot);
// dark crushed edge tucked inside the hairline joint so the seam reads as the drilled kerf
const joint = new THREE.Mesh(
  new THREE.BoxGeometry(5.18, 0.05, 2.36),
  new THREE.MeshBasicMaterial({ color: 0x1a1713 })
);
joint.position.set(0, 0.8, 0);
bottomHalf.add(joint);

// rubble at the base
[[0.7, 0.26, 2.3, 0.5], [1.9, 0.2, 2.6, 0.36], [6.4, 0.3, 2.2, 0.55]].forEach(([x, y, z, s], i) => {
  const rock = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), stoneMat);
  rock.position.set(x, y, z);
  rock.rotation.set(0.2 * i, 0.5 + i, 0.1);
  scene.add(rock);
});

// --- Drilled line: holes, feathers and plugs live on the bottom half -----------------------------
const JOINT_Y = 1.604;
const holeXs = [];
const boreGeo = new THREE.CircleGeometry(0.075, 24);
const rimGeo = new THREE.RingGeometry(0.072, 0.104, 24);
const boreMat = new THREE.MeshBasicMaterial({ color: 0x12100c });
const rimMat = new THREE.MeshBasicMaterial({ color: 0xded6c4 });
for (let i = 0; i < HOLE_COUNT; i++) {
  const hx = 0.9 + i * 0.45;
  holeXs.push(hx);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(hx - 2.7, JOINT_Y - 0.8, 1.202);
  bottomHalf.add(rim);
  const bore = new THREE.Mesh(boreGeo, boreMat);
  bore.position.set(hx - 2.7, JOINT_Y - 0.8, 1.204);
  bottomHalf.add(bore);
}

const steelMat = new THREE.MeshStandardMaterial({
  color: 0x8f979e,
  metalness: 0.85,
  roughness: 0.3,
  envMapIntensity: 1.2,
});
const featherGeo = new THREE.BoxGeometry(0.042, 0.21, 0.1);
const feathers = new THREE.InstancedMesh(featherGeo, steelMat, HOLE_COUNT * 2);
const dummy = new THREE.Object3D();
let fi = 0;
for (let i = 0; i < HOLE_COUNT; i++) {
  for (const side of [-1, 1]) {
    dummy.position.set(holeXs[i] - 2.7, JOINT_Y - 0.8 + side * 0.062, 1.27);
    dummy.rotation.set(0, 0, side * 0.16);
    dummy.updateMatrix();
    feathers.setMatrixAt(fi++, dummy.matrix);
  }
}
bottomHalf.add(feathers);

const plugGeo = new THREE.BoxGeometry(0.075, 0.145, 0.14);
const plugs = new THREE.InstancedMesh(plugGeo, steelMat, HOLE_COUNT);
for (let i = 0; i < HOLE_COUNT; i++) {
  dummy.position.set(holeXs[i] - 2.7, JOINT_Y - 0.8, 1.315);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  plugs.setMatrixAt(i, dummy.matrix);
}
bottomHalf.add(plugs);

// --- The crack: a decal plane that races right to left -------------------------------------------
const crackUniforms = { uR: { value: 0 }, uFade: { value: 1 } };
const crackMat = new THREE.ShaderMaterial({
  uniforms: crackUniforms,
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
    uniform float uR;
    uniform float uFade;
    varying vec2 vUv;
    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    float vnoise(float x) {
      float i = floor(x);
      float f = fract(x);
      float u = f * f * (3.0 - 2.0 * f);
      return mix(hash1(i), hash1(i + 1.0), u);
    }
    void main() {
      float x = vUv.x;
      float wob = (vnoise(x * 24.0) - 0.5) * 0.2 + (vnoise(x * 57.0 + 4.0) - 0.5) * 0.1;
      float yc = 0.5 + wob;
      float halfW = 0.05 + vnoise(x * 41.0 + 7.0) * 0.05;
      float d = abs(vUv.y - yc);
      float crevice = 1.0 - smoothstep(0.0, halfW, d);
      float rPos = 1.0 - uR;
      float reveal = smoothstep(rPos - 0.012, rPos + 0.012, x);
      float tip = smoothstep(0.11, 0.0, abs(x - rPos)) * step(0.015, uR) * (1.0 - smoothstep(0.9, 0.995, uR));
      vec3 col = vec3(0.07, 0.06, 0.05);
      col += vec3(1.0, 0.72, 0.38) * tip * 2.2;
      float a = max(crevice * reveal, tip * (1.0 - smoothstep(0.0, 0.03, d)));
      gl_FragColor = vec4(col, min(1.0, a) * uFade);
    }
  `,
});
const crackPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.66), crackMat);
crackPlane.position.set(0, JOINT_Y - 0.8, 1.213);
bottomHalf.add(crackPlane);

const flashSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: shadowTexture(),
  color: 0xffd9a0,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  depthTest: false,
}));
flashSprite.position.set(4.5 - 2.7, JOINT_Y - 0.8, 1.42);
flashSprite.scale.set(1.0, 1.0, 1);
bottomHalf.add(flashSprite);

// --- The maul ------------------------------------------------------------------------------------
const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5a38, roughness: 0.7, metalness: 0, envMapIntensity: 0.4 });
const hammer = new THREE.Group();
const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.16, 10), woodMat);
handle.position.y = 1.08;
hammer.add(handle);
const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 12), steelMat);
head.rotation.z = Math.PI / 2;
head.position.y = 2.16;
hammer.add(head);
hammer.position.set(6.45, 0, 1.52);
hammer.rotation.z = 0.1;
scene.add(hammer);

// --- Quarry dust ----------------------------------------------------------------------------------
const DUST = 700;
const dustPos = new Float32Array(DUST * 3);
const dustVel = new Float32Array(DUST * 3);
const dustSpawn = new Float32Array(DUST);
const dustSeed = new Float32Array(DUST);
for (let i = 0; i < DUST; i++) dustSeed[i] = Math.random();
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeo.setAttribute('aVel', new THREE.BufferAttribute(dustVel, 3));
dustGeo.setAttribute('aSpawn', new THREE.BufferAttribute(dustSpawn, 1));
dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
const dustUniforms = { uNow: { value: 0 } };
const dustMat = new THREE.ShaderMaterial({
  uniforms: dustUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: `
    attribute vec3 aVel;
    attribute float aSpawn;
    attribute float aSeed;
    uniform float uNow;
    varying float vA;
    void main() {
      float age = uNow - aSpawn;
      float life = 0.5 + 0.45 * aSeed;
      float k = clamp(age / life, 0.0, 1.0);
      vA = (1.0 - k) * step(0.0001, aSpawn);
      vec3 p = position + aVel * age;
      p.y += -0.5 * age * age * 0.55;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = (0.055 + 0.06 * aSeed) * (1.0 + k * 1.6) * (1104.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vA;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      float a = smoothstep(0.5, 0.12, d) * vA;
      gl_FragColor = vec4(vec3(0.81, 0.75, 0.62), a * 0.68);
    }
  `,
});
const dust = new THREE.Points(dustGeo, dustMat);
dust.frustumCulled = false;
scene.add(dust);

let dustCursor = 0;
let now = 0;
function spawnDust(x, y, z, count, spread, up) {
  for (let i = 0; i < count; i++) {
    const idx = dustCursor++ % DUST;
    dustPos[idx * 3] = x + (Math.random() - 0.5) * spread;
    dustPos[idx * 3 + 1] = y + (Math.random() - 0.5) * spread * 0.7;
    dustPos[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.15;
    dustVel[idx * 3] = (Math.random() - 0.5) * 0.9;
    dustVel[idx * 3 + 1] = up * (0.35 + Math.random() * 0.85);
    dustVel[idx * 3 + 2] = 0.5 + Math.random() * 0.9;
    dustSpawn[idx] = now + Math.random() * 0.05;
  }
  dustGeo.attributes.position.needsUpdate = true;
  dustGeo.attributes.aVel.needsUpdate = true;
  dustGeo.attributes.aSpawn.needsUpdate = true;
}

// --- Lights ---------------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight(0xcfe0ea, 0x9a8a72, 0.85));
const sunL = new THREE.DirectionalLight(0xffdcb0, 2.4);
sunL.position.set(-5, 7, 7);
scene.add(sunL);

// --- Entrance and the strike -----------------------------------------------------------------------
gsap.set([feathers.scale, plugs.scale], { x: 0, y: 0, z: 0 });
gsap.to(feathers.scale, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'back.out(1.7)', delay: 0.25 });
gsap.to(plugs.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(1.7)', delay: 0.45 });
gsap.from('[data-rise]', { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.09, ease: 'power2.out', delay: 0.1 });

const crack = { r: 0 };
const shake = { x: 0, y: 0 };
let running = false;
let struck = false;
let lastR = 0;
let activeTl = null;

function strike() {
  if (running) return;
  running = true;
  struck = true;
  const tl = gsap.timeline();
  activeTl = tl;
  // wind the maul back over its shoulder, then drive it down onto the rightmost set
  tl.to(hammer.rotation, { z: -0.55, duration: 0.42, ease: 'power1.inOut' }, 0)
    .to(hammer.rotation, { z: 0.735, duration: 0.56, ease: 'power2.in' }, 0.42)
    .to(shake, { x: 0.05, y: 0.04, duration: 0.05, yoyo: true, repeat: 5, ease: 'none' }, STRIKE_AT)
    .to(flashSprite.material, { opacity: 1, duration: 0.04 }, STRIKE_AT)
    .to(flashSprite.material, { opacity: 0, duration: 0.4 }, STRIKE_AT + 0.08)
    .to(hammer.rotation, { z: 0.45, duration: 0.5, ease: 'power2.inOut' }, STRIKE_AT + 0.42)
    .to(crack, { r: 1, duration: CRACK_RUN, ease: 'power1.out' }, STRIKE_AT)
    .call(() => {
      readout.textContent = 'STRUCK · CRACK RUNNING';
      const p = new THREE.Vector3(1.8, JOINT_Y - 0.8, 1.32);
      bottomHalf.localToWorld(p);
      spawnDust(p.x, p.y, p.z, 34, 1.3, 0.6);
    }, null, STRIKE_AT)
    .call(() => {
      // part: the far half tips back open while the near half slides forward
      gsap.to(bottomHalf.position, { z: PART_SLIDE, duration: 0.5, ease: 'power2.in' });
      gsap.to(topPivot.rotation, { x: -PART_TIP, duration: 0.5, ease: 'power2.inOut' });
      gsap.to(crackUniforms.uFade, { value: 0.35, duration: 0.4, delay: 0.25 });
    }, null, PART_AT)
    .call(() => {
      shake.x = 0.03;
      shake.y = 0.03;
      gsap.to(shake, { x: 0, y: 0, duration: 0.3, ease: 'power2.out' });
      const p = new THREE.Vector3();
      for (let i = 0; i < 5; i++) {
        p.set((holeXs[2 + i * 2] - 2.7), JOINT_Y - 0.8, 1.3);
        bottomHalf.localToWorld(p);
        spawnDust(p.x, p.y, p.z, 22, 1.4, 0.5);
      }
    }, null, PART_AT + 0.15)
    .call(() => { readout.textContent = 'PARTING'; }, null, PART_AT)
    .call(() => { readout.textContent = 'PARTED · TWO CLEAN BLOCKS'; }, null, PART_AT + 0.5)
    .call(() => { running = false; }, null, PART_AT + 0.65);
}

document.querySelector('.strike').addEventListener('click', () => {
  if (running) return;
  if (struck) {
    // reset the face, then run it again
    if (activeTl) activeTl.kill();
    running = true;
    readout.textContent = 'RE-CHARGED · STRIKING';
    shake.x = 0;
    shake.y = 0;
    gsap.to(bottomHalf.position, { z: 0, duration: 0.5, ease: 'power2.inOut' });
    gsap.to(topPivot.rotation, { x: 0, duration: 0.5, ease: 'power2.inOut' });
    gsap.to(crackUniforms.uFade, { value: 1, duration: 0.3 });
    gsap.to(crack, { r: 0, duration: 0.4, ease: 'none', onComplete: () => {
      crack.r = 0;
      running = false;
      strike();
    } });
    return;
  }
  strike();
});

// --- Frame loop ------------------------------------------------------------------------------------
const clock = new THREE.Clock();
const tipWorld = new THREE.Vector3();

function update() {
  const dt = Math.min(0.05, clock.getDelta());
  now += dt;
  dustUniforms.uNow.value = now;
  crackUniforms.uR.value = crack.r;

  // dust trails the racing tip
  if (running && crack.r > 0.01 && crack.r < 0.995 && now - lastR > 0.02) {
    lastR = now;
    const tipX = 2.6 - crack.r * 5.2;
    tipWorld.set(tipX, JOINT_Y - 0.8, 1.24);
    bottomHalf.localToWorld(tipWorld);
    spawnDust(tipWorld.x, tipWorld.y, tipWorld.z, 5, 0.4, 0.5);
  }

  // plugs jump out as the crack passes each hole
  let dirty = false;
  for (let i = 0; i < HOLE_COUNT; i++) {
    const rc = (holeXs[i] - 0.1) / 5.2;
    const passed = Math.min(1, Math.max(0, (crack.r - (1 - rc)) / 0.06));
    dummy.position.set(holeXs[i] - 2.7, JOINT_Y - 0.8, 1.315 + 0.14 * passed);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    plugs.setMatrixAt(i, dummy.matrix);
    dirty = true;
  }
  if (dirty) plugs.instanceMatrix.needsUpdate = true;

  camera.position.set(CAM.x + shake.x, CAM.y + shake.y, CAM.z);
  camera.lookAt(LOOK);
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(update);
update();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
