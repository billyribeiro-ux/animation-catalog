/**
 * Cyber Radar Hemisphere.
 *
 * A 3D holographic wireframe hemisphere rests over a calibrated polar grid while inclined
 * telemetry elevation rings counter-rotate and a volumetric cyan sweep fan illuminates
 * surface grid intersections and tracked 3D beacons as it passes.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DOME_RADIUS = 3.25; // radius of the holographic wireframe hemisphere
const SWEEP_SPEED = 1.48; // sweeping cyan radar beam speed (rad/s)
const RING_COUNT = 4; // rotating telemetry elevation rings around the dome
const CONTACT_COUNT = 7; // tracked 3D radar contacts lighting up on sweep pass
const GRID_DENSITY = 14.0; // latitude/longitude wireframe subdivision scale
const HOLO_GLOW = 1.25; // cyan holographic brightness gain
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const clockEl = document.querySelector('[data-clock]');
const bearingEl = document.querySelector('[data-bearing]');
const locksEl = document.querySelector('[data-locks]');
locksEl.textContent = `${String(CONTACT_COUNT).padStart(2, '0')} LOCK`;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor('#030911', 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 4.95, 10.2);
camera.lookAt(0, 0.45, 0);

const radarRoot = new THREE.Group();
scene.add(radarRoot);

// --- 1. Holographic Wireframe Hemisphere Shader -----------------------------------------------
const domeMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uSweepAngle: { value: 0 },
    uGridDensity: { value: GRID_DENSITY },
    uGlow: { value: HOLO_GLOW },
  },
  vertexShader: /* glsl */ `
    varying vec3 vLocalPos;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    void main() {
      vLocalPos = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uSweepAngle;
    uniform float uGridDensity;
    uniform float uGlow;

    varying vec3 vLocalPos;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);

      // Spherical coordinates on the hemisphere.
      vec3 dir = normalize(vLocalPos);
      float az = atan(dir.z, dir.x); // -pi..pi
      float elev = asin(clamp(dir.y, 0.0, 1.0)); // 0..pi/2

      // Crisp procedural latitude & longitude holographic wireframe lines.
      float lonPhase = abs(fract((az / 6.283185 + 0.5) * uGridDensity) - 0.5);
      float latPhase = abs(fract((elev / 1.570796) * (uGridDensity * 0.5)) - 0.5);
      float lonLine = 1.0 - smoothstep(0.014, 0.042, lonPhase);
      float latLine = 1.0 - smoothstep(0.018, 0.052, latPhase);
      float grid = max(lonLine, latLine);

      // Sweeping cyan radar beam trail wrapping across the hemisphere.
      float diff = mod(uSweepAngle - az + 6.283185, 6.283185);
      float beamTrail = exp(-diff * 2.4) * step(diff, 2.2);
      float beamEdge = exp(-diff * 24.0);

      // Travelling elevation pulse ring rising from horizon to zenith.
      float scanElev = fract(uTime * 0.28);
      float elevWave = exp(-pow(((elev / 1.570796) - scanElev) * 14.0, 2.0)) * 0.55;

      vec3 cyan = vec3(0.14, 0.92, 1.0);
      vec3 ice = vec3(0.75, 0.99, 1.0);
      vec3 col = cyan * (grid * 0.65 + fresnel * 0.58 + beamTrail * 0.62 + elevWave);
      col += ice * (beamEdge * 1.15 + grid * beamTrail * 0.85);

      float horizonBoost = 1.0 - smoothstep(0.0, 0.09, dir.y);
      col += cyan * horizonBoost * 0.65;

      float alpha = clamp(grid * 0.52 + fresnel * 0.32 + beamTrail * 0.34 + beamEdge * 0.55 + horizonBoost * 0.38, 0.0, 0.95);
      gl_FragColor = vec4(col * uGlow, alpha);
    }
  `,
});

const domeGeom = new THREE.SphereGeometry(DOME_RADIUS, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.5);
radarRoot.add(new THREE.Mesh(domeGeom, domeMat));

