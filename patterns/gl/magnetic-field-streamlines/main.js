/**
 * Luminous 3D dipole magnetic field lines (r = R * sin^2(theta)) merged into a single
 * custom-shaded TubeGeometry mesh with traveling energy pulses arching smoothly between
 * glowing North and South magnetic poles.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHELL_RADII = [2.4, 3.85, 5.55]; // equatorial radii of the three concentric dipole shells
const SHELL_COUNTS = [12, 16, 14]; // azimuthal streamlines per concentric shell (42 total)
const TUBE_SEGMENTS = 56; // curve subdivisions along each dipole arch
const TUBE_RADIUS = 0.022; // cross-sectional radius of each luminous flux tube
const PULSE_SPEED = 0.68; // traveling energy pulse speed from North pole to South pole
const ORBIT_SPEED = 0.34; // smooth 3D camera turntable speed in radians per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const fluxOut = document.querySelector('[data-flux]');
const teslaOut = document.querySelector('[data-tesla]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050811');

const camera = new THREE.PerspectiveCamera(
  42,
  (stage.clientWidth || window.innerWidth) / (stage.clientHeight || window.innerHeight),
  0.1,
  80
);
camera.position.set(0, 2.2, 12.4);
camera.lookAt(0, 0, 0);

// Merge all dipole TubeGeometries into one draw call with per-tube phase and shell attributes.
function createDipoleFieldGeometry() {
  const tubes = [];
  let totalVerts = 0;
  let totalIndices = 0;

  let seed = 109;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  SHELL_RADII.forEach((R, shellIdx) => {
    const count = SHELL_COUNTS[shellIdx];
    const thetaMin = 0.24;
    const thetaMax = Math.PI - 0.24;

    for (let k = 0; k < count; k++) {
      const phi = (k / count) * Math.PI * 2 + shellIdx * 0.21;
      const pts = [];
      const steps = 42;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const theta = thetaMin + t * (thetaMax - thetaMin);
        const st = Math.sin(theta);
        const ct = Math.cos(theta);
        const r = R * st * st;
        // Axis lies along X so the butterfly dipole fills the widescreen frame horizontally.
        const x = r * ct;
        const radial = r * st;
        const y = radial * Math.cos(phi);
        const z = radial * Math.sin(phi);
        pts.push(new THREE.Vector3(x, y, z));
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const rad = TUBE_RADIUS * (1.12 - shellIdx * 0.14);
      const geom = new THREE.TubeGeometry(curve, TUBE_SEGMENTS, rad, 6, false);
      tubes.push({
        geom,
        shell: shellIdx / Math.max(1, SHELL_RADII.length - 1),
        phase: rand(),
        rate: 0.85 + rand() * 0.45,
      });
      totalVerts += geom.attributes.position.count;
      totalIndices += geom.index.count;
    }
  });

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const shells = new Float32Array(totalVerts);
  const phases = new Float32Array(totalVerts);
  const rates = new Float32Array(totalVerts);
  const indices = new Uint32Array(totalIndices);

  let vOff = 0;
  let iOff = 0;
  for (const item of tubes) {
    const pos = item.geom.attributes.position.array;
    const uv = item.geom.attributes.uv.array;
    const idx = item.geom.index.array;
    const vCount = item.geom.attributes.position.count;

    positions.set(pos, vOff * 3);
    uvs.set(uv, vOff * 2);
    shells.fill(item.shell, vOff, vOff + vCount);
    phases.fill(item.phase, vOff, vOff + vCount);
    rates.fill(item.rate, vOff, vOff + vCount);

    for (let j = 0; j < idx.length; j++) {
      indices[iOff + j] = idx[j] + vOff;
    }
    vOff += vCount;
    iOff += idx.length;
    item.geom.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('aShell', new THREE.BufferAttribute(shells, 1));
  merged.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  merged.setAttribute('aRate', new THREE.BufferAttribute(rates, 1));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

const fieldUniforms = {
  uTime: { value: 0 },
  uPulseSpeed: { value: PULSE_SPEED },
};

const fieldMaterial = new THREE.ShaderMaterial({
  uniforms: fieldUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute float aShell;
    attribute float aPhase;
    attribute float aRate;

    varying vec2 vUv;
    varying float vShell;
    varying float vPhase;
    varying float vRate;

    void main() {
      vUv = uv;
      vShell = aShell;
      vPhase = aPhase;
      vRate = aRate;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uPulseSpeed;

    varying vec2 vUv;
    varying float vShell;
    varying float vPhase;
    varying float vRate;

    void main() {
      float s = vUv.x; // 0 at North pole -> 1 at South pole

      // Two staggered comet-like energy pulses traveling continuously from North to South.
      float travelA = fract(s - uTime * uPulseSpeed * vRate + vPhase);
      float travelB = fract(s - uTime * uPulseSpeed * vRate + vPhase + 0.5);

      float headA = exp(-pow(min(travelA, 1.0 - travelA) * 14.0, 2.0));
      float tailA = exp(-travelA * 7.5) * smoothstep(0.0, 0.03, travelA);
      float headB = exp(-pow(min(travelB, 1.0 - travelB) * 18.0, 2.0)) * 0.72;
      float tailB = exp(-travelB * 9.0) * smoothstep(0.0, 0.03, travelB) * 0.55;

      float pulse = max(headA + tailA * 0.65, headB + tailB * 0.5);

      // Pole-to-pole spectral dipole gradient: cyan (North) -> cobalt-violet -> crimson-rose (South).
      vec3 northCol = vec3(0.18, 0.90, 1.0);
      vec3 midCol = vec3(0.32, 0.44, 1.0);
      vec3 southCol = vec3(1.0, 0.28, 0.56);
      vec3 lineCol = s < 0.5
        ? mix(northCol, midCol, s * 2.0)
        : mix(midCol, southCol, (s - 0.5) * 2.0);

      // Keep full dipole arches continuously luminous while energy pulses blaze along them.
      float baseLine = mix(0.52, 0.30, vShell);
      float endFade = smoothstep(0.0, 0.05, s) * smoothstep(1.0, 0.95, s);

      vec3 col = lineCol * (baseLine + pulse * 1.25) + vec3(0.95, 0.98, 1.0) * (headA + headB * 0.65) * 0.85;
      float alpha = clamp((baseLine * 0.9 + pulse * 0.95) * endFade, 0.0, 1.0);

      gl_FragColor = vec4(col * alpha, alpha);
    }
  `,
});

const dipoleGroup = new THREE.Group();
dipoleGroup.position.set(0.45, 0.25, 0);
dipoleGroup.rotation.z = 0.24;

const fieldMesh = new THREE.Mesh(createDipoleFieldGeometry(), fieldMaterial);
dipoleGroup.add(fieldMesh);

// Sleek central metallic bar dipole core with glowing North (cyan) and South (rose) caps.
const coreGeom = new THREE.CylinderGeometry(0.22, 0.22, 1.42, 32, 1);
coreGeom.rotateZ(-Math.PI / 2);
const coreMaterial = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec3 vLocal;
    varying vec3 vNormalDir;
    varying vec3 vWorldPos;
    void main() {
      vLocal = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormalDir = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vLocal;
    varying vec3 vNormalDir;
    varying vec3 vWorldPos;
    void main() {
      vec3 N = normalize(vNormalDir);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L = normalize(vec3(0.4, 0.85, 0.6));
      float diff = max(dot(N, L), 0.0);
      float spec = pow(max(dot(N, normalize(L + V)), 0.0), 42.0);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.8);

      float northCap = smoothstep(0.32, 0.68, vLocal.x);
      float southCap = smoothstep(-0.32, -0.68, vLocal.x);
      vec3 body = vec3(0.11, 0.13, 0.18) * (0.32 + 0.9 * diff) + vec3(0.85, 0.9, 1.0) * spec * 0.6;
      vec3 glow = vec3(0.22, 0.92, 1.0) * northCap * 1.45 + vec3(1.0, 0.28, 0.56) * southCap * 1.45;
      vec3 rim = mix(vec3(0.3, 0.85, 1.0), vec3(1.0, 0.35, 0.6), step(vLocal.x, 0.0)) * fres * 0.55;
      gl_FragColor = vec4(clamp(body + glow + rim, 0.0, 1.0), 1.0);
    }
  `,
});
dipoleGroup.add(new THREE.Mesh(coreGeom, coreMaterial));

// Soft polar glow halos at North (+x) and South (-x) tips of the dipole bar.
function createPoleHalo(xPos, colorHex) {
  const c = new THREE.Color(colorHex);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: c } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mvCenter.xy += position.xy;
          gl_Position = projectionMatrix * mvCenter;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float d2 = dot(p, p);
          float g = exp(-d2 * 10.0) * 0.85 + exp(-d2 * 3.0) * 0.32;
          gl_FragColor = vec4(uColor * g, g);
        }
      `,
    })
  );
  mesh.position.set(xPos, 0, 0);
  return mesh;
}
dipoleGroup.add(createPoleHalo(0.74, '#3eeaff'));
dipoleGroup.add(createPoleHalo(-0.74, '#ff487d'));
scene.add(dipoleGroup);

let ptrX = 0;
let ptrY = 0;
window.addEventListener('pointermove', (e) => {
  ptrX = (e.clientX / window.innerWidth - 0.5) * 2;
  ptrY = (e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();
let smX = 0;
let smY = 0;

function renderAt(elapsed) {
  smX += (ptrX - smX) * 0.06;
  smY += (ptrY - smY) * 0.06;

  fieldUniforms.uTime.value = elapsed;

  dipoleGroup.rotation.y = 0.25 + elapsed * ORBIT_SPEED + smX * 0.35;
  dipoleGroup.rotation.x = 0.32 + Math.sin(elapsed * 0.45) * 0.22 + smY * 0.22;

  fluxOut.textContent = `${((elapsed * PULSE_SPEED * Math.PI * 2) % (Math.PI * 2)).toFixed(2)} rad`;
  teslaOut.textContent = `${(1.82 + 0.08 * Math.sin(elapsed * 2.2)).toFixed(2)} T`;

  renderer.render(scene, camera);
}

renderAt(0);

function animate(now) {
  renderAt((now - startTime) * 0.001);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
