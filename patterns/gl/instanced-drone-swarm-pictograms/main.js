/**
 * A drone light show that advances one formation pictogram per scroll turn.
 *
 * Twelve hundred hovering light drones hold formation positions sampled from three shapes
 * drawn on an offscreen canvas (a paper plane, a heart, a star). A scrubbed ScrollTrigger
 * maps scroll progress to the formation index with dwell easing: drones leave their shape,
 * bloom out along a per-drone scatter vector mid-flight, and snap into the next pictogram,
 * one beat apart. A procedural night skyline with lit windows sits beneath them.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables --------------------------------------------------------------------------------
const DRONES = 1200; // hovering lights
const SCRUB = 1.1; // seconds the swarm lags behind the scroll
const FORM_W = 26; // world width of a pictogram
const FORM_H = 15; // world height of a pictogram
const FORM_Y = 9.5; // world height of the pictogram centre
const SCATTER = 3.4; // how far the swarm blooms out mid-flight
const STAGGER = 0.25; // share of the segment a drone can lag behind the swarm
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070f');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 7.5, 32);
camera.lookAt(0, 7.2, 0);

// Pictograms: draw each shape on a canvas and sample lit pixels as formation targets.
function sampleShape(draw, count) {
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 140;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  draw(g);
  const img = g.getImageData(0, 0, 240, 140).data;
  const lit = [];
  for (let y = 0; y < 140; y++) {
    for (let x = 0; x < 240; x++) {
      if (img[(y * 240 + x) * 4 + 3] > 128) lit.push(x, y);
    }
  }
  const n = lit.length / 2;
  const pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const k = (Math.random() * n) | 0;
    const x = ((lit[k * 2] + Math.random() - 0.5) / 240 - 0.5) * FORM_W;
    const y = FORM_Y + (0.5 - (lit[k * 2 + 1] + Math.random() - 0.5) / 140) * FORM_H;
    const z = (Math.random() - 0.5) * 1.8;
    pts[i * 3] = x;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = z;
  }
  return pts;
}
const drawPlane = (g) => {
  g.beginPath();
  g.moveTo(16, 78);
  g.lineTo(224, 22);
  g.lineTo(118, 88);
  g.lineTo(104, 122);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(16, 78);
  g.lineTo(118, 88);
  g.lineTo(196, 108);
  g.closePath();
  g.fill();
};
const drawHeart = (g) => {
  g.beginPath();
  g.moveTo(120, 116);
  g.bezierCurveTo(26, 60, 52, 10, 120, 46);
  g.bezierCurveTo(188, 10, 214, 60, 120, 116);
  g.fill();
};
const drawStar = (g) => {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 64 : 27;
    const x = 120 + Math.cos(a) * r;
    const y = 72 + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
};
const FORMS = [sampleShape(drawPlane, DRONES), sampleShape(drawHeart, DRONES), sampleShape(drawStar, DRONES)];

// Drones: one additive Points cloud with per-drone seed, tint and scatter vector.
const seed = new Float32Array(DRONES);
const tint = new Float32Array(DRONES);
const scatter = new Float32Array(DRONES * 3);
const positions = new Float32Array(DRONES * 3);
for (let i = 0; i < DRONES; i++) {
  seed[i] = Math.random();
  tint[i] = Math.random();
  let sx = Math.random() * 2 - 1;
  let sy = Math.random() * 2 - 1;
  let sz = Math.random() * 2 - 1;
  const l = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
  scatter[i * 3] = (sx / l) * (1.2 + Math.random() * 2.4);
  scatter[i * 3 + 1] = ((sy / l) * (1.2 + Math.random() * 2.4)) * 0.6;
  scatter[i * 3 + 2] = (sz / l) * (1.2 + Math.random() * 2.4);
  positions[i * 3] = FORMS[0][i * 3];
  positions[i * 3 + 1] = FORMS[0][i * 3 + 1];
  positions[i * 3 + 2] = FORMS[0][i * 3 + 2];
}
const droneGeo = new THREE.BufferGeometry();
droneGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
droneGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
droneGeo.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const droneMat = new THREE.ShaderMaterial({
  uniforms: {
    uScale: { value: 1 },
    uTime: { value: 0 },
    uMap: { value: glowTexture() },
  },
  vertexShader: /* glsl */ `
    attribute float aSeed;
    attribute float aTint;
    uniform float uScale;
    uniform float uTime;
    varying float vT;
    varying float vTw;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float tw = 0.75 + 0.25 * sin(uTime * (1.6 + aSeed * 2.2) + aSeed * 40.0);
      gl_PointSize = (0.22 + aSeed * 0.22) * tw * uScale / max(1.0, -mv.z);
      gl_Position = projectionMatrix * mv;
      vT = aTint;
      vTw = tw;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    varying float vT;
    varying float vTw;
    void main() {
      vec4 t = texture2D(uMap, gl_PointCoord);
      vec3 cool = vec3(0.5, 0.85, 1.0);
      vec3 warm = vec3(1.0, 0.8, 0.55);
      vec3 col = mix(cool, warm, step(0.88, vT)) * vTw;
      gl_FragColor = vec4(col, t.a);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const drones = new THREE.Points(droneGeo, droneMat);
drones.frustumCulled = false;
scene.add(drones);
const setScale = () => {
  // gl_PointSize = worldSize * (bufferHeight/2) / tan(fov/2) / -z.
  const base = (renderer.domElement.height * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
  droneMat.uniforms.uScale.value = base;
  if (beaconsRef) beaconsRef.material.uniforms.uScale.value = base * 0.3;
};

// Night skyline: instanced boxes with procedural lit windows.
{
  const count = 110;
  const mats = new THREE.MeshStandardMaterial({ color: 0x0b1020, roughness: 0.9, metalness: 0.1 });
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mats, count);
  const dummy = new THREE.Object3D();
  let s = 11;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < count; i++) {
    const x = (rnd() * 2 - 1) * 40;
    const z = -6 - rnd() * 14;
    const h = 1.6 + rnd() * rnd() * 9;
    dummy.position.set(x, h / 2 - 2.2, z);
    dummy.scale.set(1.4 + rnd() * 2.2, h, 1.6 + rnd() * 2);
    dummy.rotation.y = 0;
    dummy.updateMatrix();
    city.setMatrixAt(i, dummy.matrix);
  }
  scene.add(city);
}
// A few antenna beacons blinking on the tallest roofs.
let beaconsRef = null;
{
  const n = 14;
  const pos = new Float32Array(n * 3);
  const seed2 = new Float32Array(n);
  let s = 23;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (rnd() * 2 - 1) * 36;
    pos[i * 3 + 1] = 3.5 + rnd() * 6;
    pos[i * 3 + 2] = -7 - rnd() * 12;
    seed2[i] = rnd();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed2, 1));
  const beacons = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uMap: { value: glowTexture() } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uScale;
        varying float vB;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float b = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 2.1 + aSeed * 30.0), 3.0);
          gl_PointSize = 0.28 * b * uScale / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
          vB = b;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying float vB;
        void main() {
          vec4 t = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(vec3(1.0, 0.25, 0.3) * vB, t.a * vB);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  beacons.frustumCulled = false;
  scene.add(beacons);
  beaconsRef = beacons;
}

// A faint haze at street level.
const haze = new THREE.Mesh(
  new THREE.PlaneGeometry(140, 40),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        float a = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.35, 0.9, vUv.y));
        gl_FragColor = vec4(vec3(0.16, 0.28, 0.5), a * 0.2);
      }
    `,
  })
);
haze.rotation.x = -Math.PI / 2;
haze.position.y = -2.1;
scene.add(haze);