// --- 2. Calibrated Polar Base Grid Disc -------------------------------------------------------
const floorMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uSweepAngle: { value: 0 },
    uRadius: { value: DOME_RADIUS },
  },
  vertexShader: /* glsl */ `
    varying vec3 vLocal;
    void main() {
      vLocal = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uSweepAngle;
    uniform float uRadius;
    varying vec3 vLocal;

    void main() {
      float r = length(vLocal.xz);
      float rn = r / uRadius;
      if (rn > 1.28) discard;

      float az = atan(vLocal.z, vLocal.x);
      float ringDist = abs(fract(rn * 5.0) - 0.5);
      float ringLine = 1.0 - smoothstep(0.015, 0.048, ringDist);

      float spokePhase = abs(fract((az / 6.283185 + 0.5) * 12.0) - 0.5);
      float spokeLine = (1.0 - smoothstep(0.008, 0.025, spokePhase)) * smoothstep(0.08, 0.2, rn);

      // Fine degree ticks around the outer perimeter ring.
      float tickPhase = abs(fract((az / 6.283185 + 0.5) * 72.0) - 0.5);
      float tickBand = smoothstep(1.01, 1.03, rn) * (1.0 - smoothstep(1.08, 1.11, rn));
      float ticks = (1.0 - smoothstep(0.08, 0.22, tickPhase)) * tickBand;

      float outerRing = exp(-pow((rn - 1.0) * 32.0, 2.0));
      float outerHalo = exp(-pow((rn - 1.14) * 36.0, 2.0)) * 0.55;

      float diff = mod(uSweepAngle - az + 6.283185, 6.283185);
      float sweepGlow = exp(-diff * 2.8) * step(diff, 2.0) * (1.0 - smoothstep(0.95, 1.05, rn));
      float sweepLead = exp(-diff * 35.0) * (1.0 - smoothstep(0.96, 1.02, rn));

      float insideFade = 1.0 - smoothstep(1.0, 1.24, rn);
      vec3 cyan = vec3(0.14, 0.92, 1.0);
      vec3 bright = vec3(0.8, 0.99, 1.0);

      float gridAmt = max(ringLine * 0.5, spokeLine * 0.35) * insideFade + outerRing * 0.9 + outerHalo + ticks * 0.65;
      vec3 col = cyan * (gridAmt + sweepGlow * 0.68) + bright * sweepLead * 1.1;
      float alpha = clamp(gridAmt * 0.72 + sweepGlow * 0.38 + sweepLead * 0.75, 0.0, 0.95);
      gl_FragColor = vec4(col, alpha);
    }
  `,
});
const floorGeom = new THREE.PlaneGeometry(DOME_RADIUS * 2.7, DOME_RADIUS * 2.7);
floorGeom.rotateX(-Math.PI / 2);
radarRoot.add(new THREE.Mesh(floorGeom, floorMat));

// --- 3. Rotating Elevation & Telemetry Arc Rings ----------------------------------------------
function buildTelemetryArc(radius, arcLength, segments, colorHex, opacity) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * arcLength;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const geom = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Line(geom, mat);
}

const elevRings = [];
for (let i = 0; i < RING_COUNT; i++) {
  const group = new THREE.Group();
  const frac = (i + 1) / (RING_COUNT + 1);
  const elevAngle = frac * (Math.PI * 0.42);
  const ringR = Math.cos(elevAngle) * (DOME_RADIUS + 0.16 + i * 0.07);
  const ringY = Math.sin(elevAngle) * DOME_RADIUS;

  // Two opposing cyan telemetry arcs per elevation tier.
  const arcA = buildTelemetryArc(ringR, Math.PI * 0.78, 48, 0x3ef6ff, 0.85);
  const arcB = buildTelemetryArc(ringR, Math.PI * 0.45, 32, 0x7efbff, 0.6);
  arcB.rotation.y = Math.PI * 1.08;
  group.add(arcA, arcB);

  // Small calibration bracket ticks along the ring.
  const tickPts = [];
  for (let t = 0; t < 18; t++) {
    const a = (t / 18) * Math.PI * 2;
    tickPts.push(
      new THREE.Vector3(Math.cos(a) * (ringR - 0.06), 0, Math.sin(a) * (ringR - 0.06)),
      new THREE.Vector3(Math.cos(a) * (ringR + 0.07), 0, Math.sin(a) * (ringR + 0.07))
    );
  }
  const tickGeom = new THREE.BufferGeometry().setFromPoints(tickPts);
  group.add(new THREE.LineSegments(tickGeom, new THREE.LineBasicMaterial({
    color: 0x35e5ff,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
  })));

  group.position.y = ringY;
  radarRoot.add(group);
  elevRings.push({
    group,
    speed: (i % 2 === 0 ? 1 : -1) * (0.48 + i * 0.24),
    tiltAmp: 0.05 + i * 0.025,
    phase: i * 1.3,
  });
}

// Inclined orbital telemetry arc sweeping over the dome.
const orbitalRing = new THREE.Group();
orbitalRing.add(
  buildTelemetryArc(DOME_RADIUS + 0.46, Math.PI * 1.25, 72, 0x45f5ff, 0.72),
  buildTelemetryArc(DOME_RADIUS + 0.58, Math.PI * 0.42, 36, 0xffc14d, 0.8)
);
orbitalRing.rotation.z = 0.42;
orbitalRing.position.y = 0.25;
radarRoot.add(orbitalRing);

// --- 4. Sweeping Volumetric Cyan Radar Blade --------------------------------------------------
const sweepGroup = new THREE.Group();
radarRoot.add(sweepGroup);

