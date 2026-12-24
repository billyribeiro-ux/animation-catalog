/**
 * Candle dipping, on a clocked loop.
 *
 * A frame of wicks lowers into a molten wax vat and lifts; each pass leaves a
 * translucent honey-gold skin, so the tapers build layer by layer until they hang
 * solid. Drips fall back into the shimmering vat during every lift. The whole cycle
 * is a pure function of the loop clock, with a fade hiding the batch change, so the
 * three captures always land on bare wicks, a dripping pass, and the finished set.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const PASS_COUNT = 3; // dips the frame makes
const PASS_START = 2.6; // seconds when the first dip begins
const PASS_TIME = 3.1; // seconds per pass: down, dwell, lift, hold
const DOWN_TIME = 0.7;
const DWELL_TIME = 0.3;
const LIFT_TIME = 1.05;
const GROW_TIME = 1.3; // seconds for a lifted layer to set
const DIP_DEPTH = 0.72; // world units the frame lowers
const WICK_COUNT = 7;
const WICK_GAP = 0.44;
const SCALE_BY_LAYERS = [0.03, 0.44, 0.74, 1.0]; // wax radius per completed layer
const OPACITY_BY_LAYERS = [0.4, 0.62, 0.8, 0.97]; // translucency per layer
const WAX_SURFACE_Y = 0.98;
const DRIP_COUNT = 546; // 7 wicks x 3 passes x 26 droplets
const RIG_X = 0.55; // rig offset that keeps the frame clear of the copy block
const LOOP = 15.8;
const FADE_START = 14.7;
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
const easeInOut = (v) => {
  const c = clamp01(v);
  return c - Math.sin(c * Math.PI * 2) / (Math.PI * 2);
};

const stageEl = document.querySelector('[data-stage-label]');
const passEl = document.querySelector('[data-pass]');
const tempEl = document.querySelector('[data-temp]');
const fadeEl = document.querySelector('[data-fade]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
document.querySelector('.stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f3e7d4');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.7, 7.0);
camera.lookAt(0, 1.85, 0);

scene.add(new THREE.HemisphereLight(0xffe8c8, 0x7a5a3a, 0.75));
const key = new THREE.DirectionalLight(0xfff1dc, 1.9);
key.position.set(6, 8, 6);
scene.add(key);
const fill = new THREE.DirectionalLight(0xffd9b0, 0.7);
fill.position.set(-7, 4, 3);
scene.add(fill);
const vatGlow = new THREE.PointLight(0xffab4a, 30, 7, 2); // warm underlight from the molten wax
vatGlow.position.set(0.55, 1.6, 0.4);
scene.add(vatGlow);

// Warm studio wall with a soft pool of light behind the frame.
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(44, 26),
  new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec3 col = mix(vec3(0.84, 0.70, 0.50), vec3(0.95, 0.89, 0.77), vUv.y);
        float dx = vUv.x - 0.5;
        float dy = vUv.y - 0.62;
        col += vec3(1.0, 0.85, 0.6) * 0.22 * exp(-(dx * dx + dy * dy) * 7.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
backdrop.position.set(0, 3.5, -9);
scene.add(backdrop);

// Work table with plank texture.
function woodTexture() {
  let seed = 23;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8a5a33';
  g.fillRect(0, 0, 256, 256);
  for (let b = 0; b < 6; b++) {
    const y = b * 43;
    const tone = 118 + Math.floor(rnd() * 36);
    g.fillStyle = `rgb(${tone + 32},${tone - 8},${Math.floor(tone * 0.45)})`;
    g.fillRect(0, y, 256, 41);
    g.fillStyle = 'rgba(40,22,8,0.7)';
    g.fillRect(0, y + 41, 256, 2);
    for (let s = 0; s < 26; s++) {
      g.fillStyle = `rgba(60,34,12,${0.05 + rnd() * 0.12})`;
      g.fillRect(rnd() * 256, y + rnd() * 40, 30 + rnd() * 90, 1 + rnd() * 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}
const table = new THREE.Mesh(
  new THREE.BoxGeometry(14, 0.35, 6),
  new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.85, metalness: 0 })
);
table.position.set(0, 0.175, 0.5);
scene.add(table);

// Copper vat, ellipse in plan, with a molten shimmer surface.
const rig = new THREE.Group();
rig.position.x = RIG_X;
scene.add(rig);
const vat = new THREE.Group();
vat.position.set(0, 0.8, 0);
vat.scale.z = 0.78;
const copper = new THREE.MeshStandardMaterial({ color: 0x9a5f38, roughness: 0.35, metalness: 0.7 });
const vatOuter = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.95, 0.9, 48, 1, true), copper);
vat.add(vatOuter);
const vatInner = new THREE.Mesh(
  new THREE.CylinderGeometry(2.0, 1.95, 0.85, 48, 1, true),
  new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.9, metalness: 0, side: THREE.BackSide })
);
vatInner.position.y = -0.02;
vat.add(vatInner);
const rimRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.07, 12, 56).rotateX(Math.PI / 2), copper);
rimRing.position.y = 0.45;
vat.add(rimRing);
const waxUniforms = { uT: { value: 0 } };
const waxSurface = new THREE.Mesh(
  new THREE.CircleGeometry(1.95, 56).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: waxUniforms,
    vertexShader: `
      uniform float uT;
      varying vec3 vP;
      void main() {
        vec3 p = position;
        p.y += 0.015 * sin(p.x * 9.0 + uT * 2.1) * cos(p.z * 7.0 - uT * 1.6);
        vP = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uT;
      varying vec3 vP;
      void main() {
        float n = sin(vP.x * 14.0 + uT * 1.2) * sin(vP.z * 11.0 - uT * 0.9);
        vec3 col = mix(vec3(0.91, 0.62, 0.20), vec3(0.98, 0.78, 0.34), 0.5 + 0.5 * n);
        float r = length(vP.xz) / 1.95;
        col += vec3(1.0, 0.72, 0.3) * pow(max(0.0, 1.0 - r), 2.0) * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
waxSurface.position.y = WAX_SURFACE_Y - 0.8;
vat.add(waxSurface);
rig.add(vat);

// Brass dip frame: static uprights, a crossbar that lowers, cords and candles hanging.
const brass = new THREE.MeshStandardMaterial({ color: 0x8a6d35, roughness: 0.4, metalness: 0.65 });
for (const side of [-1, 1]) {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.35, 0.14), brass);
  post.position.set(side * 1.72, 2.02, 0);
  rig.add(post);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), brass);
  foot.position.set(side * 1.72, 0.39, 0);
  rig.add(foot);
}
const dipGroup = new THREE.Group();
rig.add(dipGroup);
const bar = new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.12, 0.12), brass);
bar.position.set(0, 3.64, 0);
dipGroup.add(bar);

const cordMat = new THREE.MeshStandardMaterial({ color: 0x2c2114, roughness: 0.9, metalness: 0 });
const waxProfile = [new THREE.Vector2(0.012, -0.95)];
for (let i = 0; i <= 30; i++) {
  const u = i / 30;
  const r =
    0.09 +
    0.07 * Math.pow(u, 0.75) +
    0.008 * Math.exp(-(((u - 0.38) / 0.03) ** 2)) +
    0.008 * Math.exp(-(((u - 0.72) / 0.03) ** 2));
  waxProfile.push(new THREE.Vector2(r, -0.95 + 1.9 * u));
}
waxProfile.push(new THREE.Vector2(0.03, 0.952));
waxProfile.push(new THREE.Vector2(0.012, 0.95));
const waxGeo = new THREE.LatheGeometry(waxProfile, 36);

const candles = [];
for (let i = 0; i < WICK_COUNT; i++) {
  const group = new THREE.Group();
  group.position.set((i - (WICK_COUNT - 1) / 2) * WICK_GAP, 3.5, 0);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 8), cordMat);
  cord.position.y = -1.05;
  group.add(cord);
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xeeb44a,
    roughness: 0.3,
    metalness: 0,
    transparent: true,
    opacity: OPACITY_BY_LAYERS[0],
    emissive: 0x7a4a10,
    emissiveIntensity: 0.12,
  });
  const wax = new THREE.Mesh(waxGeo, waxMat);
  wax.position.y = -1.0;
  wax.scale.set(SCALE_BY_LAYERS[0], 1, SCALE_BY_LAYERS[0]);
  group.add(wax);
  dipGroup.add(group);
  candles.push({ group, wax, waxMat });
}

// Wax drips: droplets born during each lift, falling from the taper tip back to the vat.
const dripGeo = new THREE.BufferGeometry();
const dPos = new Float32Array(DRIP_COUNT * 3);
const dAlpha = new Float32Array(DRIP_COUNT);
const dSize = new Float32Array(DRIP_COUNT);
const drips = [];
for (let i = 0; i < DRIP_COUNT; i++) {
  drips.push({
    wick: i % WICK_COUNT,
    pass: Math.floor(i / WICK_COUNT / 26),
    phase: (i % 26) / 26,
    jx: (Math.random() * 2 - 1) * 0.04,
    jz: (Math.random() * 2 - 1) * 0.04,
  });
  dSize[i] = 0.06 + Math.random() * 0.06;
}
dripGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
dripGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dAlpha, 1));
dripGeo.setAttribute('aSize', new THREE.BufferAttribute(dSize, 1));
const dripMat = new THREE.ShaderMaterial({
  uniforms: { uPx: { value: 600 }, uColor: { value: new THREE.Color('#f2b959') } },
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
      float a = smoothstep(0.5, 0.14, d) * vA;
      if (a < 0.004) discard;
      gl_FragColor = vec4(uColor, a);
    }
  `,
  transparent: true,
  depthWrite: false,
});
const dripPts = new THREE.Points(dripGeo, dripMat);
dripPts.frustumCulled = false; // bounding sphere is computed from the hidden start positions
scene.add(dripPts);

// Clock helpers: frame height, wax layer count, drip windows.
const passAt = (k) => PASS_START + k * PASS_TIME;
function frameDy(t) {
  for (let k = 0; k < PASS_COUNT; k++) {
    const local = t - passAt(k);
    if (local < 0) continue;
    if (local < DOWN_TIME) return -DIP_DEPTH * easeInOut(local / DOWN_TIME);
    if (local < DOWN_TIME + DWELL_TIME) return -DIP_DEPTH;
    if (local < DOWN_TIME + DWELL_TIME + LIFT_TIME) {
      return -DIP_DEPTH * (1 - smooth((local - DOWN_TIME - DWELL_TIME) / LIFT_TIME));
    }
    return 0;
  }
  return 0;
}
function layerInfo(t) {
  let layers = 0;
  let growFrom = -1;
  for (let k = 0; k < PASS_COUNT; k++) {
    const liftStart = passAt(k) + DOWN_TIME + DWELL_TIME;
    const grown = liftStart + GROW_TIME;
    if (t >= grown) layers = k + 1;
    else if (t >= liftStart && layers === k) {
      layers = k;
      growFrom = liftStart;
    }
  }
  return { layers: Math.min(layers, PASS_COUNT), growFrom };
}
function updateDrips(t) {
  for (let i = 0; i < DRIP_COUNT; i++) {
    const d = drips[i];
    const wA = passAt(d.pass) + DOWN_TIME + DWELL_TIME + 0.05;
    const wB = passAt(d.pass) + PASS_TIME - 0.05;
    const birth = wA + d.phase * (wB - wA);
    const age = t - birth;
    let a = 0;
    let x = 0;
    let y = -60;
    let z = 0;
    if (age > 0 && age < 0.95) {
      const { layers } = layerInfo(birth);
      const y0 = 3.5 + frameDy(birth) - 1.95;
      if (y0 > WAX_SURFACE_Y) {
        const u = age / 0.95;
        x = (d.wick - (WICK_COUNT - 1) / 2) * WICK_GAP + d.jx + RIG_X;
        y = y0 - (y0 - WAX_SURFACE_Y) * u * u;
        z = d.jz;
        a = Math.sin(u * Math.PI) * 0.85;
      }
    }
    dPos[i * 3] = x;
    dPos[i * 3 + 1] = y;
    dPos[i * 3 + 2] = z;
    dAlpha[i] = a;
  }
  dripGeo.attributes.position.needsUpdate = true;
  dripGeo.attributes.aAlpha.needsUpdate = true;
}

let lastStage = '';
function updateChip(t) {
  let stage;
  let pass;
  if (t < PASS_START) {
    stage = 'bare wicks';
    pass = '0/3';
  } else if (t < passAt(PASS_COUNT)) {
    const k = Math.min(PASS_COUNT - 1, Math.floor((t - PASS_START) / PASS_TIME));
    stage = 'dipping';
    pass = `${k + 1}/3`;
  } else {
    stage = 'tapers set';
    pass = '3/3';
  }
  if (stage !== lastStage) {
    stageEl.textContent = stage;
    lastStage = stage;
  }
  passEl.textContent = pass;
  tempEl.textContent = `${(70.5 + 1.5 * Math.sin(t * 0.7)).toFixed(1)}°C`;
}

function frame_(nowMs) {
  const now = nowMs / 1000;
  const t = now % LOOP;

  dipGroup.position.y = frameDy(t);
  dipGroup.rotation.z = Math.sin(now * 0.8) * 0.012;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const { layers, growFrom } = layerInfo(t);
    let s = SCALE_BY_LAYERS[layers];
    let o = OPACITY_BY_LAYERS[layers];
    if (growFrom >= 0) {
      const u = outCubic((t - growFrom) / GROW_TIME);
      s = SCALE_BY_LAYERS[layers] + (SCALE_BY_LAYERS[layers + 1] - SCALE_BY_LAYERS[layers]) * u;
      o = OPACITY_BY_LAYERS[layers] + (OPACITY_BY_LAYERS[layers + 1] - OPACITY_BY_LAYERS[layers]) * u;
    }
    c.wax.scale.set(s, 1, s);
    c.waxMat.opacity = o;
    let wet = 0;
    for (let k = 0; k < PASS_COUNT; k++) {
      const liftEnd = passAt(k) + DOWN_TIME + DWELL_TIME + LIFT_TIME;
      if (t >= liftEnd) wet = Math.max(wet, Math.exp(-(t - liftEnd) / 0.9));
    }
    c.waxMat.roughness = 0.12 + 0.2 * (1 - wet);
    c.waxMat.emissiveIntensity = 0.12 + wet * 0.25;
  }

  updateDrips(t);
  updateChip(t);
  waxUniforms.uT.value = now;
  fadeEl.style.opacity = String(smooth((t - FADE_START) / 0.8));
  renderer.render(scene, camera);
  requestAnimationFrame(frame_);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  dripMat.uniforms.uPx.value =
    renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
});
dripMat.uniforms.uPx.value =
  renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame_);
