/**
 * Dust devils over a Martian plain. Each devil is ~4,500 GPU particles whose entire life —
 * rise, taper, lean, wobble — is computed in the vertex shader from a per-particle seed, so
 * the only per-frame CPU work is one lissajous wander position per devil. A bright helical
 * streak pattern and a dark churned skirt make each vortex read as a solid twisting column;
 * every column breathes in height so the silhouette is never still. The plain is a displaced,
 * vertex-coloured mesh fading into a butterscotch-to-rust sky dome whose horizon colour
 * exactly matches the fog, so the seam disappears.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLES_PER_DEVIL = 4500;
const HEIGHT_PULSE = 0.16; // how much each column breathes in height
const FOG_NEAR = 55;
const FOG_FAR = 240;
const FOG_COLOR = '#e9b483';
const DEVILS = [
  { base: [12, 4], radius: 5.2, height: 32, spin: 3.1, lean: 4.5, wander: { ax: 8, az: 6, wx: 0.07, wz: 0.055, px: 0.0, pz: 1.7 } },
  { base: [-16, -6], radius: 4.2, height: 24, spin: 2.7, lean: -4.0, wander: { ax: 11, az: 8, wx: 0.062, wz: 0.05, px: 2.1, pz: 0.4 } },
  { base: [28, -30], radius: 7.0, height: 36, spin: 2.1, lean: 6.5, wander: { ax: 12, az: 8, wx: 0.045, wz: 0.038, px: 4.2, pz: 2.8 } },
];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const devilEl = document.querySelector('[data-devil]');
const diamEl = document.querySelector('[data-diam]');
const heightEl = document.querySelector('[data-height]');
const dirEl = document.querySelector('[data-dir]');

let seed = 23;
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
const heightAt = (x, z) => (fbm2(x * 0.02, z * 0.02) - 0.5) * 5 + (fbm2(x * 0.08 + 7, z * 0.08 + 3) - 0.5) * 1.4;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 900);

const sunDir = new THREE.Vector3(90, 70, 30).normalize();
const dirLight = new THREE.DirectionalLight(0xffdfae, 2.0);
dirLight.position.copy(sunDir).multiplyScalar(120);
scene.add(dirLight);
scene.add(new THREE.HemisphereLight(0xe9b483, 0x6e3520, 0.85));

// Sky dome: butterscotch horizon into a deep rust zenith, plus a sun bloom. The horizon stop
// equals the fog colour exactly.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(420, 32, 16),
  new THREE.ShaderMaterial({
    uniforms: { uSunDir: { value: sunDir } },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.05, 1.0);
        vec3 col = mix(vec3(0.914, 0.706, 0.514), vec3(0.478, 0.278, 0.157), smoothstep(0.03, 0.6, h));
        float sun = pow(max(dot(d, normalize(uSunDir)), 0.0), 30.0);
        col += vec3(1.0, 0.9, 0.72) * sun * 0.65;
        gl_FragColor = vec4(vec3(col), 1.0);
      }
    `,
  })
);
scene.add(sky);

// The plain: displaced dunes with vertex colour variation, deep enough for pale dust to pop.
{
  const geo = new THREE.PlaneGeometry(520, 520, 110, 110);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const warm = new THREE.Color('#b96a42');
  const rust = new THREE.Color('#8f4626');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightAt(x, z));
    const m = fbm2(x * 0.03 + 51, z * 0.03 + 11);
    tmp.copy(rust).lerp(warm, Math.min(1, Math.max(0, m * 1.4 - 0.2)));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
}

// Distant mesas, washed out by fog into silhouettes.
{
  const mesaMaterial = new THREE.MeshStandardMaterial({ color: 0x6e3922, roughness: 1 });
  for (let i = 0; i < 6; i++) {
    const w = 26 + rnd() * 60;
    const h = 10 + rnd() * 22;
    const mesa = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * (0.5 + rnd() * 0.5)), mesaMaterial);
    mesa.position.set(-220 + i * 80 + rnd() * 40, h * 0.32, -150 - rnd() * 90);
    mesa.rotation.y = rnd() * TAU;
    scene.add(mesa);
  }
}

// A dust devil: one Points cloud whose motion lives entirely in the vertex shader.
function makeDevil(config) {
  const count = PARTICLES_PER_DEVIL;
  const positions = new Float32Array(count * 3); // required draw source; displaced in shader
  const aAngle = new Float32Array(count);
  const aRad = new Float32Array(count);
  const aH = new Float32Array(count);
  const aSpeed = new Float32Array(count);
  const aSize = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    aAngle[i] = rnd() * TAU;
    aRad[i] = rnd();
    aH[i] = rnd();
    aSpeed[i] = 0.6 + rnd() * 0.8;
    aSize[i] = 0.6 + rnd() * 0.9;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new THREE.BufferAttribute(aAngle, 1));
  geo.setAttribute('aRad', new THREE.BufferAttribute(aRad, 1));
  geo.setAttribute('aH', new THREE.BufferAttribute(aH, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3(config.base[0], 0, config.base[1]) },
      uRadius: { value: config.radius },
      uHeight: { value: config.height },
      uPulse: { value: 1 },
      uSpin: { value: config.spin },
      uLean: { value: config.lean },
      uFogColor: { value: new THREE.Color(FOG_COLOR) },
      uFogNear: { value: FOG_NEAR },
      uFogFar: { value: FOG_FAR },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCenter;
      uniform float uRadius;
      uniform float uHeight;
      uniform float uPulse;
      uniform float uSpin;
      uniform float uLean;
      attribute float aAngle;
      attribute float aRad;
      attribute float aH;
      attribute float aSpeed;
      attribute float aSize;
      varying float vH;
      varying float vShade;
      varying float vStreak;
      varying float vDist;
      void main() {
        float h = fract(aH + uTime * 0.13 * aSpeed);
        float taper = 0.62 + 0.5 * pow(h, 1.4);
        float skirt = smoothstep(0.10, 0.0, h);
        float rr = uRadius * taper * (0.55 + 0.75 * aRad);
        rr *= 1.0 + skirt * 0.9;
        rr *= 1.0 + 0.10 * sin(uTime * 2.3 + aAngle * 4.0 + h * 9.0);
        float ang = aAngle + uTime * uSpin * (1.5 - 0.7 * h) * aSpeed;
        vec3 p = vec3(cos(ang) * rr, h * uHeight * uPulse, sin(ang) * rr);
        p.x += h * h * uLean;
        p.x += sin(uTime * 0.4 + aAngle * 2.0) * 0.3 * h;
        p += uCenter;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(aSize * (250.0 / -mv.z), 1.0, 30.0);
        vH = h;
        vShade = aRad;
        vStreak = 0.5 + 0.5 * sin(ang * 3.0 + h * 14.0 - uTime * 2.2);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      varying float vH;
      varying float vShade;
      varying float vStreak;
      varying float vDist;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.12, d) * 0.52;
        a *= smoothstep(1.0, 0.72, vH) * smoothstep(0.0, 0.06, vH);
        a *= 0.60 + 0.40 * vStreak;
        vec3 col = mix(vec3(0.80, 0.62, 0.44), vec3(0.99, 0.93, 0.78), vShade);
        col = mix(vec3(0.55, 0.32, 0.19), col, smoothstep(0.0, 0.10, vH));
        col += vec3(0.14, 0.12, 0.08) * vStreak;
        float fogF = smoothstep(uFogNear, uFogFar, vDist);
        col = mix(col, uFogColor, fogF);
        gl_FragColor = vec4(col, a * (1.0 - fogF * 0.55));
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  scene.add(points);
  return material;
}
const devilMaterials = DEVILS.map(makeDevil);

const cameraBase = new THREE.Vector3(0, 6.5, 36);
const cameraLook = new THREE.Vector3(-2, 11, -8);
const tmpCenter = new THREE.Vector3();

renderer.render(scene, camera); // one synchronous frame before the loop starts

const DIRS = ['NE', 'ESE', 'WNW', 'NNE', 'SE', 'SW'];

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  DEVILS.forEach((devil, i) => {
    const w = devil.wander;
    const cx = devil.base[0] + Math.sin(t * w.wx + w.px) * w.ax;
    const cz = devil.base[1] + Math.sin(t * w.wz + w.pz) * w.az;
    tmpCenter.set(cx, heightAt(cx, cz) + 0.4, cz);
    devilMaterials[i].uniforms.uTime.value = t;
    devilMaterials[i].uniforms.uCenter.value.copy(tmpCenter);
    devilMaterials[i].uniforms.uPulse.value = 1 + HEIGHT_PULSE * Math.sin(t * 0.6 + i * 2.1);
  });
  camera.position.set(
    cameraBase.x + Math.sin(t * 0.05) * 1.2,
    cameraBase.y + Math.sin(t * 0.04) * 0.4,
    cameraBase.z
  );
  camera.lookAt(cameraLook);
  renderer.render(scene, camera);

  const slot = Math.floor(t / 2.8) % DEVILS.length;
  const devil = DEVILS[slot];
  devilEl.textContent = `DEVIL 0${slot + 1}`;
  diamEl.textContent = `${Math.round(devil.radius * 2)} M`;
  heightEl.textContent = `${Math.round(devil.height)} M`;
  dirEl.textContent = DIRS[Math.floor(t / 5) % DIRS.length];
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
