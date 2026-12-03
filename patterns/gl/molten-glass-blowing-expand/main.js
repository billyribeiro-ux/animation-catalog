/**
 * Molten glass blowing, scrubbed by scroll. The vessel is one sphere whose vertices are
 * re-shaped in the vertex shader: a radius profile blends a small gather blob into a blown
 * tumbler as uInflate rises, with molten wobble, gravity sag, and a heat emissive that drains
 * from white-hot to cool as uHeat falls. Scroll progress drives both uniforms and the three
 * caption phases (gather, blow, anneal).
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the scene lags behind the scroll
const VESSEL_POS = [0.85, 0, 0]; // where the pipe and vessel stand
const GLOW_POS = [-2.6, 1.2, -3.2]; // the glory hole behind the bench
const SPIN_TOTAL = 9; // radians the glass turns over the full scroll
const CAPTION_AT = [
  [0.0, 0.22], // gather: visible from, out at
  [0.28, 0.62],
  [0.66, 1.0],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const stageWord = document.querySelector('[data-stage-word]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#100e13');
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.4, 0.75, 4.6);
camera.lookAt(0.5, -0.05, 0);

scene.add(new THREE.HemisphereLight(0x8d94a8, 0x14121a, 0.5));
const keyLight = new THREE.DirectionalLight(0x9fb8cc, 0.85);
keyLight.position.set(4, 3, 4);
scene.add(keyLight);
const heatLight = new THREE.PointLight(0xff7a30, 4, 12, 2);
heatLight.position.set(GLOW_POS[0] * 0.8, GLOW_POS[1] * 0.8, GLOW_POS[2] * 0.6);
scene.add(heatLight);

// --- Bench and room ---------------------------------------------------------------------------
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 20),
  new THREE.MeshStandardMaterial({ color: 0x17151a, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.55;
scene.add(floor);

function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const glory = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowTexture('rgba(255, 158, 66, 0.95)', 'rgba(255, 90, 20, 0)'),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
glory.position.set(...GLOW_POS);
glory.scale.setScalar(6);
scene.add(glory);

const heatPool = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowTexture('rgba(255, 140, 50, 0.7)', 'rgba(255, 90, 20, 0)'),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
heatPool.position.set(VESSEL_POS[0], -1.5, VESSEL_POS[2] + 0.2);
heatPool.scale.set(4.5, 1.4, 1);
scene.add(heatPool);

// --- Blowpipe ---------------------------------------------------------------------------------
const pipeGroup = new THREE.Group();
const pipe = new THREE.Mesh(
  new THREE.CylinderGeometry(0.05, 0.05, 3.6, 12),
  new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.45, metalness: 0.6 })
);
pipeGroup.add(pipe);
const collar = new THREE.Mesh(
  new THREE.CylinderGeometry(0.085, 0.085, 0.22, 12),
  new THREE.MeshStandardMaterial({ color: 0x8a6a3c, roughness: 0.35, metalness: 0.8 })
);
collar.position.y = -1.62;
pipeGroup.add(collar);
const tipMat = new THREE.MeshBasicMaterial({ color: 0xff8a3c });
const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), tipMat);
tip.position.y = -1.8;
pipeGroup.add(tip);
pipeGroup.position.set(VESSEL_POS[0] + 0.06, 2.55, VESSEL_POS[2]);
pipeGroup.rotation.z = 0.09;
scene.add(pipeGroup);

// --- The glass --------------------------------------------------------------------------------
const glassUniforms = {
  uInflate: { value: 0 },
  uHeat: { value: 1 },
  uPhase: { value: 0 },
  uGlow: { value: 1 },
  uGlowPos: { value: new THREE.Vector3(...GLOW_POS) },
};
const glassMat = new THREE.ShaderMaterial({
  uniforms: glassUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: `
    uniform float uInflate;
    uniform float uHeat;
    uniform float uPhase;
    varying vec3 vN;
    varying vec3 vW;
    varying float vT;
    varying float vThin;
    float profileGather(float t) {
      return 0.5 * sqrt(max(0.0, 1.0 - t * t * 1.1));
    }
    float profileVessel(float t) {
      float belly = 0.6 + 0.13 * sin(t * 3.3 - 0.7);
      float mid = mix(0.3, belly, smoothstep(0.1, 0.45, t));
      float neck = mix(mid, 0.37, smoothstep(0.66, 0.92, t));
      return neck + 0.02 * smoothstep(0.92, 1.0, t);
    }
    vec3 shapeAt(float t, float ang) {
      vec2 dd = vec2(cos(ang), sin(ang));
      float yS = (t * 2.0 - 1.0) * 0.52;
      float yV = mix(-0.95, 0.85, t);
      float y = mix(yS, yV, uInflate);
      float r = mix(profileGather(t), profileVessel(t), uInflate);
      return vec3(dd.x * r, y, dd.y * r);
    }
    void main() {
      float t = clamp(position.y * 0.5 + 0.5, 0.0, 1.0);
      float ang = atan(position.z, position.x);
      vec3 pos = shapeAt(t, ang);
      float e = 0.015;
      vec3 p1 = shapeAt(min(t + e, 1.0), ang) - pos;
      vec3 p2 = shapeAt(t, ang + e) - pos;
      vec3 nrm = normalize(cross(p1, p2));
      float wob = sin(position.x * 7.0 + uPhase) * sin(position.z * 6.0 - uPhase);
      pos += nrm * wob * 0.013 * (0.3 + 0.7 * uInflate);
      pos.y -= uHeat * 0.05 * sin(t * 3.14159);
      vThin = uInflate * (0.4 + 0.6 * sin(t * 3.14159));
      vT = t;
      vec4 w = modelMatrix * vec4(pos, 1.0);
      vW = w.xyz;
      vN = normalize(normalMatrix * nrm);
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: `
    uniform float uHeat;
    uniform float uGlow;
    uniform vec3 uGlowPos;
    varying vec3 vN;
    varying vec3 vW;
    varying float vT;
    varying float vThin;
    void main() {
      vec3 N = normalize(vN);
      vec3 V = normalize(cameraPosition - vW);
      float ndv = max(dot(N, V), 0.0);
      float fres = pow(1.0 - ndv, 2.4);
      vec3 R = reflect(-V, N);
      vec3 rf = refract(-V, N, 0.74);
      vec3 env = mix(vec3(0.05, 0.045, 0.055), vec3(0.16, 0.14, 0.15), clamp(rf.y * 0.5 + 0.5, 0.0, 1.0));
      vec3 toGlow = normalize(uGlowPos - vW);
      env += vec3(1.0, 0.45, 0.12) * pow(max(dot(rf, toGlow), 0.0), 6.0) * uGlow * 0.7;
      float s1 = pow(max(dot(R, normalize(vec3(0.5, 0.8, 0.4))), 0.0), 90.0);
      float s2 = pow(max(dot(R, normalize(vec3(-0.6, 0.3, 0.6))), 0.0), 60.0);
      vec3 hot = mix(vec3(1.0, 0.3, 0.04), vec3(1.0, 0.86, 0.55), uHeat * uHeat);
      vec3 col = env * (0.9 - uHeat * 0.35);
      col += hot * uHeat * (0.35 + 0.95 * vThin) * 1.4;
      col += fres * mix(vec3(0.55, 0.65, 0.72), vec3(1.0, 0.55, 0.25), uHeat) * 0.5;
      col += vec3(1.0, 0.98, 0.9) * (s1 * 0.9 + s2 * 0.5);
      gl_FragColor = vec4(col, 0.6 + fres * 0.38);
    }
  `,
});
const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 40), glassMat);
glass.position.set(...VESSEL_POS);
glass.renderOrder = 3;
scene.add(glass);

// --- Scroll choreography ----------------------------------------------------------------------
const state = { p: 0 };
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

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
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
      stageWord.textContent = self.progress < 0.32 ? 'GATHER' : self.progress < 0.66 ? 'BLOW' : 'ANNEAL';
    },
  },
  defaults: { duration: 1, ease: 'none' },
});
timeline.to(state, { p: 1 }, 0);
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
}
window.addEventListener('resize', resize);

const tipHot = new THREE.Color(0xff8a3c);
const tipCold = new THREE.Color(0x55606c);
const tipColor = new THREE.Color();
renderer.setAnimationLoop(() => {
  const p = state.p;
  const inflate = smooth(0.05, 0.5, p);
  const heat = 1 - smooth(0.52, 0.9, p);
  glassUniforms.uInflate.value = inflate;
  glassUniforms.uHeat.value = heat;
  glassUniforms.uPhase.value = p * 12.57;
  glassUniforms.uGlow.value = 0.25 + heat * 0.75;
  glass.rotation.y = p * SPIN_TOTAL;
  glory.material.opacity = 0.3 + heat * 0.7;
  heatPool.material.opacity = 0.15 + heat * 0.5;
  heatLight.intensity = 1 + heat * 5;
  tipColor.copy(tipCold).lerp(tipHot, heat);
  tipMat.color.copy(tipColor);
  renderer.render(scene, camera);
});
renderer.render(scene, camera);
