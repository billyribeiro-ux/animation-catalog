/**
 * Click-driven hovercraft launch.
 *
 * A press on the inflate control starts a wall-clock timeline: the curtain skirt's bags
 * fill with a travelling ripple, the hull rises off the shingle on its cushion of air,
 * then the craft slides down the slip toward the grey sea while the bow seal fans spray.
 * Every stage is a pure function of seconds since the click, so slow frames never
 * distort the choreography. Clicking again replays the launch.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const SKIRT_BAGS = 30; // lobes in the curtain skirt
const INFLATE_TIME = 0.9; // seconds for the skirt to fill
const LIFT_START = 0.35; // seconds after the click when the hull starts to rise
const LIFT_TIME = 0.85; // seconds of hull lift
const LIFT_HEIGHT = 0.52; // extra world height the hull gains on the cushion
const SLIDE_START = 0.7; // seconds after the click when the craft slides seaward
const SLIDE_TIME = 6.5; // seconds down the slip
const SLIDE_DIST = 3.6; // world units of travel down the slip
const SPRAY_START = 1.2; // seconds after the click when the bow seal opens its fan
const SPRAY_COUNT = 2400; // spray particles
const WATERLINE_X = 10.0; // where the shingle meets the sea
const CRAFT_X0 = 1.05; // parked position on the slip
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};
const outCubic = (v) => {
  const c = clamp01(v);
  return 1 - (1 - c) ** 3;
};
const beachY = (x) => Math.min(3.0, Math.max(-0.7, (WATERLINE_X - x) * 0.09));

const stageEl = document.querySelector('[data-stage-label]');
const pressureEl = document.querySelector('[data-pressure]');
const button = document.querySelector('[data-inflate]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
document.querySelector('.stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ccd2d6');
scene.fog = new THREE.Fog('#ccd2d6', 30, 95);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(-5.48, 2.87, 8.04);
camera.lookAt(-0.3, 3.5, 0);

scene.add(new THREE.HemisphereLight(0xdfe7ec, 0x6d6a62, 0.7));
const sun = new THREE.DirectionalLight(0xfff2e0, 1.45);
sun.position.set(14, 20, 8);
scene.add(sun);

// Shingle bank: a plane sculpted to slope down to the waterline, with a pebble texture.
function shingleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8b8880';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 2.4;
    const tone = 95 + Math.floor(Math.random() * 70);
    g.fillStyle = `rgb(${tone + 14},${tone + 6},${tone - 10})`;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.6 + Math.random() * 0.5), Math.random() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 6);
  return tex;
}
const beachGeo = new THREE.PlaneGeometry(130, 80, 110, 36);
beachGeo.rotateX(-Math.PI / 2);
{
  const p = beachGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    p.setY(i, beachY(x) + 0.05 * Math.sin(x * 1.7) * Math.cos(z * 1.3) + 0.02 * Math.sin(x * 5.1 + z * 3.7));
  }
  beachGeo.computeVertexNormals();
}
scene.add(new THREE.Mesh(beachGeo, new THREE.MeshStandardMaterial({ map: shingleTexture(), roughness: 1, metalness: 0 })));

// Grey sea: vertex waves plus a foam band where it meets the shingle, manual fog to the sky.
const seaUniforms = { uTime: { value: 0 }, uFog: { value: new THREE.Color('#ccd2d6') } };
const sea = new THREE.Mesh(
  new THREE.PlaneGeometry(170, 240, 96, 48).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: seaUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying float vDist;
      void main() {
        vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
        wp.y += 0.06 * sin(wp.x * 0.5 + uTime * 1.15) + 0.045 * sin(wp.x * 0.23 + wp.z * 0.31 + uTime * 0.8);
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        vDist = -mv.z;
        vWorld = wp;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uFog;
      varying vec3 vWorld;
      varying float vDist;
      void main() {
        float streak = sin(vWorld.x * 1.3 + uTime * 0.9) * sin(vWorld.z * 1.7 - uTime * 0.6);
        vec3 col = mix(vec3(0.37, 0.43, 0.46), vec3(0.56, 0.62, 0.65), 0.5 + 0.5 * streak);
        float edge = smoothstep(8.4, 9.6, vWorld.x);
        float shore = 1.0 - smoothstep(9.0, 10.8, vWorld.x);
        float foam = edge * shore * (0.55 + 0.45 * sin(vWorld.x * 4.0 - uTime * 2.2 + sin(vWorld.z * 2.3) * 1.5));
        col = mix(col, vec3(0.93, 0.95, 0.95), clamp(foam, 0.0, 1.0) * 0.85);
        col = mix(col, uFog, smoothstep(30.0, 95.0, vDist));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
sea.position.set(30, 0, 60);
scene.add(sea);

// The craft: a curtain skirt of bags under a boxy rescue hull.
const craft = new THREE.Group();
craft.scale.setScalar(0.88);
scene.add(craft);
const hull = new THREE.Group();
craft.add(hull);

const bagGeo = new THREE.CapsuleGeometry(0.28, 0.85, 4, 10);
bagGeo.translate(0, 0.705, 0); // pivot at the base so scale keeps it grounded
const bagMat = new THREE.MeshStandardMaterial({ color: 0x20262b, roughness: 0.92, metalness: 0.05 });
const bags = [];
const bagAngle = [];
for (let i = 0; i < SKIRT_BAGS; i++) {
  const a = (i / SKIRT_BAGS) * Math.PI * 2;
  const bag = new THREE.Mesh(bagGeo, bagMat);
  bag.position.set(Math.cos(a) * 3.7, 0.02, Math.sin(a) * 1.8);
  bag.scale.y = 0.16;
  craft.add(bag);
  bags.push(bag);
  bagAngle.push(a);
}

const hullMat = new THREE.MeshStandardMaterial({ color: 0xe8501e, roughness: 0.42, metalness: 0.15 });
const deckMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ab, roughness: 0.5, metalness: 0.3 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x171d22, roughness: 0.7, metalness: 0.2 });
const addBox = (w, h, d, mat, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  hull.add(m);
  return m;
};
addBox(7.0, 1.1, 3.4, hullMat, 0, 0.55, 0); // hull body
addBox(6.6, 0.12, 3.0, deckMat, 0, 1.16, 0); // deck plate
addBox(6.2, 0.55, 0.55, darkMat, 0, 0.28, 1.45); // sponsons
addBox(6.2, 0.55, 0.55, darkMat, 0, 0.28, -1.45);
addBox(1.6, 0.5, 2.2, hullMat, -2.6, 1.35, 0); // rear deck
addBox(2.8, 0.9, 2.8, deckMat, 0.2, 1.65, 0); // cabin
addBox(2.86, 0.34, 2.86, darkMat, 0.2, 1.7, 0); // window band
const bumper = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 2.4, 4, 14).rotateX(Math.PI / 2), hullMat);
bumper.position.set(3.5, 0.55, 0);
hull.add(bumper);
const beaconMat = new THREE.MeshStandardMaterial({ color: 0xffd23c, emissive: 0xffa51e, emissiveIntensity: 1.4, roughness: 0.4 });
const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), beaconMat);
beacon.position.set(1.5, 2.24, 0);
hull.add(beacon);
const duct = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.12, 12, 28).rotateY(Math.PI / 2), darkMat);
duct.position.set(-3.55, 1.35, 0);
hull.add(duct);
const fan = new THREE.Group();
fan.position.set(-3.55, 1.35, 0);
const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.05, 24).rotateZ(Math.PI / 2), deckMat);
fan.add(disc);
for (let b = 0; b < 3; b++) {
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.28, 0.18), darkMat);
  blade.rotation.x = (b / 3) * Math.PI * 2;
  fan.add(blade);
}
hull.add(fan);

// Soft contact shadow that follows the craft and lightens as the cushion lifts.
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x1c2226, transparent: true, opacity: 0.3, depthWrite: false })
);
shadow.scale.set(4.0, 1, 2.1);
scene.add(shadow);

// Bow spray: a fan of droplets whose position is a pure function of the spray clock.
const sprayGeo = new THREE.BufferGeometry();
const sPos = new Float32Array(SPRAY_COUNT * 3);
const sAlpha = new Float32Array(SPRAY_COUNT);
const sSize = new Float32Array(SPRAY_COUNT);
const spray = [];
for (let i = 0; i < SPRAY_COUNT; i++) {
  spray.push({
    side: Math.random() * 2 - 1,
    speed: 2.4 + Math.random() * 2.4,
    up: 1.1 + Math.random() * 1.5,
    life: 0.6 + Math.random() * 0.5,
    phase: Math.random(),
  });
  sSize[i] = 0.09 + Math.random() * 0.08;
}
sprayGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
sprayGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sAlpha, 1));
sprayGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
const sprayMat = new THREE.ShaderMaterial({
  uniforms: { uPx: { value: 600 }, uColor: { value: new THREE.Color('#f2f7f8') } },
  vertexShader: `
    attribute float aAlpha;
    attribute float aSize;
    uniform float uPx;
    varying float vA;
    void main() {
      vA = aAlpha;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * (uPx / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float a = smoothstep(0.5, 0.16, d) * vA;
      if (a < 0.004) discard;
      gl_FragColor = vec4(uColor, a);
    }
  `,
  transparent: true,
  depthWrite: false,
});
const sprayPts = new THREE.Points(sprayGeo, sprayMat);
sprayPts.frustumCulled = false; // bounding sphere is computed from the hidden start positions
scene.add(sprayPts);

let clickAt = null;
button.addEventListener('click', () => {
  clickAt = performance.now() / 1000;
});

function updateSpray(t) {
  const gate = t >= SPRAY_START ? 1 : 0;
  const clock = Math.max(0, t - SPRAY_START);
  const originY = craft.position.y + 1.5;
  for (let i = 0; i < SPRAY_COUNT; i++) {
    const p = spray[i];
    let alpha = 0;
    let x = 0;
    let y = -60;
    let z = 0;
    if (gate) {
      const age = (((clock - p.phase * p.life) % p.life) + p.life) % p.life;
      const fade = Math.min(1, age / 0.07) * (1 - smooth((age - p.life * 0.55) / (p.life * 0.45)));
      if (fade > 0.01) {
        const u = p.side;
        x = craft.position.x + 3.55 + p.speed * age;
        z = u * (0.7 + p.speed * 0.3 * age);
        y = originY + p.up * age - 4.2 * age * age;
        alpha = fade * 0.95;
      }
    }
    sPos[i * 3] = x;
    sPos[i * 3 + 1] = y;
    sPos[i * 3 + 2] = z;
    sAlpha[i] = alpha;
  }
  sprayGeo.attributes.position.needsUpdate = true;
  sprayGeo.attributes.aAlpha.needsUpdate = true;
}

let lastStage = '';
let lastPressure = '';
function updateChip(t) {
  let stageName;
  let pressure;
  if (t < 0) {
    stageName = 'Parked';
    pressure = '0.0 kPa';
  } else if (t < SPRAY_START) {
    stageName = 'Cushion lift';
    pressure = `${(2.8 * clamp01(t / (INFLATE_TIME + 0.3))).toFixed(1)} kPa`;
  } else {
    stageName = 'Spray fan';
    pressure = '2.8 kPa';
  }
  if (stageName !== lastStage) {
    stageEl.textContent = stageName;
    lastStage = stageName;
  }
  if (pressure !== lastPressure) {
    pressureEl.textContent = pressure;
    lastPressure = pressure;
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const t = clickAt === null ? -1 : now - clickAt;
  const fill = t < 0 ? 0 : outCubic(t / INFLATE_TIME);
  const lift = t < LIFT_START ? 0 : smooth((t - LIFT_START) / LIFT_TIME);
  const slideT = t < SLIDE_START ? 0 : clamp01((t - SLIDE_START) / SLIDE_TIME);
  const slideP = slideT === 0 ? 0 : 1 - (1 - slideT) ** 2;
  const craftX = CRAFT_X0 + slideP * SLIDE_DIST;
  const beachRaw = beachY(craftX);
  const ground = Math.max(beachRaw, -0.3);
  const floatF = beachRaw < 0.05 ? smooth((0.05 - beachRaw) / 0.35) : 0;
  const bob = Math.sin(now * 2.3) * 0.05 * floatF;

  craft.position.set(craftX, ground + bob, 0);
  craft.rotation.z =
    (t < SLIDE_START ? 0 : Math.sin(clamp01((t - SLIDE_START) / 1.1) * Math.PI) * 0.05) +
    Math.sin(now * 1.7) * 0.015 * floatF;

  for (let i = 0; i < bags.length; i++) {
    bags[i].scale.y = 0.16 + fill * 0.84 + fill * 0.09 * Math.sin(bagAngle[i] * 5.0 + t * 9.0);
  }
  hull.position.y = 0.22 + fill * 1.0 + lift * LIFT_HEIGHT;
  fan.rotation.x = now * (2 + 18 * fill);
  beaconMat.emissiveIntensity = 1.2 + 0.8 * Math.sin(now * 5);

  shadow.position.set(craftX, Math.max(beachRaw, 0) + 0.05, 0);
  shadow.material.opacity = 0.3 - lift * 0.12 - floatF * 0.08;

  updateSpray(t);
  updateChip(t);
  seaUniforms.uTime.value = now;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  sprayMat.uniforms.uPx.value =
    renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
});
sprayMat.uniforms.uPx.value =
  renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);