// Stars.
{
  const n = 420;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * 90;
    pos[i * 3 + 1] = 12 + Math.random() * 60;
    pos[i * 3 + 2] = -60 - Math.random() * 30;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(
    g,
    new THREE.PointsMaterial({ color: 0xaabdd8, size: 0.22, sizeAttenuation: true, transparent: true, opacity: 0.8 })
  );
  stars.frustumCulled = false;
  scene.add(stars);
}

// Scroll → formation progress, with dwell easing so each stop lands on a formed pictogram.
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `0${1 + Math.min(2, Math.round(self.progress * 2))} / 03`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold on each formation and crossfade while the swarm travels. Starting states are
// set with plain gsap.set so the first frame (scroll 0) already shows the first caption.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) {
    gsap.set(caption, { autoAlpha: 1, yPercent: 0 });
    timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, stop + 0.14);
  } else {
    gsap.set(caption, { autoAlpha: 0, yPercent: 14 });
    timeline.fromTo(
      caption,
      { autoAlpha: 0, yPercent: 14 },
      { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out', immediateRender: false },
      stop - 0.1
    );
    timeline.to(caption, { autoAlpha: 1, duration: 0.1 }, stop - 0.02);
    if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, stop + 0.14);
  }
});

// Per-frame placement: blend between formations with stagger and a mid-flight bloom.
setScale(); // after every point material exists so each gets its scale
const outX = new Float32Array(DRONES);
const outY = new Float32Array(DRONES);
const outZ = new Float32Array(DRONES);
const smooth = (x) => x * x * (3 - 2 * x);
let tNow = 0;
renderer.setAnimationLoop((ms) => {
  tNow = ms / 1000;
  droneMat.uniforms.uTime.value = tNow;
  if (beaconsRef) beaconsRef.material.uniforms.uTime.value = tNow;

  const f = move.progress * 2; // 0..2 across three formations
  const seg = Math.min(1, Math.floor(f));
  const local = f - seg;
  const from = FORMS[seg];
  const to = FORMS[Math.min(2, seg + 1)];
  for (let i = 0; i < DRONES; i++) {
    const delay = seed[i] * STAGGER;
    const e = smooth(THREE.MathUtils.clamp((local - delay) / (1 - STAGGER), 0, 1));
    const bloom = Math.sin(e * Math.PI);
    const bob = Math.sin(tNow * 1.2 + seed[i] * 40) * 0.08;
    outX[i] = from[i * 3] + (to[i * 3] - from[i * 3]) * e + scatter[i * 3] * bloom;
    outY[i] = from[i * 3 + 1] + (to[i * 3 + 1] - from[i * 3 + 1]) * e + scatter[i * 3 + 1] * bloom + bob;
    outZ[i] = from[i * 3 + 2] + (to[i * 3 + 2] - from[i * 3 + 2]) * e + scatter[i * 3 + 2] * bloom;
    positions[i * 3] = outX[i];
    positions[i * 3 + 1] = outY[i];
    positions[i * 3 + 2] = outZ[i];
  }
  droneGeo.attributes.position.needsUpdate = true;

  renderer.render(scene, camera);
});
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setScale();
});
