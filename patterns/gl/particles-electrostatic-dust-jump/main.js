/**
 * Electrostatic dust jump.
 *
 * Eleven thousand dust motes rest on a dark lab plate. A brass rod (rubbed, so charged)
 * hovers above the plate and follows the pointer; motes under it take the charge, leap into
 * a glowing plume, spiral at the contact point and, once discharged, fall back and settle.
 * Pure CPU physics on typed arrays, rendered as one additive Points cloud.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables --------------------------------------------------------------------------------
const MOTES = 11000; // dust motes
const LIFT_RADIUS = 4.6; // how far from the rod tip the charge reaches
const JUMP_RATE = 5.0; // mean jumps per second for a charged mote on the plate
const ATTRACT = 9.0; // spring pull of the rod on an airborne mote
const GRAVITY = -7.5; // downward pull on an airborne mote
const DISCHARGE_AFTER = 1.6; // seconds an mote can cling before it drops
const ROD_LEN = 5.4; // world length of the rod below its tip
const FOLLOW_RATE = 5.0; // how fast the rod tip chases the pointer
const IDLE_AFTER = 2.6; // seconds without pointer movement before the rod wanders alone
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const airOut = document.querySelector('[data-air]');
const chargeOut = document.querySelector('[data-charge]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#15100b');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 150);
camera.position.set(0, 8.5, 25);
camera.lookAt(0, 3.2, 0);

// The plate: a dark, faintly brushed bench mat with a soft pool of light under the rod.
const plate = new THREE.Mesh(
  new THREE.PlaneGeometry(96, 56),
  new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color('#1a1410') },
      uEdge: { value: new THREE.Color('#0b0806') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vXZ;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vXZ = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uEdge;
      varying vec2 vXZ;
      void main() {
        float rings = sin(length(vXZ) * 7.0) * 0.5 + 0.5;
        vec2 gp = abs(fract(vXZ / 3.4) - 0.5);
        float line = 1.0 - smoothstep(0.465, 0.5, max(gp.x, gp.y));
        float vig = smoothstep(30.0, 7.0, length(vXZ));
        vec3 col = uBase * (0.72 + 0.28 * rings) + line * 0.018;
        col = mix(uEdge, col, clamp(vig, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
plate.rotation.x = -Math.PI / 2;
scene.add(plate);

// The rod: brass shaft, glowing tip, one warm point light and a light pool on the plate.
const rod = new THREE.Group();
const shaft = new THREE.Mesh(
  new THREE.CylinderGeometry(0.09, 0.12, ROD_LEN, 12),
  new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.85, roughness: 0.35 })
);
shaft.position.y = -ROD_LEN / 2;
const tipMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.17, 14, 12),
  new THREE.MeshStandardMaterial({ color: 0x3a2d20, emissive: 0xff9d3d, emissiveIntensity: 2.0 })
);
const rodLight = new THREE.PointLight(0xffb45e, 26, 14, 2);
rod.add(shaft, tipMesh, rodLight);
scene.add(rod);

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
const glowMap = glowTexture();
const tipGlow = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: glowMap, color: 0xffa851, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
);
tipGlow.scale.setScalar(2.6);
rod.add(tipGlow);
const pool = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshBasicMaterial({
    map: glowMap,
    color: 0xff9d3d,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
pool.rotation.x = -Math.PI / 2;
pool.position.y = 0.02;
scene.add(pool);

// Dust: positions and velocities in typed arrays; one additive Points cloud.
const posX = new Float32Array(MOTES);
const posY = new Float32Array(MOTES);
const posZ = new Float32Array(MOTES);
const velX = new Float32Array(MOTES);
const velY = new Float32Array(MOTES);
const velZ = new Float32Array(MOTES);
const airTime = new Float32Array(MOTES);
const energy = new Float32Array(MOTES);
const airborne = new Uint8Array(MOTES);
const shade = new Float32Array(MOTES);
const sizeAttr = new Float32Array(MOTES);
const positions = new Float32Array(MOTES * 3);
for (let i = 0; i < MOTES; i++) {
  posX[i] = (Math.random() + Math.random() - 1) * 17;
  posZ[i] = (Math.random() + Math.random() - 1) * 8.5;
  posY[i] = 0.02 + Math.random() * 0.04;
  shade[i] = 0.55 + Math.random() * 0.45;
  sizeAttr[i] = 0.5 + Math.random() * 0.95;
  positions[i * 3] = posX[i];
  positions[i * 3 + 1] = posY[i];
  positions[i * 3 + 2] = posZ[i];
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
dustGeo.setAttribute('aEnergy', new THREE.BufferAttribute(energy, 1).setUsage(THREE.DynamicDrawUsage));
dustGeo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
dustGeo.setAttribute('aSize', new THREE.BufferAttribute(sizeAttr, 1));
const dustMat = new THREE.ShaderMaterial({
  uniforms: {
    uScale: { value: 1 },
    uCold: { value: new THREE.Color('#6b4a2e') },
    uHot: { value: new THREE.Color('#ffc06a') },
  },
  vertexShader: /* glsl */ `
    attribute float aEnergy;
    attribute float aShade;
    attribute float aSize;
    uniform float uScale;
    varying float vE;
    varying float vS;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * uScale * (1.0 + aEnergy * 0.9) / max(1.0, -mv.z);
      gl_Position = projectionMatrix * mv;
      vE = aEnergy;
      vS = aShade;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uCold;
    uniform vec3 uHot;
    varying float vE;
    varying float vS;
    void main() {
      vec2 q = gl_PointCoord - 0.5;
      float d = length(q) * 2.0;
      float a = smoothstep(1.0, 0.15, d);
      float core = smoothstep(0.5, 0.0, d);
      vec3 col = mix(uCold * vS, uHot, vE) + core * uHot * vE * 0.8;
      gl_FragColor = vec4(col, a * (0.4 + 0.6 * vE));
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const dust = new THREE.Points(dustGeo, dustMat);
dust.frustumCulled = false;
dust.renderOrder = 5;
scene.add(dust);

const setScale = () => {
  // gl_PointSize = worldSize * (bufferHeight/2) / tan(fov/2) / -z; aSize carries world*10.
  dustMat.uniforms.uScale.value = (renderer.domElement.height * 0.05) / Math.tan((camera.fov * Math.PI) / 360);
};
setScale();

// Pointer to the world: ray onto the z = 0 plane; height clamps keep the tip over the plate.
const tip = new THREE.Vector3(0, 4.6, 0);
const tipGoal = new THREE.Vector3(0, 4.6, 0);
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
    tipGoal.set(
      THREE.MathUtils.clamp(hit.x, -16, 16),
      THREE.MathUtils.clamp(hit.y, 2.2, 8.4),
      THREE.MathUtils.clamp(hit.z, -6, 6)
    );
    lastMove = tNow;
  }
});

let tPrev = 0;
let charge = 0;
let airCount = 0;
renderer.setAnimationLoop((ms) => {
  tNow = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, tNow - tPrev));
  tPrev = tNow;

  // Rod tip: pointer, or a slow wander above the plate.
  if (tNow - lastMove > IDLE_AFTER) {
    tipGoal.set(Math.sin(tNow * 0.5) * 5.5, 4.6 + Math.sin(tNow * 0.9) * 1.1, Math.cos(tNow * 0.37) * 2.5);
  }
  tip.lerp(tipGoal, 1 - Math.exp(-dt * FOLLOW_RATE));
  rod.position.copy(tip);
  rod.rotation.z = Math.sin(tNow * 2.0) * 0.06;
  pool.position.x = tip.x;
  pool.position.z = tip.z;
  charge = Math.min(1, charge + (charge < 1 ? dt * 0.55 : 0));
  chargeOut.textContent = charge.toFixed(2);

  // Dust simulation.
  airCount = 0;
  const tipX = tip.x;
  const tipY = tip.y;
  const tipZ = tip.z;
  for (let i = 0; i < MOTES; i++) {
    if (airborne[i] === 1) {
      airCount++;
      airTime[i] += dt;
      let ax = (tipX - posX[i]) * ATTRACT;
      let ay = (tipY - posY[i]) * ATTRACT + GRAVITY;
      let az = (tipZ - posZ[i]) * ATTRACT;
      const dx = posX[i] - tipX;
      const dy = posY[i] - tipY;
      const dz = posZ[i] - tipZ;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 0.36) {
        // Cling: swirl around the tip while charged, then let go.
        ax += -dz * 9 + Math.sin(tNow * 9 + i) * 1.5;
        ay += dx * 9;
        az += dx * 9 + Math.cos(tNow * 8 + i * 1.3) * 1.5;
      }
      if (airTime[i] > DISCHARGE_AFTER) {
        ax *= 0.12;
        ay *= 0.12;
        az *= 0.12;
        ay += GRAVITY;
      }
      ax += Math.sin(tNow * 2.1 + posY[i] * 1.7 + i) * 0.8;
      ay += Math.sin(tNow * 1.7 + posZ[i]) * 0.5;
      velX[i] = (velX[i] + ax * dt) * Math.exp(-dt * 1.4);
      velY[i] = (velY[i] + ay * dt) * Math.exp(-dt * 1.4);
      velZ[i] = (velZ[i] + az * dt) * Math.exp(-dt * 1.4);
      posX[i] += velX[i] * dt;
      posY[i] += velY[i] * dt;
      posZ[i] += velZ[i] * dt;
      energy[i] = Math.min(1, energy[i] + dt * 4);
      if (posY[i] <= 0.03 && velY[i] < 0) {
        airborne[i] = 0;
        airTime[i] = 0;
        velX[i] = 0;
        velY[i] = 0;
        velZ[i] = 0;
        posY[i] = 0.02;
        energy[i] = 0.55;
      }
    } else {
      energy[i] *= Math.exp(-dt * 1.6);
      const dx = posX[i] - tipX;
      const dz = posZ[i] - tipZ;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < LIFT_RADIUS) {
        const falloff = 1 - d / LIFT_RADIUS;
        if (Math.random() < dt * JUMP_RATE * falloff * falloff * charge) {
          airborne[i] = 1;
          airTime[i] = 0;
          const inv = 1 / (d + 0.001);
          velX[i] = -dx * inv * 1.6 + (Math.random() - 0.5);
          velY[i] = 3.4 + Math.random() * 3.2;
          velZ[i] = -dz * inv * 1.6 + (Math.random() - 0.5);
          energy[i] = 0.6;
        }
      }
    }
    positions[i * 3] = posX[i];
    positions[i * 3 + 1] = posY[i];
    positions[i * 3 + 2] = posZ[i];
  }
  dustGeo.attributes.position.needsUpdate = true;
  dustGeo.attributes.aEnergy.needsUpdate = true;

  airOut.textContent = String(airCount).padStart(5, ' ');
  tipMesh.material.emissiveIntensity = 1.6 + Math.sin(tNow * 7) * 0.35;
  renderer.render(scene, camera);
});
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setScale();
});
