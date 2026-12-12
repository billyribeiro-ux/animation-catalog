/**
 * Sky-crane landing, scrubbed by scroll.
 *
 * A descent stage hovers on flickering plumes over a rust boulder field with the rover
 * swinging on its bridle. Scroll lowers the rover to the ground, cuts the cables with a
 * pyro flash, and flies the stage away over the horizon. Engine wash kicks GPU dust radially
 * from beneath the stage, fading as the stage gains altitude. Cable geometry is rebuilt each
 * frame between the two bodies, so the bridle stays taut through the swing and the lower.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const HOVER_Y = 7.0;        // stage height during the hover
const STAGE_DROP_Y = 5.0;   // stage height once the rover is down
const BRIDLE_LEN = 4.4;     // stage-to-rover distance while hovering
const SWING_AMPLITUDE = 0.3; // metres of pendulum sway at the hover
const CUT_PROGRESS = 0.66;  // scroll progress where the pyros fire
const FLY_DISTANCE = 36;    // how far the stage flies away
const FLY_RISE = 14;        // how high it climbs on the way out
const DUST_COUNT = 9000;
const ALT_SCALE = 2.85;     // readout metres per scene unit
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const keyed = (p, table) => {
  const seg = Math.min(table.length - 2, Math.floor(p * (table.length - 1)));
  const t = p * (table.length - 1) - seg;
  const s = t * t * (3 - 2 * t);
  const a = table[seg];
  const b = table[seg + 1];
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
};

const stageEl = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];
const CAP_WINDOWS = [
  [-0.5, -0.4, 0.34, 0.44],
  [0.4, 0.5, 0.84, 0.94],
  [0.9, 1.0, 2.0, 3.0],
];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9a873');
scene.fog = new THREE.Fog('#d9a873', 90, 330);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 900);
const raw = (hex) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
const SUN_DIR = new THREE.Vector3(-0.55, 0.3, -0.5).normalize();

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(420, 28, 14),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: raw(0x8f5c33) },
      uMid: { value: raw(0xc08a55) },
      uHorizon: { value: raw(0xd9a873) },
      uSun: { value: SUN_DIR },
      uSunCol: { value: raw(0xfff2dc) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      uniform vec3 uSunCol;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.2, h));
        col = mix(col, uTop, smoothstep(0.16, 0.72, h));
        float sd = max(dot(normalize(vDir), normalize(uSun)), 0.0);
        col += uSunCol * (pow(sd, 380.0) * 0.8 + pow(sd, 12.0) * 0.2);
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
scene.add(sky);

// --- Terrain ----------------------------------------------------------------------------------
const hash2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const terrainH = (x, z) => {
  const d = Math.hypot(x, z);
  const h = vnoise(x * 0.05, z * 0.05) * 1.7 + vnoise(x * 0.16, z * 0.16) * 0.5;
  return h * clamp01((d - 6) / 14);
};
const terrainGeo = new THREE.PlaneGeometry(260, 260, 88, 88).rotateX(-Math.PI / 2);
{
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cA = new THREE.Color('#a8603e');
  const cB = new THREE.Color('#7c4227');
  const cC = new THREE.Color('#cf9a6a');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainH(x, z);
    pos.setY(i, h);
    const m = vnoise(x * 0.03 + 9.2, z * 0.03 + 4.7);
    tmp.copy(cB).lerp(cA, m).lerp(cC, clamp01(h * 0.3));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
}
scene.add(new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })));

// Boulders
const boulderGeo = new THREE.DodecahedronGeometry(1, 0);
const boulders = new THREE.InstancedMesh(
  boulderGeo,
  new THREE.MeshStandardMaterial({ color: 0x74402a, roughness: 0.95, flatShading: true }),
  90
);
{
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 90; i++) {
    const ang = (i / 90) * Math.PI * 2 + hash2(i, 3) * 0.8;
    const dist = 9 + hash2(i, 7) * 66;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    const s = 0.25 + hash2(i, 11) * 2.1;
    dummy.position.set(x, terrainH(x, z) + s * 0.2, z);
    dummy.rotation.set(hash2(i, 13) * 3, hash2(i, 17) * 6, hash2(i, 19) * 3);
    dummy.scale.set(s, s * (0.7 + hash2(i, 23) * 0.6), s);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
  }
}
scene.add(boulders);

// --- Descent stage ----------------------------------------------------------------------------
const stageMetal = new THREE.MeshStandardMaterial({ color: 0xb3a89a, metalness: 0.65, roughness: 0.42, envMapIntensity: 0.7 });
const darkMetal = new THREE.MeshStandardMaterial({ color: 0x3a3632, metalness: 0.5, roughness: 0.6 });
const stage = new THREE.Group();
{
  const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 1.1, 8), stageMetal);
  stage.add(bodyM);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, 0.28, 8), darkMetal);
  band.position.y = -0.35;
  stage.add(band);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.4), stageMetal);
  deck.position.y = 0.62;
  stage.add(deck);
  const legPos = [
    [1.2, 1.2],
    [-1.2, 1.2],
    [1.2, -1.2],
    [-1.2, -1.2],
  ];
  legPos.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), darkMetal);
    leg.position.set(lx * 0.85, -0.85, lz * 0.85);
    leg.rotation.z = lx > 0 ? -0.4 : 0.4;
    leg.rotation.x = lz > 0 ? 0.4 : -0.4;
    stage.add(leg);
  });
}
scene.add(stage);

// Engine plumes (additive cones)
const plumeFrag = `
  uniform float uTime;
  uniform float uGain;
  uniform float uPhase;
  varying vec2 vUv;
  void main() {
    float flick = 0.72 + 0.28 * sin(uTime * 34.0 + uPhase) * sin(uTime * 21.0 + uPhase * 2.0);
    float core = pow(vUv.y, 1.6);
    float a = core * flick * uGain * 0.8;
    vec3 col = mix(vec3(0.62, 0.78, 1.0), vec3(1.0), core * 0.7);
    gl_FragColor = vec4(col, a);
  }`;
const plumeVert = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const plumes = [];
const nozzleGlow = [];
[
  [0.95, 0.95],
  [-0.95, 0.95],
  [0.95, -0.95],
  [-0.95, -0.95],
].forEach(([lx, lz], i) => {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGain: { value: 1 }, uPhase: { value: i * 1.7 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: plumeVert,
    fragmentShader: plumeFrag,
  });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.52, 1, 12, 1, true), mat);
  cone.position.set(lx, -0.9, lz);
  stage.add(cone);
  plumes.push(cone);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 12),
    new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  glow.position.set(lx, -0.62, lz);
  glow.rotation.x = -Math.PI / 2;
  stage.add(glow);
  nozzleGlow.push(glow);
});

// --- Rover ------------------------------------------------------------------------------------
const rover = new THREE.Group();
{
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c8, metalness: 0.3, roughness: 0.55, envMapIntensity: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 1.15), bodyMat);
  rover.add(body);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.0), darkMetal);
  deck.position.y = 0.3;
  rover.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), darkMetal);
  mast.position.set(-0.45, 0.7, 0);
  rover.add(mast);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.16), bodyMat);
  head.position.set(-0.45, 1.12, 0);
  rover.add(head);
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.2, metalness: 0.4 });
  [-0.09, 0.09].forEach((dx) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(-0.45 + dx, 1.12, 0.1);
    rover.add(lens);
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x3a332e, roughness: 0.85 });
  [[-0.72, -0.55], [0, -0.55], [0.72, -0.55], [-0.72, 0.55], [0, 0.55], [0.72, 0.55]].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 14), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, -0.29, wz);
    rover.add(wheel);
  });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10), darkMetal);
  plate.position.y = 0.42;
  rover.add(plate);
}
scene.add(rover);

// --- Bridle cables ----------------------------------------------------------------------------
const cableMat = new THREE.MeshStandardMaterial({ color: 0x2c2a28, roughness: 0.6 });
const cables = [];
const CABLE_LOCALS = [
  [0.85, -0.62, 0.85],
  [-0.85, -0.62, 0.85],
  [0, -0.62, -1.0],
];
CABLE_LOCALS.forEach(() => {
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), cableMat);
  scene.add(cable);
  cables.push(cable);
});
const UP = new THREE.Vector3(0, 1, 0);
const cableA = new THREE.Vector3();
const cableB = new THREE.Vector3();
const cableDir = new THREE.Vector3();

// Cut flash
const flash = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: (() => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,240,210,1)');
      g.addColorStop(0.4, 'rgba(255,190,120,0.55)');
      g.addColorStop(1, 'rgba(255,190,120,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })(),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
flash.visible = false;
scene.add(flash);

// --- Engine wash dust (GPU points) ------------------------------------------------------------
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(DUST_COUNT * 3);
const dustKind = new Float32Array(DUST_COUNT);
const dustSeed = new Float32Array(DUST_COUNT * 3);
for (let i = 0; i < DUST_COUNT; i++) {
  dustKind[i] = i < 7800 ? 0 : 1;
  dustSeed[i * 3] = Math.random();
  dustSeed[i * 3 + 1] = Math.random();
  dustSeed[i * 3 + 2] = Math.random();
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeo.setAttribute('aKind', new THREE.BufferAttribute(dustKind, 1));
dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 3));
const dustUniforms = {
  uTime: { value: 0 },
  uWash: { value: 1 },
  uPuff: { value: 0 },
  uStage: { value: new THREE.Vector3(0, HOVER_Y, 0) },
  uRover: { value: new THREE.Vector3(0, 0, 0) },
};
const dust = new THREE.Points(
  dustGeo,
  new THREE.ShaderMaterial({
    uniforms: dustUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aKind;
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uWash;
      uniform float uPuff;
      uniform vec3 uStage;
      uniform vec3 uRover;
      varying float vA;
      varying float vShade;
      void main() {
        float life = 1.3 + aSeed.x * 1.1;
        float t = mod(uTime * (0.8 + aSeed.y * 0.35) + aSeed.z * 11.0, life);
        vec3 sp;
        vec3 vel;
        float gain = 0.0;
        float sz = 1.0;
        if (aKind < 0.5) {
          float ang = aSeed.x * 6.2832 + uTime * 0.05;
          float r0 = 1.6 + aSeed.y * 3.4;
          sp = vec3(uStage.x + cos(ang) * r0, 0.05 + aSeed.z * 0.3, uStage.z + sin(ang) * r0);
          float sp0 = 5.0 + aSeed.z * 7.0;
          vel = vec3(cos(ang) * sp0, 0.4 + aSeed.y * 1.6, sin(ang) * sp0);
          gain = uWash;
          sz = 1.25 + aSeed.y * 2.0;
        } else {
          float ang = aSeed.x * 6.2832;
          float r0 = 0.3 + aSeed.y * 0.9;
          sp = vec3(uRover.x + cos(ang) * r0, 0.05 + aSeed.z * 0.2, uRover.z + sin(ang) * r0);
          float sp0 = 1.4 + aSeed.z * 2.2;
          vel = vec3(cos(ang) * sp0, 0.3 + aSeed.y * 1.1, sin(ang) * sp0);
          gain = uPuff;
          sz = 1.0 + aSeed.y * 1.6;
        }
        vec3 p = sp + vel * t;
        p.y += 0.5 * sin(uTime * 0.8 + aSeed.x * 6.2832) * t;
        float a = gain * smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(life * 0.45, life, t));
        vA = a;
        vShade = aSeed.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = sz * (10.0 + t * 12.0) * (110.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      varying float vShade;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        float a = (1.0 - smoothstep(0.15, 0.5, d)) * vA * 0.28;
        if (a < 0.02) discard;
        vec3 col = mix(vec3(0.79, 0.6, 0.42), vec3(0.62, 0.44, 0.3), vShade);
        gl_FragColor = vec4(col, a);
      }`,
  })
);
dust.frustumCulled = false;
scene.add(dust);

// --- Lights -----------------------------------------------------------------------------------
const sunLight = new THREE.DirectionalLight(0xffe7c8, 1.7);
sunLight.position.copy(SUN_DIR).multiplyScalar(80);
scene.add(sunLight);
scene.add(new THREE.HemisphereLight(0xd9a873, 0x5c3420, 0.5));

// --- Scroll -----------------------------------------------------------------------------------
const move = { progress: 0 };
const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
tl.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

function setCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const [in0, in1, out0, out1] = CAP_WINDOWS[i];
    const ain = ramp(p, in0, in1);
    const aout = ramp(p, out0, out1);
    const alpha = ain * (1 - aout);
    const dy = (1 - ain) * 26 - aout * 18;
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha < 0.01 ? 'hidden' : 'visible';
    el.style.transform = el.classList.contains('bc') ? `translate(-50%, ${dy.toFixed(1)}px)` : `translateY(${dy.toFixed(1)}px)`;
  }
}

const CAM_POS = [
  [7.6, 3.1, 10.0],
  [6.6, 3.6, 9.8],
  [6.0, 2.4, 7.8],
];
const CAM_TGT = [
  [0.3, 4.4, 0],
  [0.1, 2.3, 0],
  [-3.9, 3.3, 0],
];
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const p = move.progress;

  // Stage and rover positions
  const stageY = HOVER_Y + (STAGE_DROP_Y - HOVER_Y) * ramp(p, 0, 0.5);
  const roverHang = Math.min(stageY - 0.35, HOVER_Y - BRIDLE_LEN);
  const roverY = Math.max(0.56, roverHang + (0.56 - roverHang) * ramp(p, 0.3, 0.62));
  const swingAmp = SWING_AMPLITUDE * (1 - ramp(p, 0.42, 0.64));
  const swing = Math.sin(t * 1.15) * swingAmp;

  const fly = ramp(p, 0.72, 1);
  const flyE = fly * fly;
  stage.position.set(-FLY_DISTANCE * flyE, stageY + FLY_RISE * flyE, 0);
  stage.rotation.z = -0.8 * fly;
  rover.position.set(swing, roverY, 0);
  rover.rotation.z = -swing * 0.5;

  // Engine state
  const engine = 1 - ramp(p, 0.9, 1) * 0.4;
  plumes.forEach((plume) => {
    const len = 1.7 + Math.sin(t * 26 + plume.material.uniforms.uPhase.value) * 0.25;
    plume.scale.y = len;
    plume.material.uniforms.uTime.value = t;
    plume.material.uniforms.uGain.value = engine;
  });
  nozzleGlow.forEach((g, i) => {
    g.material.opacity = engine * (0.7 + 0.3 * Math.sin(t * 30 + i * 2));
  });

  // Cables
  const cut = ramp(p, CUT_PROGRESS - 0.015, CUT_PROGRESS + 0.01);
  const showCables = cut < 0.5;
  cables.forEach((cable, i) => {
    cable.visible = showCables;
    if (!showCables) return;
    const lp = CABLE_LOCALS[i];
    cableA.set(stage.position.x + lp[0], stage.position.y + lp[1], stage.position.z + lp[2]);
    cableB.set(rover.position.x, rover.position.y + 0.42, rover.position.z);
    cableDir.subVectors(cableB, cableA);
    const len = cableDir.length();
    cable.scale.set(1, len, 1);
    cable.position.copy(cableA).addScaledVector(cableDir, 0.5);
    cable.quaternion.setFromUnitVectors(UP, cableDir.normalize());
  });
  flash.visible = cut > 0.01 && cut < 0.99;
  if (flash.visible) {
    const pop = Math.sin(cut * Math.PI);
    flash.position.set(rover.position.x, rover.position.y + 0.45, rover.position.z);
    flash.scale.setScalar(1.1 + pop * 1.6);
    flash.material.opacity = pop;
  }

  // Dust gains
  const groundCloseness = 1 - clamp01((stage.position.y - 3.5) / 13);
  dustUniforms.uTime.value = t;
  dustUniforms.uWash.value = engine * (0.04 + 0.38 * groundCloseness);
  dustUniforms.uPuff.value = ramp(p, 0.52, 0.58) * (1 - ramp(p, 0.66, 0.8));
  dustUniforms.uStage.value.set(stage.position.x, 0, stage.position.z);
  dustUniforms.uRover.value.set(rover.position.x, 0, rover.position.z);

  const cp = keyed(p, CAM_POS);
  const ct = keyed(p, CAM_TGT);
  camPos.set(cp[0], cp[1], cp[2]);
  camTgt.set(ct[0], ct[1], ct[2]);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);

  setCaptions(p);
  readout.textContent = (stage.position.y * ALT_SCALE).toFixed(1) + ' m';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
