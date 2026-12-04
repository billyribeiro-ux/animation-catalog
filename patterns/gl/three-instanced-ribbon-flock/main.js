/**
 * Instanced slender birds banking in a cohesive 3D toroidal flock.
 *
 * A lightweight sculpted bird geometry (body + swept articulated wings) is instanced 780
 * times in one draw call. Each bird's toroidal stream trajectory, finite-difference forward
 * tangent, curvature-driven banking frame, and wingbeat articulation run in the vertex shader.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BIRD_COUNT = 780; // number of instanced slender birds
const MAJOR_RADIUS = 7.4; // primary radius of the 3D toroidal stream
const MINOR_RADIUS = 2.35; // tube radius across which lanes weave
const FLOCK_SPEED = 0.62; // angular speed along the toroidal ring
const FLAP_SPEED = 8.4; // wingbeat frequency in radians/s
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const flockEl = document.querySelector('[data-flock]');
const headingEl = document.querySelector('[data-heading]');
flockEl.textContent = String(BIRD_COUNT);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(44, stage.clientWidth / stage.clientHeight, 0.1, 180);

// Coastal dawn twilight sky dome with warm apricot horizon and deep cerulean zenith.
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uSunDir: { value: new THREE.Vector3(0.58, 0.14, -0.8).normalize() },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uSunDir;
    varying vec3 vDir;
    void main() {
      float h = clamp(vDir.y * 0.95 + 0.22, 0.0, 1.0);
      vec3 low = vec3(0.11, 0.15, 0.25);
      vec3 horizon = vec3(0.84, 0.56, 0.42);
      vec3 mid = vec3(0.22, 0.31, 0.49);
      vec3 zenith = vec3(0.07, 0.11, 0.20);

      vec3 col = mix(low, horizon, smoothstep(0.0, 0.24, h));
      col = mix(col, mid, smoothstep(0.22, 0.56, h));
      col = mix(col, zenith, smoothstep(0.52, 0.98, h));

      float sunDot = max(dot(normalize(vDir), uSunDir), 0.0);
      col += vec3(1.0, 0.78, 0.55) * pow(sunDot, 10.0) * 0.42;
      col += vec3(1.0, 0.92, 0.78) * pow(sunDot, 72.0) * 0.48;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(95, 32, 20), skyMat));

// Build slender swallow/ribbon bird geometry pointing along +Z, wings along +/-X.
function buildBirdGeometry() {
  const geo = new THREE.InstancedBufferGeometry();
  // Vertices: beak(0), chest(1), tailL(2), tailR(3), wingMidL(4), wingTipL(5), wingMidR(6), wingTipR(7), back(8)
  const verts = new Float32Array([
     0.00,  0.00,  0.44, // 0 beak
     0.00, -0.05,  0.06, // 1 keel
    -0.08,  0.01, -0.38, // 2 tail left
     0.08,  0.01, -0.38, // 3 tail right
    -0.28,  0.03,  0.08, // 4 left mid-wing
    -0.66,  0.02, -0.14, // 5 left wingtip
     0.28,  0.03,  0.08, // 6 right mid-wing
     0.66,  0.02, -0.14, // 7 right wingtip
     0.00,  0.06,  0.04, // 8 dorsal spine
    -0.16,  0.01, -0.10, // 9 left inner trailing edge
     0.16,  0.01, -0.10, // 10 right inner trailing edge
  ]);
  // Wing articulation weight: 0 on body/tail, 0.48 mid-wing, 1.0 at swept wingtips.
  const wingWeight = new Float32Array([
    0.0, 0.0, 0.0, 0.0,
    0.48, 1.0, 0.48, 1.0,
    0.0, 0.24, 0.24,
  ]);
  const indices = [
    // Slender body & forked tail
    0, 8, 9,    0, 9, 1,
    0, 10, 8,   0, 1, 10,
    8, 2, 9,    8, 3, 2,
    8, 10, 3,   1, 9, 2,
    1, 2, 3,    1, 3, 10,
    // Left swept wing
    0, 4, 8,    8, 4, 9,
    4, 5, 9,
    // Right swept wing
    0, 8, 6,    8, 10, 6,
    6, 10, 7,
  ];
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('aWing', new THREE.BufferAttribute(wingWeight, 1));
  geo.setIndex(indices);

  let seed = 5501;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const aOrbit = new Float32Array(BIRD_COUNT * 4); // theta0, phi0, tubeFrac, speedMul
  const aMeta = new Float32Array(BIRD_COUNT * 4); // flapPhase, scale, tint, ribbonBand

  for (let i = 0; i < BIRD_COUNT; i++) {
    // Cluster into 3 sinuous ribbon streams braided along the torus.
    const stream = i % 3;
    const theta0 = (i / BIRD_COUNT) * Math.PI * 2 + (random() - 0.5) * 0.22;
    const phi0 = (stream * Math.PI * 2) / 3 + (random() - 0.5) * 0.85;
    const tubeFrac = 0.42 + random() * 0.68;
    const speedMul = 0.88 + random() * 0.26;

    aOrbit[i * 4] = theta0;
    aOrbit[i * 4 + 1] = phi0;
    aOrbit[i * 4 + 2] = tubeFrac;
    aOrbit[i * 4 + 3] = speedMul;

    aMeta[i * 4] = random() * Math.PI * 2;
    aMeta[i * 4 + 1] = 0.42 + random() * 0.34;
    aMeta[i * 4 + 2] = random();
    aMeta[i * 4 + 3] = stream / 2;
  }

  geo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(aOrbit, 4));
  geo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 4));
  geo.instanceCount = BIRD_COUNT;
  return geo;
}

const flockMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uMajor: { value: MAJOR_RADIUS },
    uMinor: { value: MINOR_RADIUS },
    uSpeed: { value: FLOCK_SPEED },
    uFlap: { value: FLAP_SPEED },
    uSunDir: { value: new THREE.Vector3(0.58, 0.22, -0.78).normalize() },
  },
  vertexShader: /* glsl */ `
    attribute float aWing;
    attribute vec4 aOrbit;
    attribute vec4 aMeta;

    uniform float uTime;
    uniform float uMajor;
    uniform float uMinor;
    uniform float uSpeed;
    uniform float uFlap;

    varying float vWing;
    varying float vTint;
    varying float vSunCatch;
    varying float vDepth;
    varying vec3 vWorldNormal;

    vec3 evalFlockPath(float tVal, vec4 orb) {
      float th = orb.x + tVal * uSpeed * orb.w;
      // Helical ribbon twist around the torus tube with breathing cohesion pulse.
      float ph = orb.y + th * 2.0 + sin(tVal * 0.9 + orb.x * 2.0) * 0.42;
      float rTube = uMinor * orb.z * (0.82 + 0.22 * sin(th * 3.0 - tVal * 1.15));
      float rRing = uMajor + rTube * cos(ph);

      float x = rRing * cos(th);
      float y = rTube * sin(ph) * 0.88 + sin(th * 2.0 - tVal * 0.75) * 0.85;
      float z = rRing * sin(th);
      return vec3(x, y, z);
    }

    void main() {
      float flapPhase = aMeta.x;
      float scaleVal = aMeta.y;
      vTint = aMeta.z;
      vWing = aWing;

      // Finite-difference Frenet/banking frame directly along the 3D torus stream.
      float dt = 0.035;
      vec3 pPrev = evalFlockPath(uTime - dt, aOrbit);
      vec3 pNow = evalFlockPath(uTime, aOrbit);
      vec3 pNext = evalFlockPath(uTime + dt, aOrbit);

      vec3 fwd = normalize(pNext - pPrev);
      vec3 accel = (pNext - 2.0 * pNow + pPrev) / (dt * dt);
      // Bank smoothly into the lateral acceleration curve.
      vec3 upTarget = normalize(vec3(0.0, 1.0, 0.0) + accel * 0.16);
      vec3 right = normalize(cross(fwd, upTarget));
      vec3 up = normalize(cross(right, fwd));

      // Articulated wingbeat: outer wingtips lag slightly behind mid-wing for fluid sweep.
      vec3 localPos = position;
      float beat = sin(uTime * uFlap + flapPhase - aWing * 0.75);
      localPos.y += beat * 0.34 * aWing;
      localPos.x *= 1.0 - abs(beat) * 0.12 * aWing;
      localPos *= scaleVal;

      vec3 worldPos = pNow + right * localPos.x + up * localPos.y + fwd * localPos.z;
      // Frame the toroidal flock ribbon lower-right so the top-left sky headline stays completely clear.
      worldPos += vec3(1.6, -1.55, 0.0);

      // Estimate dorsal normal tilted by wing flap for crisp sunlight reflections.
      vec3 localNorm = normalize(vec3(-sign(position.x) * beat * 0.45 * aWing, 1.0, 0.15));
      vWorldNormal = normalize(right * localNorm.x + up * localNorm.y + fwd * localNorm.z);

      vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
      vDepth = -mvPos.z;
      vSunCatch = clamp(dot(vWorldNormal, normalize(vec3(0.58, 0.35, -0.75))) * 0.5 + 0.5, 0.0, 1.0);

      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uSunDir;

    varying float vWing;
    varying float vTint;
    varying float vSunCatch;
    varying float vDepth;
    varying vec3 vWorldNormal;

    void main() {
      vec3 n = normalize(vWorldNormal);
      float ndl = max(dot(n, uSunDir), 0.0);

      vec3 shadowPlumage = mix(vec3(0.14, 0.21, 0.34), vec3(0.22, 0.28, 0.42), vTint);
      vec3 sunlitPlumage = mix(vec3(0.95, 0.92, 0.88), vec3(1.0, 0.80, 0.64), vWing * 0.65);

      vec3 col = mix(shadowPlumage, sunlitPlumage, smoothstep(0.15, 0.92, vSunCatch));
      // Warm dawn specular flash when wings bank toward the rising sun.
      col += vec3(1.0, 0.78, 0.54) * pow(ndl, 3.0) * (0.32 + 0.48 * vWing);

      // Soft aerial perspective into the dawn sky.
      float mist = smoothstep(14.0, 34.0, vDepth);
      vec3 hazeCol = vec3(0.42, 0.40, 0.48);
      col = mix(col, hazeCol, mist * 0.55);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const flockMesh = new THREE.Mesh(buildBirdGeometry(), flockMat);
flockMesh.frustumCulled = false;
scene.add(flockMesh);

const startMs = performance.now();
function renderFrame(elapsed) {
  const t = elapsed + 2.6;
  flockMat.uniforms.uTime.value = t;

  // Sweeping cinematic camera positioned outside the torus looking across its banked curve.
  const camAng = t * 0.14;
  camera.position.set(
    Math.sin(camAng) * 3.0 - 1.2,
    4.9 + Math.cos(t * 0.26) * 0.7,
    19.8
  );
  camera.lookAt(0.7, -0.55, 0);

  const deg = Math.round(((t * FLOCK_SPEED * 180) / Math.PI) % 360);
  headingEl.textContent = `${String(deg).padStart(3, '0')}°`;

  renderer.render(scene, camera);
}

renderFrame(0);
renderer.setAnimationLoop(() => {
  renderFrame((performance.now() - startMs) / 1000);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
