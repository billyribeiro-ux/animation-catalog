/**
 * Wireframe Morph Grid Waves.
 *
 * A clean quad wireframe lattice (horizontal + vertical LineSegments, plus luminous crest
 * points) morphs smoothly through three analytical 3D wave interference modes in a vertex
 * shader, with elevation-mapped spectrum colors from deep sapphire troughs to gold peaks.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 18.0; // physical width & depth of the wireframe lattice
const DIVISIONS = 72; // quad subdivisions along X and Z
const WAVE_AMPLITUDE = 1.95; // peak-to-zero displacement height
const WAVE_SPEED = 2.1; // phase velocity of traveling wave fronts
const MORPH_PERIOD = 5.4; // seconds to cycle through all three interference modes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const modeEl = document.querySelector('[data-mode]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070b14');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 10.6, 15.8);
camera.lookAt(0, -0.4, 0.6);

// Build a clean quad-grid LineSegments geometry (no diagonal triangle clutter)
const lineVerts = [];
const step = GRID_SIZE / DIVISIONS;
const half = GRID_SIZE * 0.5;

for (let i = 0; i <= DIVISIONS; i++) {
  const c = -half + i * step;
  for (let j = 0; j < DIVISIONS; j++) {
    const a = -half + j * step;
    const b = a + step;
    // X-axis segment
    lineVerts.push(a, 0, c, b, 0, c);
    // Z-axis segment
    lineVerts.push(c, 0, a, c, 0, b);
  }
}

const gridGeo = new THREE.BufferGeometry();
gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));

// Shared GLSL interference height function & elevation color palette
const waveFunctionsGLSL = /* glsl */ `
  uniform float uTime;
  uniform float uAmp;
  uniform float uModeA;
  uniform float uModeB;
  uniform float uModeC;

  float evalHeight(vec2 xz) {
    // Mode A: Dual-source concentric interference ripples
    float d1 = length(xz - vec2(-3.8, -1.6));
    float d2 = length(xz - vec2(3.8, 1.6));
    float mA = (sin(d1 * 1.45 - uTime * 2.2) + sin(d2 * 1.45 - uTime * 2.2)) * 0.55;

    // Mode B: Crossed diagonal standing-wave lattice
    float mB = (sin(xz.x * 0.95 + uTime * 1.4) * cos(xz.y * 0.95 - uTime * 1.1)
      + 0.45 * sin((xz.x + xz.y) * 0.75 + uTime * 1.9)) * 0.85;

    // Mode C: Spiral-radial basin harmonics
    float r = length(xz);
    float ang = atan(xz.y, xz.x);
    float mC = (sin(r * 1.35 - uTime * 2.4 + ang * 2.0) * 0.65
      + cos(r * 0.65 + uTime * 1.2) * 0.45);

    // Gentle edge taper so the grid floats cleanly inside the frame
    float edgeFade = smoothstep(10.8, 6.4, max(abs(xz.x), abs(xz.y)));
    float h = (mA * uModeA + mB * uModeB + mC * uModeC) * uAmp * (0.28 + 0.72 * edgeFade);
    return h;
  }

  vec3 heightPalette(float hNorm) {
    // Deep sapphire -> electric cyan -> mint emerald -> warm coral -> bright gold
    vec3 c0 = vec3(0.11, 0.24, 0.78);
    vec3 c1 = vec3(0.05, 0.71, 0.84);
    vec3 c2 = vec3(0.22, 0.86, 0.62);
    vec3 c3 = vec3(1.0, 0.47, 0.28);
    vec3 c4 = vec3(1.0, 0.89, 0.36);

    vec3 col = mix(c0, c1, smoothstep(0.0, 0.32, hNorm));
    col = mix(col, c2, smoothstep(0.3, 0.58, hNorm));
    col = mix(col, c3, smoothstep(0.56, 0.82, hNorm));
    col = mix(col, c4, smoothstep(0.8, 1.0, hNorm));
    return col;
  }
`;

const sharedUniforms = {
  uTime: { value: 0 },
  uAmp: { value: WAVE_AMPLITUDE },
  uModeA: { value: 1 },
  uModeB: { value: 0 },
  uModeC: { value: 0 },
};

// Dark translucent under-mesh for crisp depth occlusion of rear wireframe lines
const surfaceGeo = new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE, DIVISIONS, DIVISIONS);
surfaceGeo.rotateX(-Math.PI / 2);

