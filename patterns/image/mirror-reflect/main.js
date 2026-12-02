/**
 * Mirror reflection. A WebGL plane holds a landscape in its upper half and a mirrored copy
 * below the waterline. The copy never settles: a swell and a fine chop displace it more the
 * further it gets from the waterline, glints travel down its crests, and it loses light as it
 * recedes into the page. The picture above the line stays perfectly still.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/depth-color.jpg';
const SPLIT = 0.5; // share of the canvas height given to the picture; the rest mirrors it
const WAVE = 0.0042; // amplitude of the swell, as a share of the canvas width
const CHOP = 0.3; // share of the displacement given to the fine chop riding on the swell
const SHIMMER = 0.55; // strength of the glints travelling down the reflection
const SPEED = 1; // multiplies the whole clock
const PIXEL_RATIO = 1.5;
const INK = '#08090d';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO));
stage.appendChild(renderer.domElement);

// A 2x2 plane in an orthographic camera fills the canvas exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const uniforms = {
  uTex: { value: null },
  uTime: { value: 0 },
  uPlane: { value: new THREE.Vector2(1, 1) },
  uImage: { value: new THREE.Vector2(1, 1) },
  uSplit: { value: SPLIT },
  uWave: { value: WAVE },
  uChop: { value: CHOP },
  uShimmer: { value: SHIMMER },
  uBg: { value: new THREE.Color(INK) },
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
    uniform sampler2D uTex;
    uniform float uTime;
    uniform vec2 uPlane;
    uniform vec2 uImage;
    uniform float uSplit;
    uniform float uWave;
    uniform float uChop;
    uniform float uShimmer;
    uniform vec3 uBg;
    varying vec2 vUv;

    // Scale UVs so the image covers a box of the given aspect without cropping the wrong axis.
    vec2 cover(vec2 uv, float boxAspect) {
      float ratio = boxAspect / (uImage.x / uImage.y);
      return ratio > 1.0 ? vec2(uv.x, (uv.y - 0.5) / ratio + 0.5) : vec2((uv.x - 0.5) * ratio + 0.5, uv.y);
    }

    void main() {
      float v = vUv.y;
      float boxAspect = uPlane.x / (uPlane.y * (1.0 - uSplit));
      vec3 color;
      if (v >= uSplit) {
        // Above the waterline: the picture, perfectly still.
        color = texture2D(uTex, cover(vec2(vUv.x, (v - uSplit) / (1.0 - uSplit)), boxAspect)).rgb;
      } else {
        float d = 1.0 - v / uSplit; // 0 at the waterline, 1 at the bottom
        // The mirror of the row that sits equally far above the waterline.
        float row = 1.0 - d * uSplit / (1.0 - uSplit);
        float swell = sin(row * 21.0 + uTime * 1.3 + sin(vUv.x * 5.0 + uTime * 0.4) * 1.6);
        float chop = sin(row * 57.0 - uTime * 2.1 + vUv.x * 23.0);
        vec2 uv = vec2(vUv.x, row);
        uv.x += (swell * (1.0 - uChop) + chop * uChop) * uWave * (0.15 + d);
        uv.y += chop * uWave * 0.35 * d;
        color = texture2D(uTex, cover(uv, boxAspect)).rgb;
        float grey = dot(color, vec3(0.299, 0.587, 0.114));
        color = mix(color, vec3(grey), d * 0.45) * (0.86 - d * 0.38);
        // Glints ride the crests of the chop and fade out with the reflection.
        color += vec3(1.0, 0.93, 0.82) * pow(max(0.0, chop), 14.0) * uShimmer * (1.0 - d) * d * 1.4;
        color = mix(color, uBg, smoothstep(0.08, 0.92, d));
        // A lit waterline.
        color += vec3(1.0, 0.95, 0.86) * smoothstep(0.0025, 0.0, abs(v - uSplit)) * 0.45;
      }
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

new THREE.TextureLoader().load(IMAGE, (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  uniforms.uTex.value = texture;
  uniforms.uImage.value.set(texture.image.width, texture.image.height);
});

const resize = () => {
  const { clientWidth: width, clientHeight: height } = stage;
  renderer.setSize(width, height, false);
  uniforms.uPlane.value.set(width, height);
};
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((time) => {
  uniforms.uTime.value = (time / 1000) * SPEED;
  renderer.render(scene, camera);
});
