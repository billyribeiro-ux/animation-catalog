/**
 * Scroll-scrubbed lunar descent. One scrubbed timeline owns everything: camera altitude and
 * range are lerped between a high wide shot and a low close one, three captions crossfade on
 * the same 0-1 scale, and two shader-driven dust sheets drift at different depths so the
 * descent reads in parallax. The surface is displaced plane geometry (fbm plus crater bowls
 * and rims); the lander casts a synthetic elongated shadow pointing away from the sun.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the descent lags behind the scroll
const CAMERA_START = [30, 47, 98]; // high wide: x, altitude, z
const CAMERA_END = [5.8, 4.6, 17]; // low close, just before contact
const TARGET_START = [0, 2, 0];
const TARGET_END = [0, 1.6, 0];
const FOV_KEYS = [58, 46];
const DUST_NEAR = 8000; // close sheet, inside the descent corridor
const DUST_FAR = 6000; // far sheet, out to the horizon
const CRATER_COUNT = 60;
const STAR_COUNT = 2400;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const altEl = document.querySelector('[data-alt]');
const rangeEl = document.querySelector('[data-range]');
const fill = document.querySelector('[data-fill]');

// Deterministic noise so the terrain is identical on every load.
let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const hash2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vnoise2 = (x, y) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};
const fbm2 = (x, y) => {
  let s = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < 4; i++) {
    s += amp * vnoise2(x * f, y * f);
    f *= 2.03;
    amp *= 0.5;
  }
  return s;
};

const craters = [];
for (let i = 0; i < CRATER_COUNT; i++) {
  const ang = rnd() * TAU;
  const dist = 14 + rnd() * 230; // keep the pad itself clear
  craters.push({
    x: Math.cos(ang) * dist,
    z: Math.sin(ang) * dist,
    r: 4 + rnd() * 22,
  });
}
const heightAt = (x, z) => {
  let h = (fbm2(x * 0.012, z * 0.012) - 0.5) * 6 + (fbm2(x * 0.05, z * 0.05) - 0.5) * 1.2;
  for (const c of craters) {
    const d = Math.hypot(x - c.x, z - c.z);
    const r = c.r;
    if (d < r) h -= r * 0.16 * (1 - (d / r) * (d / r));
    const rim = Math.exp(-(((d - r) / (r * 0.22)) ** 2));
    h += r * 0.05 * rim;
  }
  return h;
};

// Renderer / scene / camera ---------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060b');
scene.fog = new THREE.Fog('#05060b', 140, 420);

const camera = new THREE.PerspectiveCamera(FOV_KEYS[0], window.innerWidth / window.innerHeight, 0.5, 1600);

const sunDir = new THREE.Vector3(60, 50, 30).normalize();
const sunLight = new THREE.DirectionalLight(0xfff2e0, 2.4);
sunLight.position.copy(sunDir).multiplyScalar(100);
scene.add(sunLight);
scene.add(new THREE.HemisphereLight(0x363c4a, 0x101116, 0.5));

// Cratered surface -------------------------------------------------------------------------
{
  const size = 700;
  const segs = 180;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightAt(x, z));
    const shade = 0.52 + fbm2(x * 0.03 + 31, z * 0.03 + 7) * 0.2;
    colors[i * 3] = shade * 1.02;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade * 1.04;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const surface = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.97, metalness: 0.02 })
  );
  scene.add(surface);

  // Scattered rocks near the pad.
  const rockGeo = new THREE.DodecahedronGeometry(0.5, 0);
  const rocks = new THREE.InstancedMesh(
    rockGeo,
    new THREE.MeshStandardMaterial({ color: 0x87868b, roughness: 1 }),
    70
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 70; i++) {
    const ang = rnd() * TAU;
    const dist = 6 + rnd() * 80;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    dummy.position.set(x, heightAt(x, z) - 0.1, z);
    dummy.rotation.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
    dummy.scale.setScalar(0.25 + rnd() * 0.9);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  scene.add(rocks);
}

// The lander and its long synthetic shadow --------------------------------------------------
const lander = new THREE.Group();
{
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9992e, metalness: 0.75, roughness: 0.32 });
  const grey = new THREE.MeshStandardMaterial({ color: 0xb9bcc4, metalness: 0.4, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3c3f46, metalness: 0.3, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.35, 1.1, 8), gold);
  body.position.y = 1.35;
  lander.add(body);
  const cabin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.55, 8), grey);
  cabin.position.y = 2.15;
  lander.add(cabin);
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.5, 12, 1, true), dark);
  nozzle.position.y = 0.55;
  lander.add(nozzle);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), grey);
    leg.position.set(Math.cos(a) * 1.35, 0.75, Math.sin(a) * 1.35);
    leg.rotation.z = Math.cos(a) * 0.42;
    leg.rotation.x = -Math.sin(a) * 0.42;
    lander.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.12, 10), dark);
    foot.position.set(Math.cos(a) * 1.75, 0.06, Math.sin(a) * 1.75);
    lander.add(foot);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5), grey);
  mast.position.set(-0.3, 2.95, 0);
  lander.add(mast);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 6, 0, TAU, 0, Math.PI / 2.6), grey);
  dish.position.set(-0.3, 3.5, 0);
  dish.rotation.x = 0.8;
  lander.add(dish);
  lander.position.set(0, heightAt(0, 0), 0);
  scene.add(lander);

  // Elongated blob shadow: radial alpha quad scaled and rotated away from the sun.
  const shadowMaterial = new THREE.ShaderMaterial({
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
        vec2 p = vUv - 0.5;
        float d = length(p * vec2(1.0, 2.2));
        float a = (1.0 - smoothstep(0.08, 0.42, d)) * 0.62;
        gl_FragColor = vec4(0.01, 0.012, 0.02, a);
      }
    `,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  const away = new THREE.Vector2(-sunDir.x, -sunDir.z).normalize();
  shadow.rotation.z = Math.atan2(-away.y, away.x);
  shadow.scale.set(9, 3.4, 1);
  shadow.position.set(0, heightAt(0, 0) + 0.05, 0);
  shadow.renderOrder = 1;
  scene.add(shadow);
}

// Earth in the black sky ---------------------------------------------------------------------
{
  const earthMaterial = new THREE.ShaderMaterial({
    uniforms: { uLightDir: { value: sunDir } },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vPosO;
      varying vec3 vPosW;
      void main() {
        vPosO = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLightDir;
      varying vec3 vNormalW;
      varying vec3 vPosO;
      varying vec3 vPosW;
      float hashf(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float vnoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hashf(i), hashf(i + vec3(1.0, 0.0, 0.0)), f.x),
              mix(hashf(i + vec3(0.0, 1.0, 0.0)), hashf(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
          mix(mix(hashf(i + vec3(0.0, 0.0, 1.0)), hashf(i + vec3(1.0, 0.0, 1.0)), f.x),
              mix(hashf(i + vec3(0.0, 1.0, 1.0)), hashf(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
          f.z);
      }
      float fbm3(vec3 p) {
        float s = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          s += a * vnoise(p);
          p = p * 2.03 + 17.3;
          a *= 0.5;
        }
        return s;
      }
      void main() {
        vec3 n = normalize(vNormalW);
        float l = dot(n, normalize(uLightDir));
        float day = smoothstep(-0.12, 0.28, l);
        float landM = smoothstep(0.52, 0.57, fbm3(vPosO * 1.35));
        vec3 ocean = mix(vec3(0.05, 0.18, 0.42), vec3(0.08, 0.3, 0.55), fbm3(vPosO * 2.6));
        vec3 terra = mix(vec3(0.16, 0.34, 0.16), vec3(0.42, 0.38, 0.22), fbm3(vPosO * 3.1 + 5.0));
        vec3 surf = mix(ocean, terra, landM);
        float cloud = smoothstep(0.55, 0.75, fbm3(vPosO * 2.2 + vec3(13.1)));
        surf = mix(surf, vec3(0.92), cloud * 0.85);
        vec3 col = mix(vec3(0.015, 0.03, 0.06), surf, day);
        float fres = pow(1.0 - clamp(dot(n, normalize(cameraPosition - vPosW)), 0.0, 1.0), 2.0);
        col += vec3(0.25, 0.5, 0.9) * fres * (0.25 + 0.55 * day);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(3.2, 48, 32), earthMaterial);
  earth.position.set(-130, 95, -190);
  scene.add(earth);
}

// Stars ---------------------------------------------------------------------------------------
{
  const positions = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = 500 + rnd() * 120;
    const theta = rnd() * TAU;
    const phi = Math.acos(rnd() * 1.8 - 0.8);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) * 0.6;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)),
    new THREE.PointsMaterial({
      size: 1.4,
      sizeAttenuation: false,
      color: 0xe8ecf4,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      fog: false,
    })
  );
  scene.add(stars);
}

// Two parallax dust sheets ---------------------------------------------------------------------
function dustSheet(count, radiusMin, radiusMax, yMax, size, alpha) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const ang = rnd() * TAU;
    const dist = radiusMin + rnd() * (radiusMax - radiusMin);
    positions[i * 3] = Math.cos(ang) * dist;
    positions[i * 3 + 1] = Math.pow(rnd(), 1.5) * yMax + 0.4;
    positions[i * 3 + 2] = Math.sin(ang) * dist;
    seeds[i * 3] = rnd();
    seeds[i * 3 + 1] = rnd();
    seeds[i * 3 + 2] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: size },
      uAlpha: { value: alpha },
      uColor: { value: new THREE.Color('#cbc6bf') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSize;
      attribute vec3 aSeed;
      varying float vA;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.13 * (0.4 + aSeed.x) + aSeed.y * 6.283) * 1.8;
        p.y += sin(uTime * 0.11 * (0.4 + aSeed.y) + aSeed.z * 6.283) * 0.7;
        p.z += cos(uTime * 0.12 * (0.4 + aSeed.z) + aSeed.x * 6.283) * 1.8;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(uSize * (160.0 / -mv.z), 1.0, 5.0);
        vA = smoothstep(150.0, 24.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.12, d) * vA * uAlpha;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, material);
  scene.add(points);
  return material;
}
const dustNear = dustSheet(DUST_NEAR, 8, 70, 13, 1.5, 0.4);
const dustFar = dustSheet(DUST_FAR, 60, 260, 24, 2.0, 0.22);

// Scroll choreography ---------------------------------------------------------------------------
const move = { progress: 0 };
const from = new THREE.Vector3(...CAMERA_START);
const to = new THREE.Vector3(...CAMERA_END);
const lookFrom = new THREE.Vector3(...TARGET_START);
const lookTo = new THREE.Vector3(...TARGET_END);
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  const appear = first ? 0 : stop - 0.16;
  const hold = last ? 1 : stop + 0.16;
  if (first) {
    gsap.set(caption, { autoAlpha: 1 });
    timeline.to(caption, { autoAlpha: 0, yPercent: -8, duration: 0.1, ease: 'power2.in' }, 0.12);
  } else {
    timeline.fromTo(
      caption,
      { autoAlpha: 0, yPercent: 10 },
      { autoAlpha: 1, yPercent: 0, duration: 0.1, ease: 'power2.out' },
      appear
    );
    if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -8, duration: 0.1, ease: 'power2.in' }, hold);
  }
});

// Dwell easing: hold near each caption stop, travel in between.
const dwell = (p) => {
  const scaled = p * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  dustNear.uniforms.uTime.value = t;
  dustFar.uniforms.uTime.value = t;
  const e = dwell(move.progress);
  camPos.lerpVectors(from, to, e);
  camTarget.lerpVectors(lookFrom, lookTo, e);
  camPos.x += Math.sin(t * 0.22) * 0.55;
  camera.position.copy(camPos);
  camera.lookAt(camTarget);
  camera.fov = FOV_KEYS[0] + (FOV_KEYS[1] - FOV_KEYS[0]) * e;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);

  const alt = from.y + (to.y - from.y) * move.progress;
  const h0 = Math.hypot(from.x, from.z);
  const h1 = Math.hypot(to.x, to.z);
  const range = h0 + (h1 - h0) * move.progress;
  altEl.textContent = `${alt.toFixed(1)} M`;
  rangeEl.textContent = `RNG ${range.toFixed(0)} M`;
});

renderer.render(scene, camera); // synchronous first frame

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
