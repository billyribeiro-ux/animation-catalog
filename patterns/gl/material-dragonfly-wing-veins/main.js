/**
 * Dragonfly wing: veins and membrane cells are drawn once to an offscreen 2D canvas and used
 * as an RGBA texture on a plane. The vertex shader bends the blade with travelling sine
 * waves whose amplitude grows toward the tip and recomputes the normal from the analytic
 * slope; the fragment shader adds a thin-film iridescence that drifts with view angle and
 * time, a glint on the membrane, and keeps the veins dark and opaque. The wing pivots at its
 * root with a slow breeze loop, and drifting motes sit in the same air.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BEND_AMP = 0.3; // height of the primary travelling bend at the tip
const BEND_WAVE = 4.2; // bend waves along the span
const BEND_SPEED = 2.1; // bend travel, radians per second
const SHIMMER_RATE = 0.6; // drift of the iridescent bands
const IRID_STRENGTH = 0.75; // how strongly the film colour takes over the membrane
// ---------------------------------------------------------------------------------------------

THREE.ColorManagement.enabled = false;

const stage = document.querySelector('[data-stage]');
const TW = 1024;
const TH = 512;

// --- Wing texture, drawn once -----------------------------------------------------------------
function makeWingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = TW;
  canvas.height = TH;
  const ctx = canvas.getContext('2d');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const cub = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  };
  const quad = (p0, p1, p2, t) => {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
  };

  const LE0 = [58, 250];
  const LE = [330, 148, 680, 150, 972, 228];
  const TE0 = [70, 300];
  const TE = [420, 352, 760, 332, 966, 236];

  // Membrane silhouette
  ctx.beginPath();
  ctx.moveTo(LE0[0], LE0[1]);
  for (let i = 0; i <= 40; i++) {
    const [x, y] = cub(LE0, [LE[0], LE[1]], [LE[2], LE[3]], [LE[4], LE[5]], i / 40);
    ctx.lineTo(x, y);
  }
  for (let i = 40; i >= 0; i--) {
    const [x, y] = cub(TE0, [TE[0], TE[1]], [TE[2], TE[3]], [TE[4], TE[5]], i / 40);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(206, 228, 244, 0.10)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 24, 12, 0.9)';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // Longitudinal veins, fanning from the root and converging near the tip
  const veins = [];
  const N = 11;
  for (let k = 0; k < N; k++) {
    const fk = k / (N - 1);
    const root = [66 + k * 3.4, 258 - k * 5];
    const te = 0.5 + 0.44 * fk;
    const endA = cub(LE0, [LE[0], LE[1]], [LE[2], LE[3]], [LE[4], LE[5]], Math.min(0.97, te));
    const endB = cub(TE0, [TE[0], TE[1]], [TE[2], TE[3]], [TE[4], TE[5]], Math.min(0.97, te));
    const share = 0.08 + 0.8 * fk;
    const end = [endA[0] + (endB[0] - endA[0]) * share, endA[1] + (endB[1] - endA[1]) * share];
    const ctrl = [root[0] + 250, root[1] + (end[1] - root[1]) * 0.28 + (fk - 0.5) * 34];
    const samples = [];
    for (let i = 0; i <= 30; i++) samples.push(quad(root, ctrl, end, i / 30));
    veins.push(samples);
  }
      ctx.strokeStyle = 'rgba(32, 20, 7, 0.95)';
  for (let k = 0; k < veins.length; k++) {
    ctx.lineWidth = Math.max(2.8, 6.8 - Math.abs(k - 5) * 0.66);
    ctx.beginPath();
    ctx.moveTo(veins[k][0][0], veins[k][0][1]);
    for (let i = 1; i < veins[k].length; i++) ctx.lineTo(veins[k][i][0], veins[k][i][1]);
    ctx.stroke();
  }

  // Cross veins: rows of sagging links between neighbouring longitudinals
  ctx.strokeStyle = 'rgba(40, 26, 10, 0.85)';
  ctx.lineWidth = 2.4;
  for (let k = 0; k < veins.length - 1; k++) {
    for (let i = 6; i <= 28; i += 1.5) {
      const pa = veins[k][Math.round(i)];
      const pb = veins[k + 1][Math.max(0, Math.round(i) - 1)];
      ctx.beginPath();
      ctx.moveTo(pa[0], pa[1]);
      ctx.quadraticCurveTo((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2 + 5, pb[0], pb[1]);
      ctx.stroke();
    }
  }

  // Pterostigma: the dark cell on the leading edge
  const st = cub(LE0, [LE[0], LE[1]], [LE[2], LE[3]], [LE[4], LE[5]], 0.76);
  const st2 = cub(LE0, [LE[0], LE[1]], [LE[2], LE[3]], [LE[4], LE[5]], 0.8);
  const angle = Math.atan2(st2[1] - st[1], st2[0] - st[0]);
  ctx.save();
  ctx.translate(st[0], st[1] + 9);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(28, 18, 8, 0.95)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dense venation at the root
  ctx.strokeStyle = 'rgba(36, 23, 8, 0.85)';
  ctx.lineWidth = 2.2;
  for (let k = 0; k < 7; k++) {
    ctx.beginPath();
    ctx.moveTo(60, 246 + k * 8);
    ctx.quadraticCurveTo(95 + k * 10, 250 + k * 6, 130 + k * 16, 230 + k * 12);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.4, 0.2, 5.6);
camera.lookAt(0, 0.35, 0);

const LIGHT_DIR = new THREE.Vector3(-0.35, 0.75, 0.5).normalize();

const wingMat = new THREE.ShaderMaterial({
  uniforms: {
    uTex: { value: makeWingTexture() },
    uTime: { value: 0 },
    uLightDir: { value: LIGHT_DIR },
  },
  transparent: true,
  side: THREE.DoubleSide,
  depthWrite: false,
  vertexShader: `
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vWorldPos;
    void main() {
      vUv = uv;
      vec3 p = position;
      float s = uv.x;
      float t = uTime;
      float bend = ${BEND_AMP.toFixed(3)} * sin(s * ${BEND_WAVE.toFixed(2)} - t * ${BEND_SPEED.toFixed(2)}) * s
                 + 0.08 * sin(s * 7.5 - t * 3.3 + 1.2) * s
                 + 0.10 * sin(t * 0.9) * s;
      float dBend = ${BEND_AMP.toFixed(3)} * (cos(s * ${BEND_WAVE.toFixed(2)} - t * ${BEND_SPEED.toFixed(2)}) * ${BEND_WAVE.toFixed(2)} * s + sin(s * ${BEND_WAVE.toFixed(2)} - t * ${BEND_SPEED.toFixed(2)}))
                  + 0.08 * (cos(s * 7.5 - t * 3.3 + 1.2) * 7.5 * s + sin(s * 7.5 - t * 3.3 + 1.2))
                  + 0.10 * sin(t * 0.9);
      p.z += bend + sin(uv.y * 3.14159) * 0.06;
      float dzdx = dBend / 5.1;
      float dzdy = cos(uv.y * 3.14159) * 3.14159 * 0.06 / 2.3;
      vec3 nLocal = normalize(vec3(-dzdx, -dzdy, 1.0));
      vN = normalize(mat3(modelMatrix) * nLocal);
      vec4 wp4 = modelMatrix * vec4(p, 1.0);
      vWorldPos = wp4.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp4;
    }
  `,
  fragmentShader: `
    uniform sampler2D uTex;
    uniform float uTime;
    uniform vec3 uLightDir;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vWorldPos;
    void main() {
      vec4 tex = texture2D(uTex, vUv);
      vec3 N = normalize(vN);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L = normalize(uLightDir);
      float ndv = abs(dot(N, V));
      float fres = pow(1.0 - ndv, 2.2);
      float phase = fres * 2.6 + vUv.x * 3.0 - vUv.y * 1.2 - uTime * ${SHIMMER_RATE.toFixed(2)};
      vec3 irid = 0.5 + 0.5 * cos(6.2831853 * phase + vec3(0.0, 2.094, 4.188));
      float shimmer = 0.35 + 0.65 * fres;
      vec3 membrane = mix(vec3(0.50, 0.62, 0.72), irid * vec3(0.85, 1.0, 1.05), shimmer * ${IRID_STRENGTH.toFixed(2)});
      float ndl = max(dot(N, L), 0.0) * 0.55 + 0.45;
      vec3 col = membrane * (0.5 + 0.55 * ndl);
      vec3 H = normalize(L + V);
      col += vec3(0.9, 0.95, 1.0) * pow(max(dot(N, H), 0.0), 60.0) * 0.22;
      float vein = smoothstep(0.18, 0.45, tex.a);
      col = mix(col, vec3(0.11, 0.08, 0.05), vein);
      col += vec3(0.35, 0.5, 0.6) * pow(tex.a, 3.0) * fres * 0.4;
      float alpha = clamp(tex.a * 3.2, 0.0, 0.95);
      gl_FragColor = vec4(col, alpha);
    }
  `,
});

const wingGeo = new THREE.PlaneGeometry(5.1, 2.3, 110, 40);
wingGeo.translate(2.55, 0, 0);
const wing = new THREE.Mesh(wingGeo, wingMat);
wing.position.set(-2.45, -0.05, -0.2);
scene.add(wing);

// Drifting motes in the same air
const MOTES = 420;
const motePos = new Float32Array(MOTES * 3);
const moteSeed = new Float32Array(MOTES);
for (let i = 0; i < MOTES; i++) {
  motePos[i * 3] = (Math.random() - 0.5) * 11;
  motePos[i * 3 + 1] = (Math.random() - 0.5) * 6;
  motePos[i * 3 + 2] = (Math.random() - 0.5) * 5;
  moteSeed[i] = Math.random();
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
const moteMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    attribute float aSeed;
    uniform float uTime;
    varying float vSeed;
    void main() {
      vSeed = aSeed;
      vec3 p = position + vec3(
        sin(uTime * 0.22 + aSeed * 6.28) * 0.55,
        sin(uTime * 0.16 + aSeed * 9.4) * 0.4,
        sin(uTime * 0.11 + aSeed * 4.7) * 0.5
      );
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = (0.8 + aSeed * 1.4) * (18.0 / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vSeed;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.12, d) * (0.12 + vSeed * 0.16);
      gl_FragColor = vec4(vec3(0.72, 0.78, 0.58) * a, a);
    }
  `,
});
scene.add(new THREE.Points(moteGeo, moteMat));

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  wingMat.uniforms.uTime.value = t;
  moteMat.uniforms.uTime.value = t;
  wing.rotation.z = 0.16 + Math.sin(t * 0.9) * 0.13;
  wing.rotation.x = Math.sin(t * 0.7 + 1.0) * 0.12;
  wing.rotation.y = -0.62 + Math.sin(t * 0.5) * 0.16;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);
