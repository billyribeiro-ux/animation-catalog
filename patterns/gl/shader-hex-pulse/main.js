/**
 * Hexagonal pulse grid.
 *
 * Every pixel finds its nearest cell on a hexagonal lattice and its distance to that cell's
 * edge. Three wandering emitters send ring waves across the lattice, measured cell to cell, and
 * as a crest passes through a cell it swells an inner hexagon and brightens its border.
 * Self-running.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 1; // overall speed multiplier
const SCALE = 13; // cells per viewport height
const WAVELENGTH = 5.2; // cells between successive crests of a ring
const REACH = 16; // cells a ring travels before it fades
const BASE = 0x07110f; // ground colour
const LINE = 0x1f5a50; // resting cell borders
const HOT = 0xc9f65a; // a crest passing through a cell
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const frequency = document.querySelector('[data-frequency]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// The shader is art-directed in display space, so colours are passed as raw components.
const colour = (hex) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uSpeed: { value: SPEED },
  uScale: { value: SCALE },
  uWavelength: { value: WAVELENGTH },
  uReach: { value: REACH },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uBase: { value: colour(BASE) },
  uLine: { value: colour(LINE) },
  uHot: { value: colour(HOT) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthWrite: false,
  depthTest: false,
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
    uniform float uWavelength;
    uniform float uReach;
    uniform float uAspect;
    uniform vec3 uBase;
    uniform vec3 uLine;
    uniform vec3 uHot;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    // Nearest cell on a hexagonal lattice of unit spacing: xy its centre, zw the offset to it.
    vec4 hexCell(vec2 p) {
      vec2 row = vec2(1.0, 1.7320508);
      vec2 a = mod(p, row) - 0.5 * row;
      vec2 b = mod(p - 0.5 * row, row) - 0.5 * row;
      vec2 g = dot(a, a) < dot(b, b) ? a : b;
      return vec4(p - g, g);
    }

    // Distance to the edge of the unit cell, positive inside it. A pointy-topped hexagon is the
    // intersection of three strips, so the nearest strip edge is the cell edge.
    float hexEdge(vec2 g) {
      float slanted = 0.5 * abs(g.x) + 0.8660254 * abs(g.y);
      return min(0.5 - abs(g.x), 0.5 - slanted);
    }

    // Ring waves from three wandering emitters, measured in cells.
    float pulse(vec2 cell, float t) {
      float energy = 0.0;
      for (int i = 0; i < 3; i++) {
        float f = float(i);
        vec2 centre = vec2(0.5 + 0.46 * sin(t * 0.37 + f * 2.1), 0.5 + 0.4 * cos(t * 0.29 + f * 1.3));
        float d = length(cell - centre * vec2(uAspect, 1.0) * uScale);
        float crest = 0.5 + 0.5 * sin(d * 6.2831853 / uWavelength - t * 3.4 + f * 2.0);
        energy += pow(crest, 7.0) * (1.0 - smoothstep(0.0, uReach, d));
      }
      return energy;
    }

    void main() {
      vec2 p = vUv * vec2(uAspect, 1.0) * uScale;
      vec4 cell = hexCell(p);
      float edge = hexEdge(cell.zw);
      // Each cell answers a little differently, so the rings break up as they travel.
      float energy = pulse(cell.xy, uTime * uSpeed) * (0.7 + 0.6 * hash(cell.xy + 7.0));
      float glow = clamp(energy, 0.0, 1.0);

      float line = 1.0 - smoothstep(0.012, 0.04, edge);
      float size = 0.44 * glow;
      float core = 1.0 - smoothstep(size - 0.012, size, edge);
      float idle = 1.0 - smoothstep(0.03, 0.05, edge);

      vec3 colour = uBase;
      colour = mix(colour, uLine * (0.5 + 1.1 * glow), line);
      colour = mix(colour, uHot, core * (0.2 + 0.8 * glow));
      colour = mix(colour, uHot * 0.35, idle * (1.0 - glow));
      colour += uHot * 0.07 * glow * (1.0 - line);

      float vignette = 1.0 - smoothstep(0.25, 0.95, length((vUv - 0.5) * vec2(uAspect, 1.0)));
      gl_FragColor = vec4(colour * (0.55 + 0.45 * vignette), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Draw once before the load event so the canvas never shows as an empty frame.
renderer.render(scene, camera);

renderer.setAnimationLoop((time) => {
  const seconds = time / 1000;
  uniforms.uTime.value = seconds;
  // The frequency readout wobbles with the grid's own rhythm.
  frequency.textContent = (50 + 0.04 * Math.sin(seconds * 1.7) + 0.02 * Math.sin(seconds * 4.3)).toFixed(2) + ' Hz';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
