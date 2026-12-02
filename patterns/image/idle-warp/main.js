/**
 * Idle warp. A print sits behind a sheet of moving glass: two noise fields fold into each
 * other and bend the picture as they drift, with the relief of the surface lit from one
 * side. The picture is never still, even when nothing else on the page moves.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-02.jpg'; // the resting picture
const AMPLITUDE = 0.034; // bend, as a share of the frame's height
const SPEED = 0.085; // drift of the fields, in noise tiles per second
const SCALE = 2.4; // size of the largest eddies
const RELIEF = 9; // light picked up by the bent surface
const PIXEL_RATIO = 1.5;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const load = (url) =>
  new Promise((resolve) =>
    new THREE.TextureLoader().load(url, (texture) => {
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      resolve(texture);
    }),
  );
const [image, noise] = await Promise.all([IMAGE, '/assets/noise.png'].map(load));
// Mirrored repeat keeps the field seamless wherever the offsets carry it past its own edge.
noise.wrapS = noise.wrapT = THREE.MirroredRepeatWrapping;

const uniforms = {
  uMap: { value: image },
  uNoise: { value: noise },
  uTime: { value: 0 },
  uAmp: { value: AMPLITUDE },
  uSpeed: { value: SPEED },
  uScale: { value: SCALE },
  uRelief: { value: RELIEF },
  uPlaneAspect: { value: 1 },
  uImageAspect: { value: image.image.width / image.image.height },
};
scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform sampler2D uNoise;
        uniform float uTime;
        uniform float uAmp;
        uniform float uSpeed;
        uniform float uScale;
        uniform float uRelief;
        uniform float uPlaneAspect;
        uniform float uImageAspect;
        varying vec2 vUv;

        // Scale UVs so the picture covers the plane without distortion.
        vec2 cover(vec2 uv) {
          float ratio = uPlaneAspect / uImageAspect;
          return ratio > 1.0 ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5) : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
        }

        vec2 read(vec2 at) {
          return vec2(texture2D(uNoise, at).r, texture2D(uNoise, at + 0.37).r) - 0.5;
        }

        // Two octaves; the second is bent by the first, so the field folds over itself.
        vec2 flow(vec2 uv, float t) {
          vec2 large = read(uv * uScale + vec2(t * 0.7, t * 0.3));
          vec2 small = read(uv * uScale * 2.1 + large * 0.5 + vec2(-t * 0.55, t * 0.45));
          return large + small * 0.5;
        }

        void main() {
          float t = uTime * uSpeed;
          vec2 pixel = vec2(1.0 / uPlaneAspect, 1.0) * 0.004;
          vec2 bend = flow(vUv, t);
          vec2 across = flow(vUv + vec2(pixel.x, 0.0), t);
          vec2 below = flow(vUv + vec2(0.0, pixel.y), t);

          // Displace by the same distance in pixels on both axes.
          vec2 warped = vUv + bend * uAmp / vec2(uPlaneAspect, 1.0);
          vec3 color = texture2D(uMap, cover(warped)).rgb;

          // Where the surface tips toward the light it brightens, and darkens where it turns away.
          float relief = (bend.x - across.x) + (bend.y - below.y);
          gl_FragColor = vec4(color * (1.0 + relief * uRelief), 1.0);
        }
      `,
    }),
  ),
);

const resize = () => {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height, false);
  uniforms.uPlaneAspect.value = width / height;
};
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((time) => {
  uniforms.uTime.value = time / 1000;
  renderer.render(scene, camera);
});
