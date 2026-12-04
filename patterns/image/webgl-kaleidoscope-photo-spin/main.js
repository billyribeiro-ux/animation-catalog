/**
 * Polar kaleidoscope photo spin. The photograph is folded in polar space: the angle is
 * wrapped into one wedge and mirrored inside it, giving eight symmetric wedges; the radius
 * is folded with a triangle wave so sampling never leaves the plate; and the whole fold
 * rotates and breathes on a clock. Rendered to a square canvas masked into a lens circle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_RATE = 0.3; // radians per second the fold turns
const ZOOM_RATE = 0.4; // radians per second of the breathing phase
const ZOOM_DEPTH = 0.05; // how far the breathing zoom travels
const WEDGES = 8; // mirrored wedges around the centre
const IMG_ASPECT = 1.6;
// ---------------------------------------------------------------------------------------------

const scope = document.querySelector('[data-scope]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
scope.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([25, 16, 25, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

const uniforms = {
  tTex: { value: blank() },
  uSpin: { value: 0 },
  uZoom: { value: 1 },
  uCover: { value: new THREE.Vector2(1, 1) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tTex;
    uniform float uSpin;
    uniform float uZoom;
    uniform vec2 uCover;
    varying vec2 vUv;

    const float TAU = 6.28318530718;
    const float WEDGES = ${WEDGES.toFixed(1)};

    void main() {
      vec2 p = vUv - 0.5;
      float cs = cos(uSpin);
      float sn = sin(uSpin);
      p = mat2(cs, -sn, sn, cs) * p;
      p /= uZoom;
      float r = length(p);
      float ang = atan(p.y, p.x);
      float seg = TAU / WEDGES;
      ang = mod(ang, seg);
      ang = abs(ang - seg * 0.5);
      float rr = 1.0 - abs(mod(r, 2.0) - 1.0);
      vec2 uvT = 0.5 + vec2(cos(ang), sin(ang)) * (rr * 0.45) * uCover;
      vec3 col = texture2D(tTex, uvT).rgb;
      col *= 1.0 - smoothstep(0.40, 0.52, length(vUv - 0.5)) * 0.35;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function layout() {
  const size = Math.max(1, scope.clientWidth);
  renderer.setSize(size, size);
  uniforms.uCover.value.set(Math.min(1, 1 / IMG_ASPECT), Math.min(1, IMG_ASPECT / 1));
}
layout();

new THREE.TextureLoader().load('/assets/abstract-04.jpg', (t) => {
  t.colorSpace = THREE.SRGBColorSpace;
  uniforms.tTex.value = t;
  renderer.render(scene, camera);
});

function frame(nowMs) {
  const t = nowMs / 1000;
  uniforms.uSpin.value = t * SPIN_RATE;
  uniforms.uZoom.value = 1 + ZOOM_DEPTH * Math.sin(t * ZOOM_RATE);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(scope);
