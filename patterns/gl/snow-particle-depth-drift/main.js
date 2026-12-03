/**
 * Snow with depth-based size and blur. Twelve thousand points fall as a pure function of
 * time (wrap in Y, personal sway, a shared gust field computed on the CPU and pushed in as a
 * uniform). Near particles render crisp and small-radiused; distance swells their point size
 * and dissolves their edge into a gaussian falloff — cheap bokeh without any post pass.
 * A lit treeline, a cabin window and matched fog give the column a world to fall through.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 12000; // flakes
const SPAN_Y = 30; // vertical wrap span
const FALL_MIN = 0.8; // slowest fall, units/s
const FALL_MAX = 2.4; // fastest fall
const GUST_STRENGTH = 1.5; // how far the gust field pushes flakes
const NEAR_BLUR = 6; // distance where blur starts
const FAR_BLUR = 46; // distance where blur is fully soft
const FOG_RATE = 0.02;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const windEl = document.querySelector('[data-wind]');
const meter = document.querySelector('[data-meter]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#141c2b');
scene.fog = new THREE.FogExp2(0x141c2b, FOG_RATE);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);

// Ground, treeline, cabin.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 320),
  new THREE.MeshStandardMaterial({ color: 0x5d6d88, roughness: 0.95, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

let seed = 77;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const trees = new THREE.InstancedMesh(
  new THREE.ConeGeometry(1.3, 6, 7),
  new THREE.MeshStandardMaterial({ color: 0x17202e, roughness: 1 }),
  64
);
const dummy = new THREE.Object3D();
for (let i = 0; i < 64; i++) {
  const x = -46 + i * 1.45 + (rnd() - 0.5) * 3;
  const z = -27 - Math.abs(x) * 0.35 - rnd() * 12;
  dummy.position.set(x, 3 * (0.6 + rnd() * 0.9), z);
  dummy.scale.set(0.7 + rnd() * 0.8, 0.6 + rnd() * 0.9, 0.7 + rnd() * 0.8);
  dummy.rotation.y = rnd() * Math.PI;
  dummy.updateMatrix();
  trees.setMatrixAt(i, dummy.matrix);
}
scene.add(trees);

const cabin = new THREE.Mesh(
  new THREE.BoxGeometry(3.4, 2.3, 2.6),
  new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.9 })
);
cabin.position.set(8, 1.15, -26);
scene.add(cabin);
const window_ = new THREE.Mesh(
  new THREE.PlaneGeometry(0.9, 0.75),
  new THREE.MeshBasicMaterial({ color: 0xffb45c })
);
window_.position.set(8, 1.2, -24.68);
scene.add(window_);
const hearth = new THREE.PointLight(0xffa054, 4, 9, 2);
hearth.position.set(8, 1.3, -24);
scene.add(hearth);

scene.add(new THREE.HemisphereLight(0x2c3a55, 0x0c1016, 0.75));
const moon = new THREE.DirectionalLight(0x8fa6cc, 0.5);
moon.position.set(-10, 14, -6);
scene.add(moon);

// Snow: positions spawn the field; aSeed (speed, phase, size, tone) and aGust (sway) per flake.
const pos = new Float32Array(COUNT * 3);
const aSeed = new Float32Array(COUNT * 4);
const aGust = new Float32Array(COUNT * 4);
for (let i = 0; i < COUNT; i++) {
  pos[i * 3 + 0] = (rnd() - 0.5) * 90;
  pos[i * 3 + 1] = rnd() * SPAN_Y;
  pos[i * 3 + 2] = -48 + rnd() * 46;
  aSeed[i * 4 + 0] = FALL_MIN + rnd() * (FALL_MAX - FALL_MIN);
  aSeed[i * 4 + 1] = rnd();
  aSeed[i * 4 + 2] = 0.7 + rnd() * 2.6;
  aSeed[i * 4 + 3] = 0.55 + rnd() * 0.45;
  aGust[i * 4 + 0] = 0.25 + rnd() * 0.9;
  aGust[i * 4 + 1] = 0.25 + rnd() * 0.85;
  aGust[i * 4 + 2] = 0.4 + rnd() * 1.3;
  aGust[i * 4 + 3] = aSeed[i * 4 + 3];
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4));
snowGeo.setAttribute('aGust', new THREE.BufferAttribute(aGust, 4));

const snowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uTime: { value: 0 },
    uGust: { value: 0 },
    uGustDir: { value: new THREE.Vector2(1, 0) },
  },
  vertexShader: /* glsl */ `
    attribute vec4 aSeed;
    attribute vec4 aGust;
    uniform float uTime;
    uniform float uGust;
    uniform vec2 uGustDir;
    varying float vSoft;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      p.y = mod(p.y - uTime * aSeed.x, ${SPAN_Y.toFixed(1)});
      float heightT = p.y / ${SPAN_Y.toFixed(1)};
      p.x += sin(uTime * aGust.x + aSeed.y * 6.2831) * aGust.y;
      p.z += cos(uTime * aGust.x * 0.8 + aSeed.y * 4.1) * aGust.y * 0.6;
      float push = uGust * aGust.z * (0.3 + 1.1 * heightT);
      p.x += uGustDir.x * push;
      p.z += uGustDir.y * push;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = -mv.z;
      gl_PointSize = min(aSeed.z * (95.0 / max(dist, 3.0)), 20.0);
      vSoft = smoothstep(${NEAR_BLUR.toFixed(1)}, ${FAR_BLUR.toFixed(1)}, dist);
      vAlpha = aGust.w * smoothstep(0.0, 2.4, p.y) * smoothstep(${SPAN_Y.toFixed(1)}, ${SPAN_Y.toFixed(1)} - 3.0, p.y);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vSoft;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float crisp = smoothstep(1.0, 0.55, d);
      float soft = exp(-d * d * 3.2);
      float a = mix(crisp, soft, vSoft) * vAlpha * mix(1.0, 0.55, vSoft);
      if (a < 0.004) discard;
      gl_FragColor = vec4(vec3(0.93, 0.96, 1.0), a);
    }
  `,
});
const snow = new THREE.Points(snowGeo, snowMat);
snow.frustumCulled = false;
scene.add(snow);

// The gust field lives on the CPU so the DOM meter and the shader share one value.
const gustAt = (t) =>
  0.45 + 0.4 * Math.sin(t * 0.31) * Math.sin(t * 0.13 + 1.7) + 0.35 * Math.sin(t * 0.53 + 0.6);

function frame(now) {
  const t = now / 1000;
  const gust = Math.max(0, gustAt(t));
  const dir = 0.6 + Math.sin(t * 0.07) * 0.5;
  snowMat.uniforms.uTime.value = t;
  snowMat.uniforms.uGust.value = gust * GUST_STRENGTH;
  snowMat.uniforms.uGustDir.value.set(Math.cos(dir), Math.sin(dir) * 0.35);
  hearth.intensity = 3.6 + Math.sin(t * 7.3) * 0.25 + Math.sin(t * 2.1) * 0.3;
  camera.position.set(Math.sin(t * 0.045) * 0.8, 3.2 + Math.sin(t * 0.06) * 0.15, 13);
  camera.lookAt(0, 5.2, -12);
  const wind = 2 + gust * 6;
  windEl.textContent = `${wind.toFixed(1)} m/s`;
  meter.style.transform = `scaleX(${(gust * 0.92).toFixed(3)})`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

snowMat.uniforms.uTime.value = 0.001;
renderer.render(scene, camera); // first frame synchronously
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
