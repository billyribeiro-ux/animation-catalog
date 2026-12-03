/**
 * Overlapping animated concentric shader rings rendered with derivative anti-aliasing on warm
 * alabaster gallery paper, generating crisp hypnotic optical moire interference fringes.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RING_FREQ = 23.0; // concentric ring spatial frequency per half-viewport
const LINE_DUTY = 0.44; // stroke fill ratio of each concentric ring band
const ORBIT_SPEED = 0.72; // coupled emitter orbital angular speed
const PHASE_SPEED = 1.65; // outward radial phase propagation velocity
const ORBIT_RADIUS = 0.34; // maximum separation radius of the overlapping ring centers
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const sepOut = document.querySelector('[data-sep]');
const phaseOut = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uTime: { value: 0 },
  uFreq: { value: RING_FREQ },
  uDuty: { value: LINE_DUTY },
  uPhaseSpeed: { value: PHASE_SPEED },
  uCenterA: { value: new THREE.Vector2(-0.1, 0.05) },
  uCenterB: { value: new THREE.Vector2(0.28, -0.04) },
  uCenterC: { value: new THREE.Vector2(0.12, 0.22) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uFreq;
    uniform float uDuty;
    uniform float uPhaseSpeed;
    uniform vec2 uCenterA;
    uniform vec2 uCenterB;
    uniform vec2 uCenterC;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 41.3);
      return fract(p.x * p.y);
    }

    // Crisp fwidth-antialiased concentric grating centered at c.
    float ringGrating(vec2 p, vec2 c, float freq, float phase, float duty) {
      float d = length(p - c);
      float coord = d * freq - phase;
      float f = abs(fract(coord) - 0.5);
      float w = max(fwidth(coord) * 0.85, 0.012);
      float stroke = 1.0 - smoothstep(duty * 0.5 - w, duty * 0.5 + w, f);
      // Soft radial attenuation keeps focus centered inside the exhibition frame.
      float env = 1.0 - smoothstep(1.05, 1.78, d);
      return stroke * env;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
      // Offset focal composition gently right of left-aligned editorial copy.
      vec2 p = uv - vec2(0.16, 0.02);

      float phA = uTime * uPhaseSpeed;
      float phB = -uTime * uPhaseSpeed * 0.72;
      float phC = uTime * uPhaseSpeed * 0.45 + 0.35;

      float rA = ringGrating(p, uCenterA, uFreq, phA, uDuty);
      float rB = ringGrating(p, uCenterB, uFreq * 1.04, phB, uDuty * 0.96);
      float rC = ringGrating(p, uCenterC, uFreq * 0.95, phC, uDuty * 0.88);

      // Warm gallery alabaster paper base with fine archival stock grain.
      float grain = (hash21(floor(gl_FragCoord.xy * 0.5)) - 0.5) * 0.024;
      vec3 paper = vec3(0.953, 0.937, 0.906) + grain;

      // Subtractive silkscreen ink pigments: archival charcoal, ultramarine, and vermilion.
      vec3 inkCharcoal = vec3(0.08, 0.09, 0.12);
      vec3 inkCobalt = vec3(0.09, 0.25, 0.84);
      vec3 inkVermilion = vec3(0.84, 0.25, 0.13);

      vec3 col = paper;
      col = mix(col, inkCharcoal, rA * 0.88);
      col = mix(col, mix(inkCobalt, inkCharcoal * 0.65, rA), rB * 0.82);
      col = mix(col, mix(inkVermilion, inkCharcoal * 0.45, max(rA, rB)), rC * 0.64);

      // Highlight constructive triple-node intersections subtly for extra optical depth.
      float triple = rA * rB * rC;
      col = mix(col, vec3(0.04, 0.05, 0.08), triple * 0.75);

      // Clean subtle emitter center pips so the orbital geometry reads at a glance.
      float dotA = 1.0 - smoothstep(0.008, 0.014, length(p - uCenterA));
      float dotB = 1.0 - smoothstep(0.008, 0.014, length(p - uCenterB));
      float dotC = 1.0 - smoothstep(0.008, 0.014, length(p - uCenterC));
      col = mix(col, inkCharcoal, dotA);
      col = mix(col, inkCobalt, dotB);
      col = mix(col, inkVermilion, dotC);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

let ptrX = 0;
let ptrY = 0;
window.addEventListener('pointermove', (e) => {
  ptrX = (e.clientX / window.innerWidth - 0.5) * 0.35;
  ptrY = -(e.clientY / window.innerHeight - 0.5) * 0.35;
});

const startTime = performance.now();
let smX = 0;
let smY = 0;

function renderAt(elapsed) {
  smX += (ptrX - smX) * 0.06;
  smY += (ptrY - smY) * 0.06;

  const t = elapsed * ORBIT_SPEED + 0.4;
  const ax = Math.cos(t) * ORBIT_RADIUS * 0.92;
  const ay = Math.sin(t * 1.15) * ORBIT_RADIUS * 0.62;

  const bx = -Math.cos(t * 0.88 + 0.7) * ORBIT_RADIUS + smX;
  const by = -Math.sin(t * 0.74 + 0.4) * ORBIT_RADIUS * 0.78 + smY;

  const cx = Math.sin(t * 1.32 - 0.5) * ORBIT_RADIUS * 0.76;
  const cy = Math.cos(t * 0.94 + 1.1) * ORBIT_RADIUS * 0.85;

  uniforms.uTime.value = elapsed;
  uniforms.uCenterA.value.set(ax, ay);
  uniforms.uCenterB.value.set(bx, by);
  uniforms.uCenterC.value.set(cx, cy);

  const sep = Math.hypot(bx - ax, by - ay);
  sepOut.textContent = `${sep.toFixed(2)} λ`;
  phaseOut.textContent = `${((elapsed * PHASE_SPEED) % 2).toFixed(2)} π`;

  renderer.render(scene, camera);
}

renderAt(0);

function animate(now) {
  renderAt((now - startTime) * 0.001);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  renderer.setSize(w, h);
  uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});
