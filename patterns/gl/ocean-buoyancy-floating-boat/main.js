/**
 * Boat buoyancy on Gerstner waves. Four waves (direction, wavelength, amplitude, speed) are
 * compiled into the ocean's vertex shader; the CPU keeps a JS mirror of the same sum and
 * samples it at four hull points each frame. Hull height, pitch and roll come straight from
 * those samples with gentle smoothing, so the boat rides the water rather than animating
 * through it.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WAVES = [
  { dir: [1.0, 0.28], length: 14.0, amp: 0.34, speed: 1.05 },
  { dir: [0.7, -0.72], length: 8.5, amp: 0.2, speed: 1.3 },
  { dir: [-0.35, 0.94], length: 5.0, amp: 0.11, speed: 1.6 },
  { dir: [0.9, -0.2], length: 2.6, amp: 0.05, speed: 2.0 },
];
const OCEAN_SIZE = 120;
const OCEAN_SEGMENTS = 120;
const BUOY_SMOOTH = 6.5; // how quickly hull height chases the water
const ATTITUDE_SMOOTH = 4.5; // how quickly pitch/roll chase the sampled slope
// ---------------------------------------------------------------------------------------------

// Normalise directions once and mirror them for the CPU sampler.
for (const wv of WAVES) {
  const l = Math.hypot(wv.dir[0], wv.dir[1]);
  wv.nx = wv.dir[0] / l;
  wv.nz = wv.dir[1] / l;
}
const seaHeight = (x, z, t) => {
  let y = 0;
  for (const wv of WAVES) {
    const k = (Math.PI * 2) / wv.length;
    y += wv.amp * Math.sin(k * (wv.nx * x + wv.nz * z) - k * wv.speed * t);
  }
  return y;
};

// Build the matching GLSL functions from the same table.
const glslWaveY = WAVES.map((wv) => {
  const k = ((Math.PI * 2) / wv.length).toFixed(5);
  return `y += ${wv.amp.toFixed(4)} * sin(${k} * (dot(D, xz) - ${wv.speed.toFixed(3)} * t));`
    .replace('dot(D, xz)', `dot(vec2(${wv.nx.toFixed(4)}, ${wv.nz.toFixed(4)}), xz)`);
}).join('\n');
const glslGerstner = WAVES.map((wv) => {
  const k = ((Math.PI * 2) / wv.length).toFixed(5);
  const q = (wv.amp * 0.85).toFixed(4);
  return `  {
    vec2 D = vec2(${wv.nx.toFixed(4)}, ${wv.nz.toFixed(4)});
    float ph = ${k} * dot(D, xz) - ${k} * ${wv.speed.toFixed(3)} * t;
    disp.y += ${wv.amp.toFixed(4)} * sin(ph);
    disp.xz += ${q} * D * cos(ph);
  }`;
}).join('\n');

const stage = document.querySelector('[data-stage]');
const pitchEl = document.querySelector('[data-pitch]');
const rollEl = document.querySelector('[data-roll]');
const heaveEl = document.querySelector('[data-heave]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 3.1, 8.6);
camera.lookAt(0, 0.7, 0);

scene.add(new THREE.HemisphereLight(0xbcd8e8, 0x0a2230, 0.75));
const sunLight = new THREE.DirectionalLight(0xffd9a0, 1.5);
sunLight.position.set(-14, 9, 8);
scene.add(sunLight);

// --- Sky --------------------------------------------------------------------------------------
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uSunDir: { value: new THREE.Vector3(-0.55, 0.22, 0.4).normalize() } },
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uSunDir;
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      vec3 zen = vec3(0.16, 0.34, 0.5);
      vec3 hor = vec3(0.85, 0.62, 0.42);
      vec3 col = mix(hor, zen, pow(clamp(d.y, 0.0, 1.0), 0.5));
      float toSun = max(dot(d, uSunDir), 0.0);
      col += vec3(1.0, 0.62, 0.3) * pow(toSun, 4.0) * 0.5;
      col += vec3(1.0, 0.85, 0.6) * pow(toSun, 70.0) * 1.2;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 16), skyMat);
sky.renderOrder = -1;
scene.add(sky);
const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(10, 24),
  new THREE.MeshBasicMaterial({ color: 0xffe2b0 })
);
sunDisc.position.set(-0.55, 0.22, 0.4).normalize().multiplyScalar(250);
sunDisc.lookAt(0, 0, 0);
scene.add(sunDisc);

// --- Ocean ------------------------------------------------------------------------------------
const oceanMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    uniform float uTime;
    varying vec3 vW;
    varying vec3 vN;
    float waveY(vec2 xz, float t) {
      float y = 0.0;
      ${glslWaveY}
      return y;
    }
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vec2 xz = w.xz;
      float t = uTime;
      vec3 disp = vec3(0.0);
      ${glslGerstner}
      vec3 p = vec3(w.x + disp.x, disp.y, w.z + disp.z);
      float e = 0.55;
      vN = normalize(vec3(
        waveY(xz - vec2(e, 0.0), t) - waveY(xz + vec2(e, 0.0), t),
        2.0 * e,
        waveY(xz - vec2(0.0, e), t) - waveY(xz + vec2(0.0, e), t)
      ));
      vW = p;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 vW;
    varying vec3 vN;
    void main() {
      vec3 N = normalize(vN);
      vec3 V = normalize(cameraPosition - vW);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
      vec3 col = mix(vec3(0.015, 0.115, 0.14), vec3(0.03, 0.22, 0.24), 0.5 + 0.5 * N.y);
      col = mix(col, vec3(0.72, 0.8, 0.82), fres * 0.65);
      vec3 L = normalize(vec3(-0.55, 0.22, 0.4));
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), 160.0);
      col += vec3(1.0, 0.85, 0.6) * spec * 1.7;
      col += vec3(1.0, 0.9, 0.7) * pow(max(dot(N, H), 0.0), 700.0) * 2.5;
      col = mix(col, vec3(0.88, 0.92, 0.93), smoothstep(0.34, 0.6, vW.y) * 0.32);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const oceanGeo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE, OCEAN_SEGMENTS, OCEAN_SEGMENTS);
oceanGeo.rotateX(-Math.PI / 2);
const ocean = new THREE.Mesh(oceanGeo, oceanMat);
ocean.position.y = 0;
scene.add(ocean);

// --- Boat -------------------------------------------------------------------------------------
const boat = new THREE.Group();
{
  const hullGeo = new THREE.CylinderGeometry(0.55, 0.8, 2.6, 6, 1);
  hullGeo.rotateX(Math.PI / 2); // axis along z, bow at +z
  const pos = hullGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const bow = 1 - 0.62 * Math.min(1, Math.max(0, (z - 0.55) / 0.75));
    const stern = 1 - 0.35 * Math.min(1, Math.max(0, (-z - 0.7) / 0.6));
    pos.setX(i, pos.getX(i) * bow * stern);
    pos.setY(i, pos.getY(i) * bow * stern * 0.62 + 0.12);
  }
  hullGeo.computeVertexNormals();
  const hull = new THREE.Mesh(
    hullGeo,
    new THREE.MeshStandardMaterial({ color: 0xf2ede4, roughness: 0.5, flatShading: true })
  );
  boat.add(hull);
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.07, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x8a6a4f, roughness: 0.8 })
  );
  deck.position.set(0, 0.42, -0.05);
  boat.add(deck);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.035, 2.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.7 })
  );
  mast.position.set(0, 1.45, -0.25);
  boat.add(mast);
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([0, 2.42, -0.25, 0, 0.6, -0.25, 0, 0.58, -1.28]), 3)
  );
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(
    sailGeo,
    new THREE.MeshStandardMaterial({ color: 0xf5f1e6, roughness: 0.85, side: THREE.DoubleSide })
  );
  sail.renderOrder = 1;
  boat.add(sail);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xd94f2f, side: THREE.DoubleSide })
  );
  flag.position.set(0.16, 2.48, -0.25);
  boat.add(flag);
}
boat.scale.setScalar(1.25);
scene.add(boat);

// Buoyancy state, smoothed.
const ride = { y: 0, pitch: 0, roll: 0 };

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

const fmt = (v, suffix) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}${suffix}`;
let last = performance.now() / 1000;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  oceanMat.uniforms.uTime.value = t;

  const bx = Math.sin(t * 0.12) * 1.6;
  const bz = 1.8 + Math.sin(t * 0.08) * 0.9;
  const hC = seaHeight(bx, bz, t);
  const hBow = seaHeight(bx, bz + 1.1, t);
  const hStern = seaHeight(bx, bz - 1.1, t);
  const hPort = seaHeight(bx - 0.6, bz, t);
  const hStar = seaHeight(bx + 0.6, bz, t);
  const k = 1 - Math.exp(-BUOY_SMOOTH * dt);
  const ka = 1 - Math.exp(-ATTITUDE_SMOOTH * dt);
  ride.y += (hC + 0.16 - ride.y) * k;
  ride.pitch += (Math.atan2(hBow - hStern, 2.2) - ride.pitch) * ka;
  ride.roll += (Math.atan2(hPort - hStar, 1.2) - ride.roll) * ka;

  boat.position.set(bx, ride.y, bz);
  boat.rotation.set(-ride.pitch, Math.sin(t * 0.07) * 0.35, ride.roll);
  boat.rotation.x += Math.sin(t * 0.9) * 0.012; // tiny rigging tremble

  pitchEl.textContent = fmt((ride.pitch * 180) / Math.PI, '°');
  rollEl.textContent = fmt((-ride.roll * 180) / Math.PI, '°');
  heaveEl.textContent = `${ride.y >= 0 ? '+' : ''}${ride.y.toFixed(2)} m`;

  camera.position.set(Math.sin(t * 0.05) * 1.2, 3.1 + Math.sin(t * 0.16) * 0.25, 8.6);
  camera.lookAt(0, 0.7, 0);
  renderer.render(scene, camera);
});
renderer.render(scene, camera);
