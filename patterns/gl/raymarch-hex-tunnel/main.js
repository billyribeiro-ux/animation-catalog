/**
 * Raymarched hexagonal tunnel.
 *
 * The bore is a honeycomb of 3D chambers: the empty space is the intersection of a
 * hexagonal tube (hexDist measures the distance to a cell edge in the hex metric) with
 * z-slabs repeated every BAND units, minus a hexagonal aperture that keeps the core open.
 * That leaves a receding stack of hexagonal frames with lit prism cells between them. The
 * cross-section is rotated by an angle that grows with depth and includes the camera's
 * travelled distance, so the whole lattice twists as you fly. Cell colour comes from
 * hashing the 3D cell id; corner seams are found by locating the nearest hexagon vertex
 * in cell space.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_SCALE = 0.6; // internal render size vs stage size (software WebGL budget)
const MAX_STEPS = 64; // raymarch steps per pixel
const SPEED = 5.5; // world units per second the camera flies forward
const TWIST = 0.05; // radians of twist per world unit along the tunnel
const WALL = 1.5; // tube wall level in hex-metric units: 0.5 per cell, so 3 cells out
const CELL = 0.6; // inverse cell scale: smaller numbers give bigger cells
const BAND = 2.3; // world units per chamber along the bore
const FRAME_T = 0.1; // frame wall thickness in world units
const APERTURE = 0.7; // hex-metric radius of the open core through the frames
const ROLL = 0.1; // radians per second of view roll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const depthEl = document.querySelector('[data-depth]');
const sectorEl = document.querySelector('[data-sector]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(2, 2) },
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
    uniform vec2 uResolution;

    const int MAX_STEPS = ${MAX_STEPS};
    const float SPEED = ${SPEED.toFixed(2)};
    const float TWIST = ${TWIST.toFixed(3)};
    const float WALL = ${WALL.toFixed(3)};
    const float CELL = ${CELL.toFixed(3)};
    const float BAND = ${BAND.toFixed(3)};
    const float FRAME_T = ${FRAME_T.toFixed(3)};
    const float APERTURE = ${APERTURE.toFixed(3)};
    const float ROLL = ${ROLL.toFixed(3)};

    mat2 rot(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    // Distance to the honeycomb cell edge in the hex metric: 0 at the cell centre,
    // 0.5 on the boundary between cells.
    float hexDist(vec2 p) {
      p = abs(p);
      float c = dot(p, normalize(vec2(1.0, 1.73)));
      return max(c, p.x);
    }

    // Local coordinates and id of the honeycomb cell containing uv.
    vec4 hexCoords(vec2 uv) {
      vec2 r = vec2(1.0, 1.73);
      vec2 h = r * 0.5;
      vec2 a = mod(uv, r) - h;
      vec2 b = mod(uv - h, r) - h;
      vec2 gv = dot(a, a) < dot(b, b) ? a : b;
      vec2 id = uv - gv;
      return vec4(gv, id);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
      float t = uTime;
      float camZ = t * SPEED;

      vec2 sway = vec2(sin(t * 0.5) * 0.45, cos(t * 0.37) * 0.45);
      vec3 ro = vec3(sway, 0.0);
      vec3 rd = normalize(vec3(uv * 0.85, 1.35));

      float dist = 0.0;
      float glow = 0.0;
      float frameHit = 0.0;
      vec3 p = ro;
      for (int i = 0; i < MAX_STEPS; i++) {
        p = ro + rd * dist;
        float z = p.z - camZ;
        vec2 xy = rot(z * TWIST + t * ROLL) * p.xy;
        float radial = WALL - hexDist(xy * CELL);
        float band = BAND * 0.5 - abs(mod(z, BAND) - BAND * 0.5) - FRAME_T;
        float aperture = APERTURE - hexDist(xy * CELL);
        // Empty space = (tube interior within the band) unioned with the open core,
        // so the field is the radial wall bound max-ed with the slab/core union.
        float d = max(radial, min(band, aperture));
        glow += 0.011 / (1.0 + dot(p.xy, p.xy) * 1.2);
        if (d < 0.004 + dist * 0.0012) {
          frameHit = min(band, aperture) < radial ? 1.0 : 0.0;
          break;
        }
        dist += d * 0.55;
        if (dist > 70.0) { dist = 70.0; break; }
      }

      // Shade the wall: prism cells, corner seams and pulsing lit panels.
      float z = p.z - camZ;
      vec2 xy = rot(z * TWIST + t * ROLL) * p.xy;
      vec4 hc = hexCoords(xy * CELL);
      vec2 gv = hc.xy;
      vec2 id = hc.zw;

      // Nearest hexagon vertex from the local cell coordinates (vertices sit at
      // 30 degrees + k * 60 degrees, radius 0.577 in the cell metric).
      float a = atan(gv.y, gv.x) - 0.5236;
      float seg = floor(a / 1.0472 + 0.5) * 1.0472 + 0.5236;
      vec2 vdir = vec2(cos(seg), sin(seg)) * 0.5774;
      float dV = length(gv - vdir);

      float pipe = smoothstep(0.075, 0.02, dV);
      float panel = smoothstep(0.13, 0.2, dV);

      float zb = floor(mod(z, BAND * 6.0) / BAND);
      float h1 = hash21(id + vec2(zb * 3.11, zb * 1.37));
      float h2 = hash21(id + 7.31);
      vec3 cyan = vec3(0.15, 0.8, 1.0);
      vec3 magenta = vec3(1.0, 0.25, 0.7);
      vec3 amber = vec3(1.0, 0.7, 0.3);
      vec3 cellCol = h2 < 0.45 ? cyan : (h2 < 0.8 ? magenta : amber);
      float lit = step(0.4, h1);
      float pulse = 0.65 + 0.35 * sin(t * 1.8 + h1 * 6.2832);

      vec3 col = vec3(0.02, 0.032, 0.055);
      col += cellCol * panel * lit * pulse * 1.0;
      col += cellCol * pipe * (1.15 + 0.35 * sin(t * 2.2 + h2 * 6.2832));

      // The receding frames: mid-tone steel so the lit cells punch through.
      vec3 frameCol = vec3(0.3, 0.55, 0.68) * (0.8 + 0.2 * sin(t * 1.3 + zb * 2.1));
      col = mix(col, frameCol, frameHit);

      // Depth fog plus the glow accumulated near the axis.
      float fog = exp(-dist * 0.045);
      col = mix(vec3(0.004, 0.008, 0.018), col, fog);
      col += vec3(0.1, 0.35, 0.6) * glow;

      col = 1.0 - exp(-col * 1.6);
      float vig = 1.0 - 0.26 * smoothstep(0.6, 1.6, length(uv));
      gl_FragColor = vec4(col * vig, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function resize() {
  const w = Math.max(2, Math.round(stage.clientWidth * RES_SCALE));
  const h = Math.max(2, Math.round(stage.clientHeight * RES_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
new ResizeObserver(resize).observe(stage);
resize();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  if (depthEl) depthEl.textContent = String(Math.round(t * SPEED * 40)).padStart(5, '0');
  if (sectorEl) sectorEl.textContent = 'S-' + String(1 + Math.floor(t / 3)).padStart(3, '0');
  renderer.render(scene, camera);
});
