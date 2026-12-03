/**
 * Neon Grid Synthwave Sun.
 *
 * A Three.js retro-futurist landscape combining a segmented glowing sun shader, a starry
 * twilight gradient sky, and a scrolling perspective terrain plane with screen-space
 * anti-aliased neon grid lines flanking a central vector highway.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SCROLL_SPEED = 14.0; // forward world units per second along the grid
const GRID_SPACING = 2.4; // size of each neon floor tile
const MOUNTAIN_HEIGHT = 11.5; // peak elevation of flanking wireframe ridges
const CORRIDOR_WIDTH = 10.5; // half-width of the flat central highway
const SUN_RADIUS = 19.5; // visual radius of the retro segmented sun
const SCANLINE_SPEED = 0.75; // upward drift speed of the sun's horizontal cutouts
const CAMERA_SWAY = 2.6; // lateral camera drift amplitude
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const velEl = document.querySelector('[data-vel]');
const distEl = document.querySelector('[data-dist]');
const sectorEl = document.querySelector('[data-sector]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 260);
camera.position.set(0, 4.2, 18);

// 1. Twilight sky backdrop with subtle stars and horizon glow
const skyUniforms = {
  uTime: { value: 0 },
};

const skyMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(340, 170),
  new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        float y = clamp(vUv.y, 0.0, 1.0);
        vec3 zenith = vec3(0.032, 0.014, 0.095);
        vec3 mid = vec3(0.145, 0.032, 0.245);
        vec3 horizon = vec3(0.62, 0.11, 0.36);

        vec3 col = mix(horizon, mid, smoothstep(0.32, 0.62, y));
        col = mix(col, zenith, smoothstep(0.55, 0.96, y));

        // Central sunset haze glow behind the sun
        vec2 sunPos = vec2(0.5, 0.44);
        float d = length((vUv - sunPos) * vec2(1.45, 1.0));
        col += vec3(1.0, 0.28, 0.56) * exp(-d * 4.4) * 0.62;
        col += vec3(1.0, 0.68, 0.24) * exp(-d * 8.5) * 0.48;

        // Crisp twinkling stars in the upper sky
        vec2 grid = floor(vUv * vec2(160.0, 90.0));
        vec2 local = fract(vUv * vec2(160.0, 90.0)) - 0.5;
        float rnd = hash21(grid);
        if (rnd > 0.982 && y > 0.52) {
          float twinkle = 0.6 + 0.4 * sin(uTime * 3.0 + rnd * 120.0);
          float star = smoothstep(0.28, 0.0, length(local)) * twinkle * smoothstep(0.52, 0.72, y);
          col += mix(vec3(0.7, 0.92, 1.0), vec3(1.0, 0.72, 0.9), fract(rnd * 27.3)) * star;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
skyMesh.position.set(0, 32, -135);
scene.add(skyMesh);

// 2. Glowing segmented retro-futurist sun
const sunUniforms = {
  uTime: { value: 0 },
  uScanSpeed: { value: SCANLINE_SPEED },
};

const sunMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(SUN_RADIUS * 2.5, SUN_RADIUS * 2.5),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: sunUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uScanSpeed;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.5;
        float r = length(p);

        // Outer neon corona halo
        float halo = exp(-max(r - 0.88, 0.0) * 3.8) * 0.55;
        vec3 haloCol = mix(vec3(1.0, 0.22, 0.58), vec3(1.0, 0.62, 0.18), smoothstep(-0.6, 0.8, p.y));

        // Disc mask
        float disc = 1.0 - smoothstep(0.975, 1.0, r);

        // Gradient from lemon-gold crown to hot magenta base
        float gy = clamp(p.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 topCol = vec3(1.0, 0.95, 0.52);
        vec3 midCol = vec3(1.0, 0.45, 0.18);
        vec3 botCol = vec3(0.95, 0.08, 0.52);
        vec3 sunCol = mix(botCol, midCol, smoothstep(0.05, 0.56, gy));
        sunCol = mix(sunCol, topCol, smoothstep(0.52, 0.96, gy));

        // Animated horizontal synthwave cutouts on the lower 62% of the disc
        float sliceMask = 1.0;
        if (p.y < 0.18) {
          float depth = clamp((0.18 - p.y) / 1.18, 0.0, 1.0);
          float phase = fract(depth * 7.5 - uTime * uScanSpeed);
          float gapWidth = mix(0.08, 0.58, pow(depth, 1.25));
          sliceMask = smoothstep(gapWidth - 0.04, gapWidth + 0.04, phase);
        }

        // Clip cleanly at the horizon line
        float aboveHorizon = smoothstep(-0.62, -0.58, p.y);
        float alpha = clamp(halo * aboveHorizon + disc * sliceMask * aboveHorizon, 0.0, 1.0);
        vec3 finalCol = mix(haloCol, sunCol * 1.18, disc * sliceMask);

        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  })
);
sunMesh.position.set(0, 15.5, -124);
scene.add(sunMesh);

// 3. Scrolling perspective wireframe grid + flanking mountain ridges
const gridUniforms = {
  uTime: { value: 0 },
  uSpeed: { value: SCROLL_SPEED },
  uGridSpacing: { value: GRID_SPACING },
  uMountainHeight: { value: MOUNTAIN_HEIGHT },
  uCorridorWidth: { value: CORRIDOR_WIDTH },
};

const terrainGeo = new THREE.PlaneGeometry(150, 150, 110, 110);
terrainGeo.rotateX(-Math.PI / 2);

const terrainMesh = new THREE.Mesh(
  terrainGeo,
  new THREE.ShaderMaterial({
    uniforms: gridUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uMountainHeight;
      uniform float uCorridorWidth;

      varying vec3 vWorldPos;
      varying vec2 vScrollPos;
      varying float vElev;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 pos = position;
        // World coordinate scrolled smoothly in Z
        vec2 sp = vec2(pos.x, pos.z - uTime * uSpeed);

        float edgeDist = smoothstep(uCorridorWidth, uCorridorWidth + 14.0, abs(pos.x));
        float ridgeA = abs(vnoise(sp * 0.055) - 0.5) * 2.0;
        float ridgeB = vnoise(sp * 0.14 + vec2(4.2, 1.7));
        float height = (pow(1.0 - ridgeA, 1.8) * 0.72 + ridgeB * 0.48) * uMountainHeight * edgeDist;

        // Taper mountains near the very far horizon so the sun sits cleanly above
        float farTaper = 1.0 - smoothstep(-95.0, -120.0, pos.z);
        pos.y += height * farTaper;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vScrollPos = sp;
        vElev = pos.y;

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uGridSpacing;
      uniform float uCorridorWidth;
      uniform float uTime;

      varying vec3 vWorldPos;
      varying vec2 vScrollPos;
      varying float vElev;

      void main() {
        // Screen-space anti-aliased grid lines via fwidth
        vec2 coord = vScrollPos / uGridSpacing;
        vec2 deriv = max(fwidth(coord), vec2(0.0001));
        vec2 grid = abs(fract(coord - 0.5) - 0.5) / deriv;
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);

        // Glowing soft bloom halo around each grid line
        vec2 haloCoord = abs(fract(coord - 0.5) - 0.5);
        float glow = exp(-min(haloCoord.x, haloCoord.y) * 14.0);

        // Dark glossy midnight ground with faint sun reflection along central highway
        vec3 baseCol = vec3(0.032, 0.012, 0.075);
        float highwayRefl = exp(-abs(vWorldPos.x) * 0.13) * smoothstep(22.0, -85.0, vWorldPos.z);
        baseCol += vec3(0.45, 0.12, 0.24) * highwayRefl * 0.42;

        // Cyan neon lines on the flat road, electric magenta-violet lines on mountain slopes
        float mountainFactor = smoothstep(0.35, 3.8, vElev);
        vec3 roadNeon = vec3(0.16, 0.94, 1.0);
        vec3 ridgeNeon = vec3(1.0, 0.18, 0.68);
        vec3 lineCol = mix(roadNeon, ridgeNeon, mountainFactor);

        // Pulsing center lane highlight
        float centerLane = 1.0 - smoothstep(0.08, 0.22, abs(vWorldPos.x));
        vec3 col = baseCol;
        col += lineCol * (line * 1.35 + glow * 0.34);
        col += vec3(1.0, 0.82, 0.38) * centerLane * (0.45 + 0.2 * sin(vScrollPos.y * 0.45)) * 0.55;

        // Distance fade into magenta-violet horizon haze
        float dist = length(cameraPosition - vWorldPos);
        float fog = smoothstep(42.0, 134.0, dist);
        vec3 hazeCol = vec3(0.42, 0.08, 0.28);
        col = mix(col, hazeCol, fog);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
terrainMesh.position.set(0, 0, -52);
scene.add(terrainMesh);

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
  const t = (now - startTime) * 0.001 + 1.5;
  skyUniforms.uTime.value = t;
  sunUniforms.uTime.value = t;
  gridUniforms.uTime.value = t;

  pointer.x += (pointer.tx - pointer.x) * 0.06;
  pointer.y += (pointer.ty - pointer.y) * 0.06;

  const sway = Math.sin(t * 0.52) * CAMERA_SWAY + pointer.x * 2.0;
  camera.position.set(sway, 4.1 + Math.sin(t * 0.9) * 0.28 - pointer.y * 0.6, 18);
  camera.lookAt(sway * 0.35, 5.4, -75);

  const km = (12.4 + t * 0.68).toFixed(1).padStart(6, '0');
  const vel = Math.round(244 + Math.sin(t * 1.2) * 8);
  const sector = String(4 + (Math.floor(t * 0.4) % 5)).padStart(2, '0');
  distEl.textContent = `${km} KM`;
  velEl.textContent = `${vel} KM/H`;
  sectorEl.textContent = `SECTOR ${sector} · SYNC`;

  renderer.render(scene, camera);
}

renderAt(performance.now());

function frame(now) {
  renderAt(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
