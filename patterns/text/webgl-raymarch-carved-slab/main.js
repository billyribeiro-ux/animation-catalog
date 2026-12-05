/**
 * Raymarched carved slab: a rounded-box SDF forms the stone, and the headline — rasterised to
 * a glyph mask — cuts a relief into its front face by intersecting the box with a heightfield
 * plane that dips where the mask is ink. The camera orbits on a slow wall-clock loop; light
 * from a fixed key direction rakes across the engraving as it turns. Marched at 72 steps and
 * rendered into a reduced-size buffer that CSS scales up, sized for software WebGL.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_SCALE = 0.55;   // internal render scale; the canvas is CSS-scaled back up
const MAX_STEPS = 72;
const STEP_SCALE = 0.55;  // conservative march step for the carved heightfield
const MAX_DIST = 16.0;
const CARVE_DEPTH = 0.17; // how deep the letters sit below the face
const ORBIT_SPEED = 0.16; // radians per second around the slab
const ORBIT_SWAY = 0.35;  // extra slow sway added to the orbit angle
const SLAB = [2.7, 1.05, 0.5]; // half extents of the stone
const SLAB_Y = -0.55;     // centre height, so the base rests on the floor
const FLOOR_Y = -1.6;
const WORD = 'LAPIS';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const orbitEl = document.querySelector('[data-orbit]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(
  Math.round(window.innerWidth * RES_SCALE),
  Math.round(window.innerHeight * RES_SCALE),
  false
);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

async function glyphTexture() {
  await document.fonts.load('700 300px "Lora Var"');
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 300px "Lora Var"';
  ctx.letterSpacing = '30px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(WORD, 800, 330);
  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

const uniforms = {
  uText: { value: null },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uCam: { value: new THREE.Vector3(0, 1, 5) },
  uFwd: { value: new THREE.Vector3(0, 0, -1) },
  uRight: { value: new THREE.Vector3(1, 0, 0) },
  uUp: { value: new THREE.Vector3(0, 1, 0) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uText;
    uniform float uAspect;
    uniform vec3 uCam, uFwd, uRight, uUp;

    float sdBox(vec3 p, vec3 b) {
      vec3 q = abs(p) - b;
      return length(max(q, vec3(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0);
    }
    float hash(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float stone(vec2 p) {
      return vnoise(p * 5.0) * 0.6 + vnoise(p * 13.0) * 0.4;
    }
    float faceMask(vec3 p) {
      vec2 tuv = vec2(
        0.5 + (p.x / ${SLAB[0].toFixed(2)}) * 0.5,
        0.5 - ((p.y - ${SLAB_Y.toFixed(2)}) / ${SLAB[1].toFixed(2)}) * 0.5
      );
      return smoothstep(0.42, 0.58, texture2D(uText, tuv).a);
    }
    float map(vec3 p) {
      float slab = sdBox(p - vec3(0.0, ${SLAB_Y.toFixed(2)}, 0.0), vec3(${SLAB[0].toFixed(2)}, ${SLAB[1].toFixed(2)}, ${SLAB[2].toFixed(2)})) - 0.05;
      float carve = p.z - (${SLAB[2].toFixed(2)} - faceMask(p) * ${CARVE_DEPTH.toFixed(3)});
      return min(max(slab, carve), p.y - ${FLOOR_Y.toFixed(2)});
    }
    vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.004, -0.004);
      return normalize(
        e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) +
        e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)
      );
    }

    void main() {
      vec2 sc = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
      vec3 rd = normalize(uFwd * 1.7 + uRight * sc.x + uUp * sc.y);
      vec3 bg = mix(vec3(0.115, 0.101, 0.086), vec3(0.052, 0.045, 0.038), vUv.y);
      float t = 0.0;
      bool hit = false;
      for (int i = 0; i < ${MAX_STEPS}; i++) {
        vec3 p = uCam + rd * t;
        float d = map(p);
        if (d < 0.0015 * t + 0.001) { hit = true; break; }
        t += d * ${STEP_SCALE.toFixed(2)};
        if (t > ${MAX_DIST.toFixed(1)}) break;
      }

      vec3 col = bg;
      if (hit) {
        vec3 p = uCam + rd * t;
        vec3 n = calcNormal(p);
        vec3 L = normalize(vec3(0.55, 0.75, 0.5));
        if (n.y > 0.9 && p.y < ${FLOOR_Y.toFixed(2)} + 0.05) {
          // floor with a soft pool of shade under the slab
          float under = smoothstep(3.6, 1.4, length(p.xz - vec2(0.0, -0.2)));
          vec3 alb = vec3(0.145, 0.132, 0.117) * (0.75 + 0.25 * stone(p.xz));
          col = alb * (0.2 + 0.6 * clamp(dot(n, L), 0.0, 1.0)) * (1.0 - under * 0.45);
        } else {
          float mask = faceMask(p);
          float depthIn = clamp((${SLAB[2].toFixed(2)} - p.z) / ${CARVE_DEPTH.toFixed(3)}, 0.0, 1.0) * mask;
          vec3 alb = mix(vec3(0.62, 0.585, 0.535), vec3(0.44, 0.41, 0.37), stone(p.xy * 0.5));
          alb = mix(alb, alb * 0.42, depthIn);
          float ao = 1.0 - depthIn * 0.55;
          float diff = clamp(dot(n, L), 0.0, 1.0);
          float back = clamp(dot(n, normalize(vec3(-0.5, 0.25, -0.6))), 0.0, 1.0) * 0.16;
          col = alb * (0.2 + 0.85 * diff) * ao + back * alb;
          vec3 H = normalize(L - rd);
          col += pow(clamp(dot(n, H), 0.0, 1.0), 26.0) * 0.1;
        }
        col = mix(bg, col, exp(-t * 0.045));
      }
      col *= 1.0 - 0.35 * length(vUv - 0.5);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

async function init() {
  uniforms.uText.value = await glyphTexture();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  const camPos = new THREE.Vector3();
  const target = new THREE.Vector3(0, -0.45, 0);
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  let lastOrbit = -1;

  const frame = (now) => {
    const t = now * 0.001;
    const ang = t * ORBIT_SPEED + Math.sin(t * 0.07) * ORBIT_SWAY;
    camPos.set(Math.sin(ang) * 4.9, 1.0 + Math.sin(t * 0.11) * 0.3, Math.cos(ang) * 4.9);
    fwd.copy(target).sub(camPos).normalize();
    right.copy(fwd).cross(up.set(0, 1, 0)).normalize().multiplyScalar(-1);
    up.copy(right).cross(fwd).normalize();
    uniforms.uCam.value.copy(camPos);
    uniforms.uFwd.value.copy(fwd);
    uniforms.uRight.value.copy(right);
    uniforms.uUp.value.copy(up);
    renderer.render(scene, camera);

    const deg = Math.round(((ang * 180) / Math.PI) % 360 + 360) % 360;
    if (deg !== lastOrbit) {
      orbitEl.textContent = String(deg).padStart(3, '0') + '°';
      lastOrbit = deg;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  window.addEventListener('resize', () => {
    uniforms.uAspect.value = window.innerWidth / window.innerHeight;
    renderer.setSize(
      Math.round(window.innerWidth * RES_SCALE),
      Math.round(window.innerHeight * RES_SCALE),
      false
    );
  });
}

init();