// Vertical quarter-disc radar blade slicing through the hemisphere.
const bladeGeom = new THREE.CircleGeometry(DOME_RADIUS * 0.99, 40, 0, Math.PI * 0.5);
const bladeMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    varying vec2 vPos;
    void main() {
      vPos = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vPos;
    void main() {
      float r = length(vPos) / ${DOME_RADIUS.toFixed(2)};
      float rim = smoothstep(0.75, 1.0, r) * 0.85;
      float baseLine = exp(-vPos.y * 8.0) * 0.7;
      vec3 col = mix(vec3(0.14, 0.88, 1.0), vec3(0.85, 1.0, 1.0), rim + baseLine * 0.5);
      float alpha = 0.14 + rim * 0.52 + baseLine * 0.4;
      gl_FragColor = vec4(col, alpha);
    }
  `,
});
sweepGroup.add(new THREE.Mesh(bladeGeom, bladeMat));

// --- 5. Tracked 3D Contact Beacons & Pulse Rings ----------------------------------------------
const contacts = [];
let seed = 7071;
const nextR = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const dotGeom = new THREE.SphereGeometry(0.085, 14, 14);
const ringPulseGeom = new THREE.RingGeometry(0.12, 0.17, 24);
ringPulseGeom.rotateX(-Math.PI / 2);

for (let i = 0; i < CONTACT_COUNT; i++) {
  const az = (i / CONTACT_COUNT) * Math.PI * 2 + (nextR() - 0.5) * 0.45;
  const dist = DOME_RADIUS * (0.32 + nextR() * 0.56);
  const maxY = Math.sqrt(Math.max(0.1, DOME_RADIUS * DOME_RADIUS - dist * dist));
  const y = 0.35 + nextR() * (maxY * 0.68);
  const x = Math.cos(az) * dist;
  const z = Math.sin(az) * dist;
  const isPriority = i % 3 === 0;
  const baseColor = isPriority ? 0xffc14d : 0x52f7ff;

  const beaconMat = new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.95 });
  const beacon = new THREE.Mesh(dotGeom, beaconMat);
  beacon.position.set(x, y, z);

  const dropGeom = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(x, 0.02, z),
    new THREE.Vector3(x, y, z),
  ]);
  const dropMat = new THREE.LineBasicMaterial({
    color: baseColor,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
  });
  const dropLine = new THREE.Line(dropGeom, dropMat);

  const pulseMat = new THREE.MeshBasicMaterial({
    color: baseColor,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const pulseRing = new THREE.Mesh(ringPulseGeom, pulseMat);
  pulseRing.position.set(x, 0.03, z);

  radarRoot.add(beacon, dropLine, pulseRing);
  contacts.push({ az, beacon, beaconMat, dropMat, pulseRing, pulseMat });
}

// --- Pointer Tilt & Layout --------------------------------------------------------------------
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
});

function resize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  radarRoot.position.x = aspect > 1.2 ? 1.55 : 0;
  radarRoot.position.y = aspect > 1.2 ? -0.35 : -0.5;
}
resize();

const t0 = performance.now() / 1000;

function renderFrame(t) {
  pointer.sx += (pointer.x - pointer.sx) * 0.06;
  pointer.sy += (pointer.y - pointer.sy) * 0.06;

  // Sweep angle advances clockwise around Y axis.
  const sweepAngle = (t * SWEEP_SPEED) % (Math.PI * 2);
  // Note: rotation.y = -angle aligns +X blade with atan2(z, x) == angle.
  sweepGroup.rotation.y = -sweepAngle;

  radarRoot.rotation.y = Math.sin(t * 0.25) * 0.18 + pointer.sx * 0.22;
  radarRoot.rotation.x = 0.06 + pointer.sy * 0.12;

  domeMat.uniforms.uTime.value = t;
  domeMat.uniforms.uSweepAngle.value = sweepAngle;
  floorMat.uniforms.uSweepAngle.value = sweepAngle;

  for (let i = 0; i < elevRings.length; i++) {
    const r = elevRings[i];
    r.group.rotation.y = t * r.speed + r.phase;
    r.group.rotation.x = Math.sin(t * 0.7 + r.phase) * r.tiltAmp;
  }
  orbitalRing.rotation.y = t * 0.62;
  orbitalRing.rotation.x = 0.34 + Math.sin(t * 0.5) * 0.12;

  for (let i = 0; i < contacts.length; i++) {
    const c = contacts[i];
    const delta = ((sweepAngle - c.az) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const flare = Math.exp(-delta * 1.9);
    const scale = 0.85 + flare * 0.95;
    c.beacon.scale.setScalar(scale);
    c.beaconMat.opacity = 0.45 + flare * 0.55;
    c.dropMat.opacity = 0.22 + flare * 0.65;

    const ringScale = 0.7 + (1.0 - flare) * 2.8;
    c.pulseRing.scale.setScalar(ringScale);
    c.pulseMat.opacity = flare * 0.85;
  }

  const deg = ((sweepAngle * 180) / Math.PI).toFixed(1).padStart(5, '0');
  clockEl.textContent = `SWEEP ${deg}°`;
  bearingEl.textContent = `${String(Math.round((sweepAngle * 180) / Math.PI)).padStart(3, '0')}°`;

  renderer.render(scene, camera);
}

renderFrame(0.5);

function animate() {
  renderFrame(performance.now() / 1000 - t0 + 0.5);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', resize);
