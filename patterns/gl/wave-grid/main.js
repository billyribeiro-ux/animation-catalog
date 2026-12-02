/**
 * Wave grid. An instanced field of columns shares one vertex shader. Each column reads its
 * height from the same field: two swells crossing the floor, a ring breathing out of the
 * centre, and the rings the pointer drops as it moves. The shader also differentiates the
 * field for the top face, so crests catch the light, and colours every column along a ramp
 * from ink in the troughs to coral on the crests. The CPU only raycasts the pointer onto the
 * floor and keeps a small ring buffer of recent drops.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 80; // columns across the floor
const ROWS = 30; // rows from the viewer toward the horizon
const PITCH = 0.62; // world units between column centres
const FOOTPRINT = 0.5; // column width, in world units
const RIPPLES = 12; // pointer rings remembered at once
const RING_SPEED = 6.5; // world units per second a pointer ring travels
const RING_LIFE = 3.4; // seconds before a pointer ring has faded
const RING_HEIGHT = 1.4; // crest height of a fresh pointer ring, in world units
const DROP_DISTANCE = 1.3; // world units the pointer must travel to drop the next ring
const SWELL = 0.24; // height of the ambient swells, in world units
const REST = 0.5; // column height where the field is at zero
const PARALLAX = 0.8; // how far the camera slides with the pointer, in world units
const FOV = 40; // vertical field of view, in degrees
const CAMERA = [0, 9, 14];
const LOOK_AT = [0, 0, -4];
const BONE = '#efe9df'; // page colour the far rows dissolve into
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const pointerReadout = document.querySelector('[data-pointer]');
const ringReadout = document.querySelector('[data-rings]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BONE);
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(...CAMERA);
camera.lookAt(...LOOK_AT);

// One unit box, instanced: the shader places, scales and lights every column from aGrid alone.
const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const geometry = new THREE.InstancedBufferGeometry();
geometry.index = unit.index;
geometry.setAttribute('position', unit.getAttribute('position'));
geometry.setAttribute('normal', unit.getAttribute('normal'));
const cells = new Float32Array(COLS * ROWS * 2);
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    cells.set([(col - (COLS - 1) / 2) * PITCH, (row - (ROWS - 1) / 2) * PITCH], (row * COLS + col) * 2);
  }
}
geometry.setAttribute('aGrid', new THREE.InstancedBufferAttribute(cells, 2));
geometry.instanceCount = COLS * ROWS;

// Pointer rings live in a ring buffer: x, z, when it was dropped, and its strength.
const rings = Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0));
let head = 0;
let now = 0;

const uniforms = {
  uTime: { value: 0 },
  uRipples: { value: rings },
  uLow: { value: new THREE.Color('#1b2230') },
  uMid: { value: new THREE.Color('#2f6b8a') },
  uHigh: { value: new THREE.Color('#ff6a3d') },
  uBone: { value: new THREE.Color(BONE) },
};

const field = new THREE.Mesh(
  geometry,
  new THREE.ShaderMaterial({
    uniforms,
    defines: { RIPPLES, RING_SPEED, RING_LIFE, RING_HEIGHT, SWELL, REST, FOOTPRINT, PITCH },
    vertexShader: /* glsl */ `
      attribute vec2 aGrid;
      uniform float uTime;
      uniform vec4 uRipples[RIPPLES];
      varying float vHeight;
      varying vec3 vNormal;
      varying float vDepth;

      // The height field every column samples at its own centre.
      float field(vec2 p) {
        float h = REST + SWELL * sin(p.x * 0.5 + uTime * 0.8) * cos(p.y * 0.42 - uTime * 0.6);
        h += SWELL * 0.8 * sin(length(p) * 0.85 - uTime * 1.5);
        for (int i = 0; i < RIPPLES; i++) {
          vec4 ring = uRipples[i];
          float age = uTime - ring.z;
          if (ring.w <= 0.0 || age < 0.0 || age > RING_LIFE) continue;
          vec2 offset = p - ring.xy;
          float d = length(offset) - age * RING_SPEED;
          // A wave packet: a crest and a trough riding the expanding front, fading as it spreads.
          h += RING_HEIGHT * ring.w * cos(d * 2.4) * exp(-d * d * 0.42) * (1.0 - age / RING_LIFE) * exp(-length(offset) * 0.025);
        }
        return h;
      }

      void main() {
        float h = max(field(aGrid), 0.06);
        vec3 p = vec3(aGrid.x, 0.0, aGrid.y) + position * vec3(FOOTPRINT, h, FOOTPRINT);
        // The top face follows the slope of the field; the sides stay plumb.
        vec3 n = normal;
        if (normal.y > 0.5) {
          float e = PITCH * 0.5;
          n = normalize(vec3(
            field(aGrid - vec2(e, 0.0)) - field(aGrid + vec2(e, 0.0)),
            2.0 * e,
            field(aGrid - vec2(0.0, e)) - field(aGrid + vec2(0.0, e))
          ));
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vHeight = h;
        vNormal = n;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLow;
      uniform vec3 uMid;
      uniform vec3 uHigh;
      uniform vec3 uBone;
      varying float vHeight;
      varying vec3 vNormal;
      varying float vDepth;

      void main() {
        vec3 n = normalize(vNormal);
        // Height ramp: ink in the troughs, slate on the slopes, coral on the crests.
        float t = smoothstep(0.12, 1.9, vHeight);
        vec3 color = mix(uLow, uMid, smoothstep(0.0, 0.42, t));
        color = mix(color, uHigh, smoothstep(0.36, 1.0, t));
        // One key light from the front right: faces toward it lift, faces away fall back.
        vec3 key = normalize(vec3(0.45, 0.8, 0.55));
        color *= 0.36 + 0.74 * max(dot(n, key), 0.0);
        color += vec3(0.14) * pow(max(dot(reflect(-key, n), normalize(vec3(0.0, 0.55, 0.83))), 0.0), 28.0) * n.y;
        // Dissolve into the page toward the far rows.
        color = mix(color, uBone, smoothstep(17.5, 25.5, vDepth));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }),
);
field.frustumCulled = false;
scene.add(field);

// A floor under the columns, in the trough colour, dissolving on the same curve as they do so
// the gaps between columns never show the page through them.
const floorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: { uLow: uniforms.uLow, uBone: uniforms.uBone },
    vertexShader: /* glsl */ `
      varying float vDepth;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLow;
      uniform vec3 uBone;
      varying float vDepth;
      void main() {
        gl_FragColor = vec4(mix(uLow, uBone, smoothstep(17.5, 25.5, vDepth)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  }),
);
floorMesh.position.y = -0.02;
scene.add(floorMesh);

