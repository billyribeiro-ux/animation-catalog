/**
 * Particle swarm into words: 14k additive point sprites carry two positions each — a home on
 * the glyph (sampled from a rasterised headline) and a perch on a rotating ellipsoid shell.
 * The vertex shader mixes between them on a wall-clock loop while a per-particle phase keeps
 * the cloud alive. The camera drifts with the same clock and stills exactly when the swarm
 * converges, so the words resolve crisply whenever the camera settles.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 18000;        // particles
const LOOP = 7.0;           // seconds per swarm-converge-release cycle
const CONVERGE_IN = [1.3, 2.5];  // loop window the swarm folds into the glyphs
const HOLD_END = 3.6;            // when the words start releasing
const CONVERGE_OUT = [3.6, 5.0]; // release window back into the cloud
const SWARM_R = 4.6;        // radius of the ellipsoid the swarm turns on
const POINT_SIZE = 4.2;     // base sprite size in pixels at unit depth
const WORLD_W = 12.5;       // width the glyph block occupies in world units
const WORLD_H = 3.1;
const WORD = 'MURMUR';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const cycleEl = document.querySelector('[data-cycle]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0b0908, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

async function glyphPoints() {
  await document.fonts.load('900 300px "Mona Sans Var"');
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 300px "Mona Sans Var"';
  ctx.letterSpacing = '14px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(WORD, 1024, 262);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const candidates = [];
  for (let y = 0; y < canvas.height; y += 4) {
    for (let x = 0; x < canvas.width; x += 4) {
      if (data[(y * canvas.width + x) * 4 + 3] > 120) candidates.push([x, y]);
    }
  }
  return candidates;
}

async function init() {
  const candidates = await glyphPoints();
  if (!candidates.length) return;

  const homes = new Float32Array(COUNT * 3);
  const swarm = new Float32Array(COUNT * 3);
  const rand = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    const [px, py] = candidates[Math.floor(Math.random() * candidates.length)];
    homes[i * 3] = (px / 2048 - 0.5) * WORLD_W + (Math.random() - 0.5) * 0.03;
    homes[i * 3 + 1] = -(py / 512 - 0.5) * WORLD_H + (Math.random() - 0.5) * 0.03;
    homes[i * 3 + 2] = (Math.random() - 0.5) * 0.25;

    const r = SWARM_R * (0.4 + Math.random() * 0.8);
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    swarm[i * 3] = r * Math.sin(ph) * Math.cos(th);
    swarm[i * 3 + 1] = r * Math.cos(ph) * 0.5;
    swarm[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) * 0.85 + 0.8;

    rand[i * 4] = Math.random();         // orbital phase
    rand[i * 4 + 1] = Math.random();     // size variance
    rand[i * 4 + 2] = Math.random();     // speed variance
    rand[i * 4 + 3] = Math.random();     // twinkle variance
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(homes, 3));
  geometry.setAttribute('aSwarm', new THREE.BufferAttribute(swarm, 3));
  geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));

  const uniforms = {
    uTime: { value: 0 },
    uConv: { value: 0 },
    uSize: { value: POINT_SIZE },
    uColA: { value: new THREE.Color(1.0, 0.55, 0.16) },
    uColB: { value: new THREE.Color(1.0, 0.96, 0.88) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aSwarm;
      attribute vec4 aRand;
      uniform float uTime, uConv, uSize;
      varying float vGlow;
      void main() {
        float ang = uTime * 0.5 + aRand.x * 6.28318;
        float ca = cos(ang);
        float sa = sin(ang);
        vec3 sw = vec3(ca * aSwarm.x - sa * aSwarm.z, aSwarm.y, sa * aSwarm.x + ca * aSwarm.z);
        sw.y += sin(uTime * (0.5 + aRand.z * 0.8) + aRand.x * 12.5664) * 0.55;
        vec3 p = mix(sw, position, uConv);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float size = uSize * (0.5 + aRand.y) * mix(1.5, 0.8, uConv);
        gl_PointSize = min(11.0, size * (14.0 / -mv.z));
        vGlow = mix(0.8, 1.0, uConv) * (0.82 + 0.18 * sin(uTime * (1.5 + aRand.z * 2.0) + aRand.x * 20.0));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColA, uColB;
      varying float vGlow;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.16, length(q));
        vec3 col = mix(uColA, uColB, vGlow);
        gl_FragColor = vec4(col * vGlow, a * (0.45 + 0.55 * vGlow) * 0.9);
      }
    `,
  });

  scene.add(new THREE.Points(geometry, material));

  const phases = [
    [0.0, 'swarming'],
    [1.3, 'converging'],
    [2.5, 'resolved'],
    [3.6, 'releasing'],
    [5.0, 'drifting'],
  ];
  let lastPhase = '';

  let last = performance.now();
  const frame = (now) => {
    const t = now * 0.001;
    last = now;
    const loop = t % LOOP;
    const conv = smoothstep(CONVERGE_IN[0], CONVERGE_IN[1], loop) * (1 - smoothstep(CONVERGE_OUT[0], CONVERGE_OUT[1], loop));
    uniforms.uTime.value = t;
    uniforms.uConv.value = conv;

    // the camera wanders while the swarm flies and stills when the words resolve
    const wander = 1 - conv;
    camera.position.set(
      Math.sin(t * 0.6) * 1.7 * wander,
      Math.sin(t * 0.42) * 0.7 * wander,
      11.2
    );
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);

    let phase = phases[0][1];
    for (const [at, name] of phases) if (loop >= at) phase = name;
    if (phase !== lastPhase) {
      phaseEl.textContent = phase;
      lastPhase = phase;
    }
    cycleEl.textContent = String(Math.round(loop / LOOP * 60)).padStart(2, '0');
    fillEl.style.transform = `scaleX(${loop / LOOP})`;
    requestAnimationFrame(frame);
  };
  renderer.render(scene, camera);
  requestAnimationFrame(frame);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

init();
