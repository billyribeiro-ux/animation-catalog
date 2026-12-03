/**
 * Cybernetic Circuit Board.
 *
 * A tilted Three.js plane shaded by a procedural GLSL PCB generator. Multi-scale orthogonal
 * bus lines, chamfered elbows, IC pads, and plated annular vias are synthesized mathematically
 * while luminous data pulses race along active channels with subtle overhead metallic sheen.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BOARD_SCALE = 1.65; // density of circuit cells across the board
const PULSE_SPEED = 2.1; // speed of luminous data packets along traces
const PAN_SPEED = 0.58; // gentle camera glide speed across the circuit plane
const CAMERA_TILT_X = -0.62; // oblique board pitch in radians
const PULSE_INTENSITY = 1.65; // brightness multiplier for traveling data packets
const COPPER_SHEEN = 0.65; // specular highlight strength on etched metal traces
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const addrEl = document.querySelector('[data-addr]');
const rateEl = document.querySelector('[data-rate]');
const clkEl = document.querySelector('[data-clk]');
const viasEl = document.querySelector('[data-vias]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#040b0c');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 7.6, 8.8);
camera.lookAt(0, 0, -1.2);

const uniforms = {
  uTime: { value: 0 },
  uScale: { value: BOARD_SCALE },
  uPulseSpeed: { value: PULSE_SPEED },
  uPanSpeed: { value: PAN_SPEED },
  uPulseIntensity: { value: PULSE_INTENSITY },
  uCopperSheen: { value: COPPER_SHEEN },
  uLightPos: { value: new THREE.Vector3(3.0, 6.5, 4.0) },
};

const boardGeo = new THREE.PlaneGeometry(42, 34, 1, 1);
boardGeo.rotateX(-Math.PI / 2);

const boardMesh = new THREE.Mesh(
  boardGeo,
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vBoardCoord;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vBoardCoord = position.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uScale;
      uniform float uPulseSpeed;
      uniform float uPanSpeed;
      uniform float uPulseIntensity;
      uniform float uCopperSheen;
      uniform vec3 uLightPos;

      varying vec3 vWorldPos;
      varying vec2 vBoardCoord;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      // Distance from point p to segment a-b
      float segDist(vec2 p, vec2 a, vec2 b) {
        vec2 pa = p - a;
        vec2 ba = b - a;
        float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
        return length(pa - ba * h);
      }

      // Evaluates one procedural circuit layer: returns vec4(traceMask, viaMask, pulseEnergy, hueMix)
      vec4 circuitLayer(vec2 coord, float t, float layerSeed) {
        vec2 id = floor(coord);
        vec2 gv = fract(coord) - 0.5;
        float r0 = hash21(id + layerSeed);
        float r1 = hash21(id * 1.7 + layerSeed + 13.7);
        float r2 = hash21(id * 2.3 + layerSeed + 41.2);

        // Build orthogonal + 45-degree chamfered trace inside each cell
        float d = 10.0;
        float pathParam = 0.0;

        if (r0 < 0.34) {
          // Horizontal bus with parallel sub-trace
          float yOff = (r1 > 0.5 ? 0.18 : -0.18);
          float d1 = abs(gv.y - yOff);
          float d2 = abs(gv.y + yOff * 0.55);
          d = min(d1, d2);
          pathParam = gv.x + 0.5;
        } else if (r0 < 0.68) {
          // Vertical bus with parallel sub-trace
          float xOff = (r1 > 0.5 ? 0.18 : -0.18);
          float d1 = abs(gv.x - xOff);
          float d2 = abs(gv.x + xOff * 0.55);
          d = min(d1, d2);
          pathParam = gv.y + 0.5;
        } else {
          // 90-degree elbow with 45-degree chamfer corner
          vec2 sg = vec2(r1 > 0.5 ? 1.0 : -1.0, r2 > 0.5 ? 1.0 : -1.0);
          vec2 p = gv * sg;
          float dA = segDist(p, vec2(-0.5, 0.16), vec2(-0.08, 0.16));
          float dB = segDist(p, vec2(-0.08, 0.16), vec2(0.16, -0.08));
          float dC = segDist(p, vec2(0.16, -0.08), vec2(0.16, -0.5));
          d = min(dA, min(dB, dC));
          pathParam = clamp((p.x + 0.5 - p.y) * 0.55, 0.0, 1.0);
        }

        // Sharp anti-aliased copper trace width
        float aa = max(fwidth(d), 0.008);
        float traceW = 0.042;
        float trace = 1.0 - smoothstep(traceW - aa, traceW + aa, d);

        // Plated via pads at selected junctions
        vec2 viaPos = vec2(
          (r1 > 0.5 ? 0.18 : -0.18) * (r0 >= 0.34 ? 1.0 : 0.0),
          (r2 > 0.5 ? 0.18 : -0.18) * (r0 < 0.34 ? 1.0 : 0.0)
        );
        float vd = length(gv - viaPos);
        float hasVia = step(0.42, r2);
        float viaOuter = (1.0 - smoothstep(0.115 - aa, 0.115 + aa, vd)) * hasVia;
        float viaHole = (1.0 - smoothstep(0.052 - aa, 0.052 + aa, vd)) * hasVia;
        float viaRing = max(viaOuter - viaHole, 0.0);

        // Occasional rectangular IC chip pad cluster
        float hasChip = step(0.84, r1);
        vec2 cd = abs(gv) - vec2(0.22, 0.14);
        float chipBox = length(max(cd, 0.0)) + min(max(cd.x, cd.y), 0.0);
        float chipMask = (1.0 - smoothstep(-aa, aa, chipBox)) * hasChip;
        float chipEdge = (1.0 - smoothstep(0.018, 0.036, abs(chipBox))) * hasChip;

        // Traveling luminous data packets along active orthogonal rows/columns
        float laneId = (r0 < 0.34) ? id.y : id.x;
        float laneRnd = hash21(vec2(laneId, layerSeed + 9.3));
        float dirSign = laneRnd > 0.5 ? 1.0 : -1.0;
        float speed = uPulseSpeed * (0.65 + laneRnd * 0.85);
        float trackPos = (r0 < 0.34) ? coord.x : coord.y;
        float waveCoord = fract((trackPos * 0.18 - t * speed * 0.18 * dirSign) + laneRnd * 7.0);

        // Crisp comet-tail packet profile
        float packet = smoothstep(0.74, 0.985, waveCoord) * smoothstep(1.0, 0.985, waveCoord);
        float tail = pow(smoothstep(0.45, 0.985, waveCoord), 3.0) * 0.48;
        float energy = (packet * 1.45 + tail) * (trace + viaRing * 1.25);

        // Periodic via beacon blink
        float viaPulse = pow(0.5 + 0.5 * sin(t * 3.8 + r1 * 24.0), 5.0) * viaRing * 0.85;
        energy += viaPulse + chipEdge * (0.35 + 0.45 * pow(0.5 + 0.5 * sin(t * 2.5 + r0 * 18.0), 3.0));

        float metal = clamp(trace + viaRing + chipEdge * 0.9, 0.0, 1.0) * (1.0 - viaHole);
        float amberMix = step(0.76, laneRnd);

        return vec4(metal, clamp(chipMask + viaHole, 0.0, 1.0), energy, amberMix);
      }

      void main() {
        vec2 pan = vec2(uTime * uPanSpeed * 0.45, -uTime * uPanSpeed);
        vec2 p = (vBoardCoord + pan) * uScale;

        // Layer 1: Primary coarse power/data buses
        vec4 L1 = circuitLayer(p * 0.55, uTime, 1.7);
        // Layer 2: Dense fine signal traces
        vec4 L2 = circuitLayer(p * 1.25 + vec2(3.4, -1.8), uTime * 1.15, 19.4);

        // Matte dark teal-slate PCB substrate with subtle fiberglass cross-weave
        float weave = (sin(p.x * 28.0) * sin(p.y * 28.0)) * 0.5 + 0.5;
        vec3 substrate = vec3(0.018, 0.048, 0.052) + vec3(0.005, 0.012, 0.013) * weave;

        // Subtle underlying trace relief
        vec3 darkCopper = vec3(0.065, 0.175, 0.165);
        vec3 goldCopper = vec3(0.32, 0.27, 0.14);

        // Lighting for realistic metallic copper sheen across the board
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uLightPos - vWorldPos);
        vec3 N = vec3(0.0, 1.0, 0.0);
        float spec = pow(max(dot(N, normalize(L + V)), 0.0), 36.0) * uCopperSheen;

        float fineTrace = L2.x * (1.0 - L1.y * 0.85);
        float mainTrace = L1.x;

        vec3 col = substrate;
        col = mix(col, darkCopper * (1.0 + spec * 1.4), fineTrace * 0.72);
        col = mix(col, mix(darkCopper * 1.35, goldCopper, 0.35) * (1.0 + spec * 2.2), mainTrace);

        // Dark silkscreen chip package body
        col = mix(col, vec3(0.012, 0.022, 0.026), L1.y * 0.65);

        // Luminous racing data packets (electric cyan + high-priority amber lanes)
        vec3 cyanPulse = vec3(0.18, 0.98, 0.84);
        vec3 amberPulse = vec3(1.0, 0.68, 0.22);

        vec3 glow1 = mix(cyanPulse, amberPulse, L1.w) * L1.z * uPulseIntensity;
        vec3 glow2 = mix(vec3(0.12, 0.78, 0.96), amberPulse, L2.w) * L2.z * uPulseIntensity * 0.72;
        col += glow1 + glow2;

        // Crisp white-hot core on peak packets
        float peak = smoothstep(1.1, 2.2, L1.z + L2.z * 0.7);
        col += vec3(0.92, 1.0, 0.98) * peak * 0.75;

        // Atmospheric depth fade into dark obsidian at far board edges
        float dist = length(cameraPosition - vWorldPos);
        float fade = smoothstep(8.5, 25.5, dist);
        col = mix(col, vec3(0.015, 0.042, 0.046), fade);

        // Filmic curve
        col = col / (col + vec3(0.85)) * 1.28;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
boardMesh.rotation.z = 0.08;
scene.add(boardMesh);

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
});

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

const startTime = performance.now();

function renderAt(now) {
  const t = (now - startTime) * 0.001 + 2.0;
  uniforms.uTime.value = t;

  pointer.x += (pointer.tx - pointer.x) * 0.06;
  pointer.y += (pointer.ty - pointer.y) * 0.06;

  // Subtle architectural camera sweep and moving overhead specular light
  camera.position.set(
    Math.sin(t * 0.35) * 0.9 + pointer.x * 1.2,
    7.4 + Math.cos(t * 0.45) * 0.35 - pointer.y * 0.5,
    8.6 + Math.sin(t * 0.25) * 0.5
  );
  camera.lookAt(pointer.x * 0.8, 0, -1.6 + CAMERA_TILT_X);

  uniforms.uLightPos.value.set(
    Math.cos(t * 0.65) * 5.5,
    6.2,
    Math.sin(t * 0.65) * 4.5
  );

  const hex = (0x4f00 + (Math.floor(t * 48) % 0x0fff)).toString(16).toUpperCase().padStart(4, '0');
  const rate = (46.2 + Math.sin(t * 2.1) * 4.4).toFixed(1);
  const clk = (4.18 + Math.cos(t * 1.4) * 0.08).toFixed(2);
  const lit = 112 + Math.round(Math.sin(t * 2.8) * 34);
  addrEl.textContent = `BUS 0x${hex}`;
  rateEl.textContent = `${rate} GB/S`;
  clkEl.textContent = `${clk} GHZ`;
  viasEl.textContent = `${lit} / 256`;

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