// Pointer: project onto the floor and drop a ring every DROP_DISTANCE of travel.
const raycaster = new THREE.Raycaster();
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
const last = new THREE.Vector3(1e9, 0, 1e9);
const ndc = new THREE.Vector2();
const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
window.addEventListener(
  'pointermove',
  (event) => {
    pointer.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.targetY = (event.clientY / window.innerHeight) * 2 - 1;
    ndc.set(pointer.targetX, -pointer.targetY);
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(floor, hit)) return;
    pointerReadout.textContent = `${hit.x.toFixed(1)} · ${hit.z.toFixed(1)}`;
    if (hit.distanceTo(last) > DROP_DISTANCE) {
      last.copy(hit);
      rings[head].set(hit.x, hit.z, now, 1);
      head = (head + 1) % RIPPLES;
    }
  },
  { passive: true },
);

const clock = new THREE.Clock();
const fit = () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
};
fit();

renderer.setAnimationLoop(() => {
  now = clock.getElapsedTime();
  uniforms.uTime.value = now;
  pointer.x += (pointer.targetX - pointer.x) * 0.05;
  pointer.y += (pointer.targetY - pointer.y) * 0.05;
  camera.position.set(CAMERA[0] + pointer.x * PARALLAX, CAMERA[1] + pointer.y * 0.4, CAMERA[2]);
  camera.lookAt(...LOOK_AT);
  ringReadout.textContent = String(rings.filter((ring) => ring.w > 0 && now - ring.z < RING_LIFE).length).padStart(2, '0');
  renderer.render(scene, camera);
});
window.addEventListener('resize', fit);