const surfaceMat = new THREE.ShaderMaterial({
  uniforms: sharedUniforms,
  polygonOffset: true,
  polygonOffsetFactor: 2,
  polygonOffsetUnits: 2,
  vertexShader: /* glsl */ `
    ${waveFunctionsGLSL}
    varying float vH;
    void main() {
      vec3 p = position;
      p.y = evalHeight(p.xz) - 0.04;
      vH = p.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vH;
    void main() {
      float t = clamp(vH * 0.25 + 0.5, 0.0, 1.0);
      vec3 col = mix(vec3(0.025, 0.04, 0.085), vec3(0.06, 0.09, 0.16), t);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const gridMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: sharedUniforms,
  vertexShader: /* glsl */ `
    ${waveFunctionsGLSL}
    varying float vHeightNorm;
    varying float vEdge;
    void main() {
      vec3 p = position;
      float h = evalHeight(p.xz);
      p.y = h;
      vHeightNorm = clamp((h / (uAmp * 1.15)) * 0.5 + 0.5, 0.0, 1.0);
      vEdge = smoothstep(9.2, 6.2, max(abs(p.x), abs(p.z)));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    ${waveFunctionsGLSL}
    varying float vHeightNorm;
    varying float vEdge;
    void main() {
      vec3 col = heightPalette(vHeightNorm);
      float alpha = (0.35 + 0.65 * vEdge) * (0.62 + 0.38 * vHeightNorm);
      gl_FragColor = vec4(col * 1.12, alpha);
    }
  `,
});

// Subtle bright vertex nodes at every second intersection so wave crests catch the eye
const nodePos = [];
for (let i = 0; i <= DIVISIONS; i += 2) {
  for (let j = 0; j <= DIVISIONS; j += 2) {
    nodePos.push(-half + i * step, 0, -half + j * step);
  }
}
const nodeGeo = new THREE.BufferGeometry();
nodeGeo.setAttribute('position', new THREE.Float32BufferAttribute(nodePos, 3));
const nodeMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: sharedUniforms,
  vertexShader: /* glsl */ `
    ${waveFunctionsGLSL}
    varying float vHeightNorm;
    void main() {
      vec3 p = position;
      float h = evalHeight(p.xz);
      p.y = h + 0.02;
      vHeightNorm = clamp((h / (uAmp * 1.15)) * 0.5 + 0.5, 0.0, 1.0);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((28.0 + vHeightNorm * 26.0) / max(-mv.z, 1.0), 1.5, 5.2);
    }
  `,
  fragmentShader: /* glsl */ `
    ${waveFunctionsGLSL}
    varying float vHeightNorm;
    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float r2 = dot(c, c);
      if (r2 > 0.25) discard;
      vec3 col = heightPalette(vHeightNorm);
      float a = exp(-r2 * 14.0) * smoothstep(0.35, 0.95, vHeightNorm) * 0.9;
      gl_FragColor = vec4(col * 1.3, a);
    }
  `,
});

const rig = new THREE.Group();
rig.add(new THREE.Mesh(surfaceGeo, surfaceMat));
rig.add(new THREE.LineSegments(gridGeo, gridMat));
rig.add(new THREE.Points(nodeGeo, nodeMat));
scene.add(rig);

const MODE_LABELS = ['DUAL RIPPLE', 'STANDING LATTICE', 'SPIRAL HARMONIC'];
const startTime = performance.now();

function update(elapsed) {
  sharedUniforms.uTime.value = elapsed * (WAVE_SPEED / 2.1);

  // Smooth periodic morphing between the three interference modes
  const cycle = ((elapsed / MORPH_PERIOD) % 1) * 3.0;
  const idxA = Math.floor(cycle) % 3;
  const idxB = (idxA + 1) % 3;
  const localT = cycle - Math.floor(cycle);
  const blend = localT * localT * (3 - 2 * localT);

  const weights = [0, 0, 0];
  weights[idxA] = 1 - blend;
  weights[idxB] = blend;

  sharedUniforms.uModeA.value = weights[0];
  sharedUniforms.uModeB.value = weights[1];
  sharedUniforms.uModeC.value = weights[2];

  rig.rotation.y = 0.42 + elapsed * 0.16;
  const dominant = weights[idxA] >= weights[idxB] ? idxA : idxB;
  modeEl.textContent = `MODE 0${dominant + 1} · ${MODE_LABELS[dominant]}`;

  renderer.render(scene, camera);
}

update(0);

function frame(now) {
  update((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
