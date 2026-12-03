/**
 * Hex-fold kaleidosphere.
 *
 * A single fragment shader draws the whole frame. Every pixel builds a ray, intersects one
 * analytic sphere (no marching — a closed-form quadratic), reflects the ray off the surface
 * and folds the reflected direction into a six-way kaleidoscope: the azimuth is wrapped into
 * one 60° sector and mirrored, the elevation is folded on itself too. The folded coordinates
 * drive bands and ring stripes run through a hue-rotating cosine palette, so the sphere reads
 * as a chrome mirror pointed at a slowly turning kaleidoscope. Missing pixels get a deep
 * gradient background with a soft highlight.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SPHERE_RADIUS = 1.55;
const SECTORS = 6.0; // kaleidoscope fold count
const HUE_DRIFT = 0.05; // palette phase per second — the visible hue rotation
const FOLD_PRECESSION = 0.12; // radians per second the wedges rotate around the sphere
const CAMERA_DISTANCE = 4.3;
const FOCAL = 2.1;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const hueOut = document.querySelector('[data-hue]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uTime: { value: 0 },
    uRadius: { value: SPHERE_RADIUS },
    uSectors: { value: SECTORS },
    uHue: { value: HUE_DRIFT },
    uPrecession: { value: FOLD_PRECESSION },
    uCamDist: { value: CAMERA_DISTANCE },
    uFocal: { value: FOCAL },
  },
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform vec2 uRes;
    uniform float uTime;
    uniform float uRadius;
    uniform float uSectors;
    uniform float uHue;
    uniform float uPrecession;
    uniform float uCamDist;
    uniform float uFocal;

    const float TAU = 6.28318530718;

    vec3 palette(float t) {
      return 0.5 + 0.5 * cos(TAU * (t + vec3(0.0, 0.33, 0.67)));
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;

      vec3 ro = vec3(0.0, 0.0, uCamDist);
      vec3 rd = normalize(vec3(uv, -uFocal));

      // Analytic ray-sphere intersection.
      float b = dot(ro, rd);
      float c = dot(ro, ro) - uRadius * uRadius;
      float h = b * b - c;

      vec3 col;
      if (h > 0.0) {
        float t = -b - sqrt(h);
        vec3 pos = ro + rd * t;
        vec3 nor = pos / uRadius;
        vec3 refl = reflect(rd, nor);

        // Fold the reflected direction into one mirrored wedge of the kaleidoscope.
        float a = atan(refl.z, refl.x) + uTime * uPrecession;
        float sector = TAU / uSectors;
        float a6 = mod(a, sector);
        a6 = abs(a6 - sector * 0.5); // mirror inside the wedge
        float el = asin(clamp(refl.y, -1.0, 1.0));
        el = abs(el); // fold top onto bottom

        // Pattern coordinates in the folded wedge: bands + rings, mirrored by construction.
        vec2 kp = vec2(cos(a6), sin(a6)) * (0.85 + el * 1.5);
        float bands = smoothstep(0.44, 0.52, abs(fract(kp.y * 1.25 + uTime * 0.04) - 0.5));
        float rings = smoothstep(0.4, 0.48, abs(fract(kp.x * 0.95 - el * 0.5) - 0.5));
        float g = mix(bands, rings, 0.5 + 0.5 * sin(a6 * 3.0 + el * 2.5));

        vec3 env = palette(g * 0.6 + el * 0.3 + uTime * uHue) * (0.45 + 0.85 * g);

        // Shade like chrome: env scaled by a lambert, plus a hot specular and a rim lift.
        vec3 sunDir = normalize(vec3(-0.5, 0.7, 0.55));
        float dif = clamp(dot(nor, sunDir), 0.0, 1.0);
        vec3 viewDir = -rd;
        float ndv = clamp(dot(nor, viewDir), 0.0, 1.0);
        float spec = pow(clamp(dot(refl, sunDir), 0.0, 1.0), 48.0);
        float rim = pow(1.0 - ndv, 2.2);

        col = env * (0.42 + 0.7 * dif);
        col += vec3(1.0) * spec * 0.85;
        col += palette(uTime * uHue + 0.4) * rim * 0.55;
      } else {
        // Miss: deep gradient with a soft glow toward the light.
        vec3 sunDir = normalize(vec3(-0.5, 0.7, 0.55));
        col = mix(vec3(0.02, 0.02, 0.05), vec3(0.05, 0.05, 0.1), clamp(uv.y * 0.5 + 0.5, 0.0, 1.0));
        col += vec3(0.12, 0.1, 0.2) * pow(max(dot(rd, sunDir), 0.0), 6.0);
      }

      float vig = 1.0 - 0.22 * dot(uv * 0.42, uv * 0.42);
      gl_FragColor = vec4(col * vig, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  material.uniforms.uTime.value = t;
  hueOut.textContent = `+${HUE_DRIFT.toFixed(3)}/s`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});
