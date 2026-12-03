/**
 * Caustic light thrown through a window onto a stone floor.
 *
 * The floor shader back-projects every fragment along the sun direction onto the glass
 * plane, masks the window opening and its muntin bars, and paints a warped-voronoi
 * caustic web in those glass coordinates — so the pattern is the window's shape on the
 * floor, sheared by the sun angle, and it crawls as the flow advances. A faint additive
 * shaft through the room and a dim halo around the frame sell the beam; the walls stay
 * dark so the projected patch is the only bright thing in the frame.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SUN_TO_LIGHT = new THREE.Vector3(-0.22, 1.15, -0.88).normalize(); // room toward the sun
const WIN_CENTER = new THREE.Vector3(0.35, 2.1, -3.96); // window on the back wall
const WIN_HALF = { x: 1.15, y: 0.82 }; // half-extents of the glass opening
const BAR_X = 0.05; // muntin half-widths
const BAR_Y = 0.04;
const CAUSTIC_SCALE = 1.5; // pattern frequency on the glass
const FLOW_SPEED = 0.85; // how fast the caustic web crawls
const FLOOR_PATCH_FADE = 0.09; // how quickly the patch dies away from the window
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#120e0a');

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(2.8, 2.4, 4.6);
camera.lookAt(0.2, 1.2, -2.4);

scene.add(new THREE.HemisphereLight(0x46403a, 0x17110c, 0.55));
const spill = new THREE.PointLight(0x7a6a52, 5, 12, 2);
spill.position.set(0.4, 2.3, -1.2);
scene.add(spill);

// The wall the window sits in.
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 6),
  new THREE.MeshStandardMaterial({ color: 0x1e1712, roughness: 0.95 })
);
wall.position.set(0, 3, -4.02);
scene.add(wall);

// Window frame, muntins and glowing glass.
const frameMat = new THREE.MeshStandardMaterial({ color: 0xcabfa8, roughness: 0.6 });
const frame = new THREE.Group();
frame.position.copy(WIN_CENTER);
const barTop = new THREE.Mesh(new THREE.BoxGeometry(WIN_HALF.x * 2 + 0.2, 0.12, 0.14), frameMat);
barTop.position.y = WIN_HALF.y + 0.06;
frame.add(barTop);
const barBot = barTop.clone();
barBot.position.y = -WIN_HALF.y - 0.06;
frame.add(barBot);
const barLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, WIN_HALF.y * 2 + 0.2, 0.14), frameMat);
barLeft.position.x = -WIN_HALF.x - 0.06;
frame.add(barLeft);
const barRight = barLeft.clone();
barRight.position.x = WIN_HALF.x + 0.06;
frame.add(barRight);
const muntinV = new THREE.Mesh(new THREE.BoxGeometry(0.05, WIN_HALF.y * 2, 0.1), frameMat);
frame.add(muntinV);
const muntinH = new THREE.Mesh(new THREE.BoxGeometry(WIN_HALF.x * 2, 0.04, 0.1), frameMat);
frame.add(muntinH);
scene.add(frame);

const glass = new THREE.Mesh(
  new THREE.PlaneGeometry(WIN_HALF.x * 2, WIN_HALF.y * 2),
  new THREE.MeshBasicMaterial({ color: 0xeef6ff })
);
glass.position.set(WIN_CENTER.x, WIN_CENTER.y, WIN_CENTER.z - 0.02);
scene.add(glass);

// Halo bleeding around the frame.
const haloCv = document.createElement('canvas');
haloCv.width = 256;
haloCv.height = 256;
const hctx = haloCv.getContext('2d');
const hgrad = hctx.createRadialGradient(128, 128, 20, 128, 128, 128);
hgrad.addColorStop(0, 'rgba(240, 248, 255, 0.85)');
hgrad.addColorStop(1, 'rgba(240, 248, 255, 0)');
hctx.fillStyle = hgrad;
hctx.fillRect(0, 0, 256, 256);
const halo = new THREE.Mesh(
  new THREE.PlaneGeometry(5.2, 4.4),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(haloCv), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
);
halo.position.set(WIN_CENTER.x, WIN_CENTER.y, WIN_CENTER.z - 0.06);
scene.add(halo);

// The floor that receives the caustics.
const floorUniforms = {
  uTime: { value: 0 },
  uSunDir: { value: SUN_TO_LIGHT },
  uWinCenter: { value: new THREE.Vector2(WIN_CENTER.x, WIN_CENTER.y) },
  uWinHalf: { value: new THREE.Vector2(WIN_HALF.x, WIN_HALF.y) },
  uWallZ: { value: WIN_CENTER.z },
};
// Where the window centre lands on the floor, used for the distance falloff.
const dropS = WIN_CENTER.y / SUN_TO_LIGHT.y;
floorUniforms.uPatchCenter = {
  value: new THREE.Vector2(WIN_CENTER.x - SUN_TO_LIGHT.x * dropS, WIN_CENTER.z - SUN_TO_LIGHT.z * dropS),
};
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(15, 11),
  new THREE.ShaderMaterial({
    uniforms: floorUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec2 uWinCenter;
      uniform vec2 uWinHalf;
      uniform vec2 uPatchCenter;
      uniform float uWallZ;
      varying vec3 vWorldPos;

      float vhash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(vhash(i), vhash(i + vec2(1.0, 0.0)), f.x),
          mix(vhash(i + vec2(0.0, 1.0)), vhash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float voro(vec2 q, out float second) {
        vec2 n = floor(q);
        vec2 f = fract(q);
        float f1 = 8.0;
        float f2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = vec2(vhash(n + g), vhash(n + g + 19.19));
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
          }
        }
        second = sqrt(f2);
        return sqrt(f1);
      }

      void main() {
        vec3 P = vWorldPos;
        vec3 L = normalize(uSunDir);
        float mask = 0.0;
        vec2 q = vec2(24.0);
        float s = (uWallZ - P.z) / L.z;
        if (s > 0.0) {
          vec3 Q = P + L * s;
          vec2 d = vec2(Q.x - uWinCenter.x, Q.y - uWinCenter.y);
          q = Q.xy * ${CAUSTIC_SCALE.toFixed(2)};
          float inX = smoothstep(uWinHalf.x + 0.06, uWinHalf.x - 0.06, abs(d.x));
          float inY = smoothstep(uWinHalf.y + 0.06, uWinHalf.y - 0.06, abs(d.y));
          float bars = max(smoothstep(${(BAR_X + 0.03).toFixed(3)}, 0.02, abs(d.x)), smoothstep(${(BAR_Y + 0.03).toFixed(3)}, 0.02, abs(d.y)));
          mask = clamp(inX * inY * (1.0 - bars * 0.9), 0.0, 1.0);
        }

        // Warped voronoi: the bright web lives where two cell edges nearly tie.
        float t = uTime * ${FLOW_SPEED.toFixed(2)};
        vec2 w = q;
        w += 0.42 * vec2(vnoise(q * 0.9 + t * 0.55) - 0.5, vnoise(q * 0.9 - t * 0.48 + 3.7) - 0.5);
        w += vec2(0.07 * sin(q.y * 1.8 + t * 2.0), 0.07 * cos(q.x * 1.6 - t * 1.6));
        float second;
        float firstD = voro(w, second);
        float edge = clamp((second - firstD) * 3.0, 0.0, 1.0);
        float caustic = pow(edge, 1.6) * 3.2 + pow(clamp(1.0 - second, 0.0, 1.0), 6.0) * 0.35;

        float fall = 1.0 / (1.0 + ${FLOOR_PATCH_FADE.toFixed(2)} * pow(length(P.xz - uPatchCenter), 1.7));
        float glow = mask * fall;
        vec3 stone = vec3(0.115, 0.093, 0.072) * (0.75 + 0.5 * vnoise(P.xz * 2.2));
        vec3 warmA = vec3(1.0, 0.86, 0.62);
        vec3 warmB = vec3(1.0, 0.74, 0.45);
        vec3 col = stone * 0.45;
        col += stone * 2.4 * glow * warmA;
        col += caustic * glow * warmB * 2.2;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// The faint shaft through the room: window bottom edge down to its floor projection.
const shaftGroup = new THREE.Group();
{
  const y0 = WIN_CENTER.y - WIN_HALF.y;
  const s = y0 / SUN_TO_LIGHT.y;
  const w0 = new THREE.Vector3(WIN_CENTER.x - WIN_HALF.x, y0, WIN_CENTER.z);
  const w1 = new THREE.Vector3(WIN_CENTER.x + WIN_HALF.x, y0, WIN_CENTER.z);
  const f0 = new THREE.Vector3(w0.x - SUN_TO_LIGHT.x * s, 0, w0.z - SUN_TO_LIGHT.z * s);
  const f1 = new THREE.Vector3(w1.x - SUN_TO_LIGHT.x * s, 0, w1.z - SUN_TO_LIGHT.z * s);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([w0.x, w0.y, w0.z, w1.x, w1.y, w1.z, f0.x, f0.y, f0.z, w1.x, w1.y, w1.z, f1.x, f1.y, f1.z, f0.x, f0.y, f0.z], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0], 2));
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uTime: floorUniforms.uTime },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float sideFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float shimmer = 0.8 + 0.2 * sin(vUv.x * 34.0 - uTime * 1.1);
        float alpha = 0.085 * (0.3 + 0.7 * vUv.y) * sideFade * shimmer;
        gl_FragColor = vec4(vec3(1.0, 0.88, 0.68) * alpha, alpha);
      }
    `,
  });
  shaftGroup.add(new THREE.Mesh(geo, shaftMat));
}
shaftGroup.renderOrder = 2;
scene.add(shaftGroup);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  floorUniforms.uTime.value = t;
  renderer.render(scene, camera);
});
renderer.render(scene, camera); // synchronous first frame

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
