/**
 * Day-to-night cycle scrubbed by scroll. Scroll progress moves the sun along a sky arc;
 * one gradient-driven sky dome, a directional sun light, hemisphere fill, fog, starfield
 * opacity, moon disc and a cabin window all key off the same sun elevation, so dawn, noon
 * and night are one continuous state. Terrain and trees are static low-poly geometry.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the sky lags behind the scroll
const DAY_LENGTH = 16.5; // hours covered by the full scroll, for the clock readout
const START_HOUR = 5.3;
const TERRAIN_SIZE = [120, 80];
const TERRAIN_SEGMENTS = [112, 72];
const TREE_COUNT = 240;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const clockEl = document.querySelector('[data-clock]');
const altEl = document.querySelector('[data-alt]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x101828, 55, 210);
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 7.2, 17.5);
camera.lookAt(0, 2, -6);

const hemi = new THREE.HemisphereLight(0xbcd6e8, 0x4a5a38, 0.9);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xfff4e0, 2.4);
scene.add(sunLight);
const moonLight = new THREE.DirectionalLight(0x8fa5d8, 0);
moonLight.position.set(-12, 18, -14);
scene.add(moonLight);

// --- Terrain ----------------------------------------------------------------------------------
function terrainHeight(x, z) {
  let h = 0;
  let a = 1.7;
  let fx = 0.05;
  let fz = 0.065;
  for (let o = 0; o < 4; o++) {
    h += a * Math.sin(x * fx + o * 2.1) * Math.cos(z * fz * (1.3 + o * 0.2) + o * 1.3);
    a *= 0.48;
    fx *= 2.05;
    fz *= 2.0;
  }
  h = h * 0.5 + 1.0;
  const d = Math.hypot(x, z + 6);
  h *= 0.25 + 0.75 * Math.min(1, d / 16);
  return Math.max(0.12, h);
}
const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE[0], TERRAIN_SIZE[1], TERRAIN_SEGMENTS[0], TERRAIN_SEGMENTS[1]);
terrainGeo.rotateX(-Math.PI / 2);
{
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i) - 10));
  }
  terrainGeo.computeVertexNormals();
}
const terrain = new THREE.Mesh(
  terrainGeo,
  new THREE.MeshStandardMaterial({ color: 0x57683f, flatShading: true, roughness: 1 })
);
terrain.position.z = -10;
scene.add(terrain);

// Pines.
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const trees = new THREE.InstancedMesh(
  new THREE.ConeGeometry(0.55, 1.7, 6),
  new THREE.MeshStandardMaterial({ color: 0x22331f, flatShading: true, roughness: 1 }),
  TREE_COUNT
);
{
  const dummy = new THREE.Object3D();
  let placed = 0;
  while (placed < TREE_COUNT) {
    const x = (random() - 0.5) * 92;
    const z = (random() - 0.5) * 62 - 12;
    const h = terrainHeight(x, z - 10);
    if (h < 0.55) continue; // keep the valley and lake shore clear
    if (Math.abs(x - 7) < 3.4 && Math.abs(z + 4) < 3) continue; // the cabin clearing
    dummy.position.set(x, h + 0.75 * (0.8 + random() * 0.6), z);
    const s = 0.8 + random() * 1.3;
    dummy.scale.set(s, s * (0.9 + random() * 0.7), s);
    dummy.rotation.y = random() * Math.PI;
    dummy.updateMatrix();
    trees.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
}
scene.add(trees);

// The cabin, with a window that lights at night.
const cabin = new THREE.Group();
const cabinY = terrainHeight(7, -14) + 0.35;
cabin.position.set(7, cabinY, -14);
const walls = new THREE.Mesh(
  new THREE.BoxGeometry(1.7, 1.05, 1.25),
  new THREE.MeshStandardMaterial({ color: 0x4a3527, roughness: 0.9 })
);
walls.position.y = 0.52;
cabin.add(walls);
const roof = new THREE.Mesh(
  new THREE.ConeGeometry(1.45, 0.85, 4),
  new THREE.MeshStandardMaterial({ color: 0x2e241c, roughness: 1, flatShading: true })
);
roof.position.y = 1.42;
roof.rotation.y = Math.PI / 4;
cabin.add(roof);
const windowMat = new THREE.MeshBasicMaterial({ color: 0xffb45c, transparent: true, opacity: 0 });
const cabinWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.34), windowMat);
cabinWindow.position.set(0, 0.55, 0.63);
cabin.add(cabinWindow);
scene.add(cabin);
const windowGlow = new THREE.PointLight(0xffb45c, 0, 9, 2);
windowGlow.position.set(7, cabinY + 0.7, -13.2);
scene.add(windowGlow);

// The lake, coloured per frame to mirror the sky.
const lakeMat = new THREE.MeshBasicMaterial({ color: 0x2a3a55 });
const lake = new THREE.Mesh(new THREE.PlaneGeometry(17, 11), lakeMat);
lake.rotation.x = -Math.PI / 2;
lake.position.set(-9, 0.45, -6);
scene.add(lake);

// --- Sky --------------------------------------------------------------------------------------
const skyMat = new THREE.ShaderMaterial({
  uniforms: { uSunDir: { value: new THREE.Vector3(0, 1, 0) } },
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
      float el = uSunDir.y;
      float dayF = smoothstep(-0.12, 0.25, el);
      float duskF = exp(-abs(el) * 7.0);
      vec3 zen = mix(vec3(0.02, 0.03, 0.08), vec3(0.32, 0.52, 0.78), dayF);
      vec3 hor = mix(vec3(0.05, 0.07, 0.13), vec3(0.72, 0.8, 0.85), dayF);
      vec3 col = mix(hor, zen, pow(clamp(d.y, 0.0, 1.0), 0.6));
      float toSun = max(dot(d, normalize(uSunDir)), 0.0);
      col += vec3(1.0, 0.45, 0.18) * duskF * toSun * 0.85;
      col += vec3(1.0, 0.85, 0.6) * pow(toSun, 90.0) * 1.5 * smoothstep(-0.05, 0.02, el);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 16), skyMat);
sky.renderOrder = -1;
scene.add(sky);

const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(7, 24),
  new THREE.MeshBasicMaterial({ color: 0xfff3d0, fog: false, transparent: true })
);
scene.add(sunDisc);
const moonMat = new THREE.MeshBasicMaterial({ color: 0xdfe6f2, fog: false, transparent: true, opacity: 0 });
const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), moonMat);
scene.add(moonDisc);

// Star field, faded in by scroll progress.
const starGeo = new THREE.BufferGeometry();
{
  const n = 3600;
  const pos = new Float32Array(n * 3);
  const size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const th = Math.acos(2 * random() - 1);
    const ph = random() * Math.PI * 2;
    pos[i * 3] = 220 * Math.sin(th) * Math.cos(ph);
    pos[i * 3 + 1] = 220 * Math.cos(th);
    pos[i * 3 + 2] = 220 * Math.sin(th) * Math.sin(ph);
    size[i] = 0.9 + random() * 1.6;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
}
const starUniforms = { uAlpha: { value: 0 }, uPointScale: { value: 1 } };
const stars = new THREE.Points(
  starGeo,
  new THREE.ShaderMaterial({
    uniforms: starUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize;
      uniform float uPointScale;
      varying float vM;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vM = fract(aSize * 7.13);
        gl_PointSize = aSize * uPointScale * 0.5 / max(1.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uAlpha;
      varying float vM;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float m = smoothstep(0.5, 0.05, length(c));
        gl_FragColor = vec4(vec3(0.82, 0.87, 1.0) * m * uAlpha * (0.5 + 0.5 * vM), m * uAlpha);
      }
    `,
  })
);
stars.frustumCulled = false;
scene.add(stars);

// --- Scroll choreography ----------------------------------------------------------------------
const state = { p: 0 };
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const sunDir = new THREE.Vector3();
const yAxis = new THREE.Vector3(0, 1, 0);

gsap.set(captions[0], { autoAlpha: 1, y: 0 });
gsap.set(captions.slice(1), { autoAlpha: 0, y: 24 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.p = self.progress;
      gsap.set(fill, { scaleX: self.progress });
      const hour = (START_HOUR + self.progress * DAY_LENGTH) % 24;
      clockEl.textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;
    },
  },
  defaults: { duration: 1, ease: 'none' },
});
timeline.to(state, { p: 1 }, 0);
const CAPTION_AT = [
  [0.0, 0.3],
  [0.36, 0.64],
  [0.72, 1.0],
];
timeline.to(captions[0], { autoAlpha: 0, y: -18, duration: 0.06, ease: 'power2.in' }, CAPTION_AT[0][1]);
CAPTION_AT.slice(1).forEach(([inAt, outAt], i) => {
  timeline
    .to(captions[i + 1], { autoAlpha: 1, y: 0, duration: 0.08, ease: 'power2.out' }, inAt)
    .to(captions[i + 1], { autoAlpha: 1, duration: outAt - inAt - 0.08 }, inAt + 0.08);
  if (i === 0) {
    timeline.to(captions[i + 1], { autoAlpha: 0, y: -18, duration: 0.06, ease: 'power2.in' }, outAt);
  }
});

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  starUniforms.uPointScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
window.addEventListener('resize', resize);
resize();

const nightHor = new THREE.Color(0.05, 0.07, 0.13);
const dayHor = new THREE.Color(0.72, 0.8, 0.85);
const fogColor = new THREE.Color();
const horizon = new THREE.Color();
const dayZen = new THREE.Color(0.32, 0.52, 0.78);
const nightZen = new THREE.Color(0.02, 0.03, 0.08);
const zen = new THREE.Color();
const sunWarm = new THREE.Color(0xff9a4a);
const sunHigh = new THREE.Color(0xfff4e0);
const sunTint = new THREE.Color();
const lakeDay = new THREE.Color(0x517ab0);
const lakeNight = new THREE.Color(0x141d33);
const lakeColor = new THREE.Color();

renderer.setAnimationLoop(() => {
  const p = state.p;
  const alt = Math.PI * (0.02 + 1.1 * p);
  const sinAlt = Math.sin(alt);
  sunDir.set(Math.cos(alt), sinAlt, -0.35).normalize().applyAxisAngle(yAxis, 0.9 - 1.8 * p);
  const dayF = smooth(-0.12, 0.25, sinAlt);
  const duskF = Math.exp(-Math.abs(sinAlt) * 7);
  const nightA = 1 - smooth(-0.2, 0.06, sinAlt);

  skyMat.uniforms.uSunDir.value.copy(sunDir);
  sunDisc.position.copy(sunDir).multiplyScalar(232);
  sunDisc.lookAt(0, 0, 0);
  sunDisc.material.opacity = smooth(-0.06, 0.0, sinAlt);
  const moonDir = sunDir.clone().multiply(-1);
  moonDir.y = Math.max(0.3, moonDir.y * 1.4);
  moonDir.normalize();
  moonDisc.position.copy(moonDir).multiplyScalar(232);
  moonDisc.lookAt(0, 0, 0);
  moonDisc.material.opacity = nightA * 0.85;
  starUniforms.uAlpha.value = nightA;

  sunLight.position.copy(sunDir).multiplyScalar(40);
  sunLight.intensity = 2.6 * dayF + 0.05;
  sunTint.copy(sunWarm).lerp(sunHigh, smooth(0.05, 0.45, sinAlt));
  sunLight.color.copy(sunTint);
  hemi.intensity = 0.25 + 0.75 * dayF;
  moonLight.intensity = nightA * 0.55;

  horizon.copy(nightHor).lerp(dayHor, dayF);
  fogColor.copy(horizon).lerp(sunTint, duskF * 0.35);
  scene.fog.color.copy(fogColor);
  zen.copy(nightZen).lerp(dayZen, dayF);
  lakeColor.copy(lakeNight).lerp(lakeDay, dayF).lerp(zen, 0.25);
  lakeMat.color.copy(lakeColor);

  windowMat.opacity = nightA;
  windowGlow.intensity = nightA * 5;

  altEl.textContent = `${sinAlt >= 0 ? '+' : ''}${((Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180) / Math.PI).toFixed(1)}°`;
  camera.position.x = Math.sin(p * Math.PI * 2) * 0.6;
  camera.lookAt(0, 2, -6);
  renderer.render(scene, camera);
});
renderer.render(scene, camera);
