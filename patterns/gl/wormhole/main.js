/**
 * Wormhole: a single fullscreen shader draws the tunnel in screen space — depth from the
 * pixel radius, panels around the circumference, luminous rings racing outward. Scroll feeds
 * the tunnel's speed, twist and exposure, so the calm drift at rest becomes a streaking fall
 * by the bottom of the page. The roll runs on the wall clock, so the scene also moves on its
 * own between scroll stops.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;
const SPEED_MIN = 0.45;  // tunnel speed at the top of the page
const SPEED_MAX = 4.6;   // tunnel speed at the bottom of the page
const TWIST = 1.5;       // extra helix turns per unit depth at full speed
const ROLL = 0.28;       // radians per second the tunnel rolls, always
const RINGS = 0.9;       // ring frequency along the tunnel
const SPOKES = 7;        // panels around the circumference
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const railFill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.Camera();

const uniforms = {
  uTime: { value: 0 },
  uProgress: { value: 0 },
  uSpeed: { value: SPEED_MIN },
  uRes: { value: new THREE.Vector2(2, 2) },
  uSpokes: { value: SPOKES },
  uRings: { value: RINGS },
  uTwist: { value: TWIST },
  uRoll: { value: ROLL },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthTest: false,
  depthWrite: false,
  vertexShader: `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uProgress;
    uniform float uSpeed;
    uniform float uSpokes;
    uniform float uRings;
    uniform float uTwist;
    uniform float uRoll;
    uniform vec2 uRes;

    void main() {
      vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
      p.y += 0.0005;
      float r = max(length(p), 0.0001);
      float a = atan(p.y, p.x);

      float travel = uTime * uSpeed;
      float depth = 0.55 / r + travel;
      float ang = a + depth * (0.22 + uTwist * uProgress) + uTime * uRoll;

      float panels = 0.5 + 0.5 * sin(ang * uSpokes + sin(depth * 0.7) * 1.4);
      float ribs = 0.5 + 0.5 * sin(depth * uRings * 6.28318);
      float edge = smoothstep(0.38, 0.78, panels);
      float lines = pow(ribs, 6.0);

      vec3 deep = vec3(0.03, 0.01, 0.065);
      vec3 violet = vec3(0.58, 0.22, 0.94);
      vec3 ember = vec3(1.0, 0.6, 0.3);
      vec3 col = deep;
      col += violet * edge * (0.28 + 0.5 * lines);
      col += ember * lines * lines * 0.85;
      col += violet * 0.08 * pow(panels, 3.0);

      col *= smoothstep(0.02, 0.4, r);
      float core = exp(-r * r * 14.0);
      col += vec3(0.85, 0.65, 1.0) * core * (0.45 + 0.45 * sin(uTime * 2.2)) * (0.5 + 0.9 * uProgress);
      col *= 0.88 + 0.3 * uProgress;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const bufferSize = new THREE.Vector2();
const readSize = () => {
  renderer.getDrawingBufferSize(bufferSize);
  uniforms.uRes.value.copy(bufferSize);
};
readSize();

const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(railFill, { scaleX: self.progress });
      const speed = SPEED_MIN + (SPEED_MAX - SPEED_MIN) * self.progress;
      readout.textContent = `×${speed.toFixed(1)}`;
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop((time) => {
  uniforms.uTime.value = time / 1000;
  uniforms.uProgress.value = state.progress;
  uniforms.uSpeed.value = SPEED_MIN + (SPEED_MAX - SPEED_MIN) * state.progress;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  readSize();
});
