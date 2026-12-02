/**
 * Animated Voronoi. Feature points drift inside their cells on a sine path. A two-pass
 * neighbourhood search gives the distance to the nearest point and the distance to the nearest
 * cell border in one lookup, so borders are drawn as exact lines rather than a fuzzy edge.
 * A pulse travels outward from the centre and lights the borders as it passes; a few cells
 * flash. Self-running.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 0.7; // how fast the feature points drift
const SCALE = 7.5; // cells across the width
const BORDER = 0.045; // half-width of the border line, in cell units
const PULSE_SPEED = 2.6; // radians per second for the pulse travelling through the tissue
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const culture = document.querySelector('[data-culture]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 0.9));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uSpeed: { value: SPEED },
    uScale: { value: SCALE },
    uBorder: { value: BORDER },
    uPulseSpeed: { value: PULSE_SPEED },
    uAspect: { value: window.innerWidth / window.innerHeight },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uSpeed;
    uniform float uScale;
    uniform float uBorder;
    uniform float uPulseSpeed;
    uniform float uAspect;
    varying vec2 vUv;

    vec2 hash2(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return fract(sin(p) * 43758.5453);
    }

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    // Where each cell's point sits right now.
    vec2 site(vec2 cell, float t) {
      return cell + 0.5 + 0.4 * sin(t + 6.2831 * hash2(cell));
    }

    // Returns distance to the nearest point and to the nearest border, plus that cell's id.
    vec3 voronoi(vec2 x, float t, out vec2 id) {
      vec2 base = floor(x);
      vec2 local = fract(x);
      float nearest = 8.0;
      vec2 toNearest = vec2(0.0);
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 grid = vec2(float(i), float(j));
          vec2 toSite = site(base + grid, t) - base - local;
          float far = dot(toSite, toSite);
          if (far < nearest) {
            nearest = far;
            toNearest = toSite;
            id = base + grid;
          }
        }
      }
      // Distance to the perpendicular bisector with every other point.
      float border = 8.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 grid = vec2(float(i), float(j));
          vec2 toSite = site(base + grid, t) - base - local;
          if (dot(toNearest - toSite, toNearest - toSite) > 0.00001) {
            border = min(border, dot(0.5 * (toNearest + toSite), normalize(toSite - toNearest)));
          }
        }
      }
      return vec3(sqrt(nearest), border, 0.0);
    }

    void main() {
      vec2 centred = (vUv - 0.5) * vec2(uAspect, 1.0);
      float t = uTime * uSpeed;
      vec2 id = vec2(0.0);
      vec3 cells = voronoi(centred * uScale + 0.5 * uAspect, t, id);

      // A pulse travels out from the centre and lights the borders as it passes.
      float pulse = 0.5 + 0.5 * sin(length(centred) * 11.0 - uTime * uPulseSpeed);
      float line = 1.0 - smoothstep(0.0, uBorder, cells.y);
      float tone = hash(id);
      vec3 fill = mix(vec3(0.015, 0.1, 0.085), vec3(0.05, 0.42, 0.31), tone);
      // Nucleus: a soft glow around each point.
      fill += vec3(0.3, 0.95, 0.7) * smoothstep(0.2, 0.0, cells.x) * 0.35;
      // A few cells flash out of sync with the pulse.
      float flash = step(0.94, hash(id + 7.3)) * (0.5 + 0.5 * sin(uTime * 3.0 + tone * 40.0));
      vec3 colour = fill + line * vec3(0.35, 1.0, 0.75) * (0.3 + pulse * 0.95 + flash * 0.8);
      gl_FragColor = vec4(colour, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Draw once before the load event so the canvas never shows as an empty frame.
renderer.render(scene, camera);

renderer.setAnimationLoop((time) => {
  const seconds = time / 1000;
  material.uniforms.uTime.value = seconds;
  // The readout creeps toward confluence and starts a new passage when it arrives.
  culture.textContent = `${Math.floor(84 + ((seconds * 0.7) % 16))}%`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  material.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
