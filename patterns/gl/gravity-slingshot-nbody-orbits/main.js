/**
 * Gravity slingshot, integrated live. Two moons orbit a fixed gas giant; the probe is a test
 * particle pulled by giant and moons alike, stepped with semi-implicit Euler at fixed dt in
 * sub-steps (a fixed amount of simulated time per rendered frame, so motion stays even no
 * matter how slow the renderer is). Its launch state is found at load by integrating a
 * periapsis state backwards through the same force law, so every pass is a true hyperbolic
 * flyby with a real close approach. A ring-buffer trail fades from old to new; escaping or
 * timing out resets the probe and the pass counter.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GM = 1000; // gravitational parameter of the giant
const SOFTEN2 = 1.2; // force softening squared, keeps close passes finite
const SIM_DT = 1 / 90; // integration step
const STEPS_PER_FRAME = 4; // simulated seconds per frame = SIM_DT * STEPS_PER_FRAME
const PERIAPSIS = 6.5; // closest approach distance
const PERIAPSIS_SPEED = 19.7;
const RESET_RANGE = 48; // beyond this the probe has escaped: reset
const MAX_PASS_TIME = 46; // seconds of simulated time before a reset
const TRAIL_POINTS = 460;
const MOONS = [
  { radius: 0.55, orbit: 10, color: 0xcfd8de, phase: 0.4 },
  { radius: 0.36, orbit: 15, color: 0x9a8f80, phase: 2.4 },
];
const STAR_COUNT = 1400;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const velEl = document.querySelector('[data-vel]');
const distEl = document.querySelector('[data-dist]');
const passEl = document.querySelector('[data-pass]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#030608');

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 500);

const lightDir = new THREE.Vector3(30, 18, 22).normalize();
const keyLight = new THREE.DirectionalLight(0xffefd8, 1.5);
keyLight.position.copy(lightDir).multiplyScalar(50);
scene.add(keyLight);
scene.add(new THREE.HemisphereLight(0x24343c, 0x05080a, 0.4));

// Gas giant: banded shader with a great spot, lit by one key direction.
const GIANT_RADIUS = 4.5;
const giantMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uLightDir: { value: lightDir }, uRadius: { value: GIANT_RADIUS } },
  vertexShader: /* glsl */ `
    varying vec3 vNormalW;
    varying vec3 vPosO;
    varying vec3 vPosW;
    void main() {
      vPosO = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vPosW = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec3 uLightDir;
    uniform float uRadius;
    varying vec3 vNormalW;
    varying vec3 vPosO;
    varying vec3 vPosW;
    float hashf(vec3 p) {
      p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float vnoise(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hashf(i), hashf(i + vec3(1.0, 0.0, 0.0)), f.x),
            mix(hashf(i + vec3(0.0, 1.0, 0.0)), hashf(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
        mix(mix(hashf(i + vec3(0.0, 0.0, 1.0)), hashf(i + vec3(1.0, 0.0, 1.0)), f.x),
            mix(hashf(i + vec3(0.0, 1.0, 1.0)), hashf(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
        f.z);
    }
    float fbm3(vec3 p) {
      float s = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        s += a * vnoise(p);
        p = p * 2.03 + 17.3;
        a *= 0.5;
      }
      return s;
    }
    void main() {
      vec3 sp = vPosO / uRadius;
      float lat = asin(clamp(sp.y, -1.0, 1.0));
      float warp = fbm3(vec3(sp.x * 2.2, sp.y * 6.0, sp.z * 2.2) + vec3(0.0, uTime * 0.01, 0.0));
      float band = fbm3(vec3(lat * 7.0 + warp * 1.6, warp * 0.8, lat * 2.0));
      vec3 cream = vec3(0.85, 0.72, 0.55);
      vec3 rust = vec3(0.62, 0.36, 0.2);
      vec3 pale = vec3(0.92, 0.87, 0.76);
      vec3 col = mix(rust, cream, smoothstep(0.3, 0.62, band));
      col = mix(col, pale, smoothstep(0.66, 0.82, band));
      float lon = atan(sp.z, sp.x);
      float spotD = ((lon - 0.95) / 0.42) * ((lon - 0.95) / 0.42) + ((lat + 0.36) / 0.2) * ((lat + 0.36) / 0.2);
      col = mix(col, vec3(0.55, 0.26, 0.14), (1.0 - smoothstep(0.6, 1.3, spotD)) * 0.85);
      vec3 n = normalize(vNormalW);
      float l = clamp(dot(n, normalize(uLightDir)), 0.0, 1.0);
      vec3 view = normalize(cameraPosition - vPosW);
      float rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 2.6);
      col = col * (0.16 + 1.05 * l);
      col += vec3(0.95, 0.65, 0.35) * rim * 0.35;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const giant = new THREE.Mesh(new THREE.SphereGeometry(GIANT_RADIUS, 64, 44), giantMaterial);
scene.add(giant);

// Moons on near-circular orbits (integrated, not keyframed).
const moonList = MOONS.map((moon) => {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(moon.radius, 24, 16),
    new THREE.MeshStandardMaterial({ color: moon.color, roughness: 0.9 })
  );
  scene.add(mesh);
  return {
    mesh,
    pos: new THREE.Vector3(Math.cos(moon.phase) * moon.orbit, 0.8, Math.sin(moon.phase) * moon.orbit),
    vel: new THREE.Vector3(-Math.sin(moon.phase), 0, Math.cos(moon.phase)).multiplyScalar(Math.sqrt(GM / moon.orbit)),
    orbit: moon.orbit,
  };
});

// The probe: launch state found by integrating a periapsis state backwards through the
// giant-only force law, then tilted so the flyby sweeps through the frame in depth.
const probeAccelGiant = (pos, out) => {
  const r2 = pos.lengthSq() + SOFTEN2;
  const inv = GM / (r2 * Math.sqrt(r2));
  return out.copy(pos).multiplyScalar(-inv);
};
const probeStartPos = new THREE.Vector3(PERIAPSIS, 0, 0);
const probeStartVel = new THREE.Vector3(0, 0, PERIAPSIS_SPEED);
{
  const p = probeStartPos;
  const v = probeStartVel;
  const a = new THREE.Vector3();
  for (let i = 0; i < 1400; i++) {
    probeAccelGiant(p, a);
    v.addScaledVector(a, -SIM_DT);
    p.addScaledVector(v, -SIM_DT);
    if (p.length() > 38) break;
  }
  const tilt = new THREE.Euler(0.22, -0.35, 0.1);
  p.applyEuler(tilt);
  v.applyEuler(tilt);
  // Rotate the whole trajectory so the periapsis lands on the camera side of the giant:
  // inbound sweeps in from the far left, the close pass wraps the near limb, and the trail
  // stays on screen the whole time.
  const yAxis = new THREE.Vector3(0, 1, 0);
  const periapsisWorld = new THREE.Vector3(PERIAPSIS, 0, 0).applyEuler(tilt);
  const azPeri = Math.atan2(periapsisWorld.z, periapsisWorld.x);
  const rotY = 0.5 - azPeri;
  p.applyAxisAngle(yAxis, rotY);
  v.applyAxisAngle(yAxis, rotY);
}

const probe = {
  pos: probeStartPos.clone(),
  vel: probeStartVel.clone(),
};
const probeMesh = new THREE.Group();
{
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.44, 6),
    new THREE.MeshStandardMaterial({ color: 0xe8eef2, metalness: 0.5, roughness: 0.4 })
  );
  probeMesh.add(body);
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(120, 255, 226, 0.95)');
  grad.addColorStop(1, 'rgba(120, 255, 226, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.scale.setScalar(2.2);
  probeMesh.add(glow);
}
scene.add(probeMesh);

// Trail: ring buffer, oldest end dimmest, additive so it fades into space.
const trailPositions = new Float32Array(TRAIL_POINTS * 3);
const trailColors = new Float32Array(TRAIL_POINTS * 3);
for (let i = 0; i < TRAIL_POINTS; i++) {
  const f = i / (TRAIL_POINTS - 1);
  const b = f * f * (3 - 2 * f); // smoothstep: dim oldest, bright newest
  trailColors[i * 3] = 0.08 + 1.0 * b;
  trailColors[i * 3 + 1] = 0.15 + 2.3 * b;
  trailColors[i * 3 + 2] = 0.14 + 1.8 * b;
}
const trailGeometry = new THREE.BufferGeometry();
trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
trailGeometry.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
trailGeometry.setDrawRange(0, 0);
const trail = new THREE.Line(
  trailGeometry,
  new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
);
trail.frustumCulled = false;
scene.add(trail);

// Mirror the trail as dots so the flight path reads at any distance.
const trailDotsGeometry = new THREE.BufferGeometry();
trailDotsGeometry.setAttribute('position', trailGeometry.getAttribute('position'));
trailDotsGeometry.setDrawRange(0, 0);
const trailDots = new THREE.Points(
  trailDotsGeometry,
  new THREE.PointsMaterial({
    size: 2.4,
    sizeAttenuation: false,
    color: 0x9df2e2,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
trailDots.frustumCulled = false;
scene.add(trailDots);
let trailCount = 0;

function appendTrail(x, y, z) {
  if (trailCount >= TRAIL_POINTS) {
    trailPositions.copyWithin(0, 3);
    trailCount = TRAIL_POINTS - 1;
  }
  trailPositions[trailCount * 3] = x;
  trailPositions[trailCount * 3 + 1] = y;
  trailPositions[trailCount * 3 + 2] = z;
  trailCount++;
  trailDotsGeometry.setDrawRange(0, trailCount);
}

function resetProbe() {
  probe.pos.copy(probeStartPos);
  probe.vel.copy(probeStartVel);
  trailCount = 0;
  trailDotsGeometry.setDrawRange(0, 0);
  passNumber++;
}

// Stars.
{
  let seed = 13;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const positions = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = 130 + rnd() * 110;
    const theta = rnd() * TAU;
    const phi = Math.acos(rnd() * 2 - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)),
    new THREE.PointsMaterial({
      size: 1.4,
      sizeAttenuation: false,
      color: 0xe3ecf2,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  scene.add(stars);
}

// Physics scratch (no allocation inside the loop).
const accP = new THREE.Vector3();
const accM1 = new THREE.Vector3();
const accM2 = new THREE.Vector3();
const delta = new THREE.Vector3();

function stepSimulation() {
  // Probe: pulled by the giant and both moons.
  probeAccelGiant(probe.pos, accP);
  for (const moon of moonList) {
    delta.copy(moon.pos).sub(probe.pos);
    const r2 = delta.lengthSq() + SOFTEN2;
    accP.addScaledVector(delta, 1 / (r2 * Math.sqrt(r2)));
  }
  probe.vel.addScaledVector(accP, SIM_DT);
  probe.pos.addScaledVector(probe.vel, SIM_DT);

  // Moons: giant plus each other (their masses are tiny; the giant is fixed).
  for (let i = 0; i < moonList.length; i++) {
    const moon = moonList[i];
    const r2 = moon.pos.lengthSq() + SOFTEN2;
    const inv = GM / (r2 * Math.sqrt(r2));
    accM1.copy(moon.pos).multiplyScalar(-inv);
    const other = moonList[1 - i];
    delta.copy(other.pos).sub(moon.pos);
    const or2 = delta.lengthSq() + SOFTEN2;
    accM1.addScaledVector(delta, 0.4 / (or2 * Math.sqrt(or2)));
    moon.vel.addScaledVector(accM1, SIM_DT);
    moon.pos.addScaledVector(moon.vel, SIM_DT);
  }
}

const cameraBase = new THREE.Vector3(16, 10, 38);
const lookAt = new THREE.Vector3(1.5, 0.5, -1);

let passNumber = 0;
let simTime = 0;

renderer.render(scene, camera); // synchronous first frame

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  giantMaterial.uniforms.uTime.value = t;

  for (let i = 0; i < STEPS_PER_FRAME; i++) {
    stepSimulation();
    simTime += SIM_DT;
  }
  if (probe.pos.length() > RESET_RANGE || simTime > MAX_PASS_TIME) {
    resetProbe();
    simTime = 0;
  }
  appendTrail(probe.pos.x, probe.pos.y, probe.pos.z);
  trailGeometry.attributes.position.needsUpdate = true;
  trailGeometry.setDrawRange(0, trailCount);

  giant.rotation.y = t * 0.012;
  for (const moon of moonList) moon.mesh.position.copy(moon.pos);
  probeMesh.position.copy(probe.pos);
  probeMesh.lookAt(probe.pos.x + probe.vel.x, probe.pos.y + probe.vel.y, probe.pos.z + probe.vel.z);

  camera.position.set(
    cameraBase.x + Math.sin(t * 0.04) * 0.9,
    cameraBase.y + Math.sin(t * 0.033) * 0.4,
    cameraBase.z
  );
  camera.lookAt(lookAt);
  renderer.render(scene, camera);

  const speed = probe.vel.length();
  const range = probe.pos.length();
  velEl.textContent = `${(speed * 1.05).toFixed(1)} KM/S`;
  distEl.textContent = `${Math.round(range * 180).toLocaleString('en-US')} KM`;
  passEl.textContent = String(passNumber + 1).padStart(3, '0');
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
