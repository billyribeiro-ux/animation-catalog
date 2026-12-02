/**
 * Raymarched organic blobs (metaballs).
 *
 * Six spheres ride slow Lissajous paths inside one distance field. A polynomial
 * smooth-min blends the field wherever two spheres approach, which is what turns a pile
 * of primitives into one continuous organic skin. Each pixel finds the two nearest bodies
 * and mixes their palette colours by proximity, so colour flows across the merges.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_SCALE = 0.55; // internal render size vs stage size (software WebGL budget)
const MAX_STEPS = 72; // raymarch steps per pixel
const BLEND_K = 0.75; // smooth-min radius: higher merges bodies more greedily
const DRIFT = 1.0; // overall speed multiplier on the blob paths
const FOV = 1.7; // focal length of the virtual camera
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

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
    const float BLEND_K = ${BLEND_K.toFixed(3)};
    const float DRIFT = ${DRIFT.toFixed(2)};
    const float FOV = ${FOV.toFixed(3)};

    // Polynomial smooth-min: the classic gooey union.
    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    vec3 blobCenter(float i) {
      float t = uTime * DRIFT;
      float f1 = 0.55 + 0.13 * i;
      float f2 = 0.42 + 0.11 * i;
      float f3 = 0.5 + 0.09 * i;
      return vec3(
        sin(t * f1 + i * 2.1) * 1.4,
        sin(t * f2 + i * 1.3) * 0.75 + 0.1,
        sin(t * f3 + i * 0.8) * 0.9);
    }

    float blobRadius(float i) {
      float t = uTime * DRIFT;
      return 0.6 + 0.18 * sin(i * 2.4) + 0.06 * sin(t * 0.9 + i * 1.9);
    }

    vec3 palette(float i) {
      if (i < 0.5) return vec3(0.95, 0.72, 0.62); // blush
      if (i < 1.5) return vec3(0.72, 0.8, 0.62);  // sage
      if (i < 2.5) return vec3(0.65, 0.77, 0.86); // powder
      if (i < 3.5) return vec3(0.78, 0.7, 0.86);  // lilac
      if (i < 4.5) return vec3(0.92, 0.84, 0.62); // sand
      return vec3(0.8, 0.88, 0.84);               // mist
    }

    float map(vec3 p) {
      float d = 1e9;
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        d = smin(d, length(p - blobCenter(fi)) - blobRadius(fi), BLEND_K);
      }
      return d;
    }

    vec3 normalAt(vec3 p) {
      vec2 e = vec2(0.005, -0.005);
      return normalize(
        e.xyy * map(p + e.xyy) +
        e.yyx * map(p + e.yyx) +
        e.yxy * map(p + e.yxy) +
        e.xxx * map(p + e.xxx));
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;

      vec3 ro = vec3(sin(uTime * 0.16) * 0.5, sin(uTime * 0.21) * 0.3, 4.9);
      vec3 ta = vec3(0.0, 0.05, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * FOV + rt * uv.x + up * uv.y);

      float march = 0.0;
      float hit = 0.0;
      for (int i = 0; i < MAX_STEPS; i++) {
        vec3 p = ro + rd * march;
        float d = map(p);
        if (d < 0.002 + march * 0.0015) { hit = 1.0; break; }
        march += d * 0.85;
        if (march > 24.0) break;
      }

      vec3 bg = mix(vec3(0.93, 0.9, 0.83), vec3(0.85, 0.81, 0.72), smoothstep(-0.6, 0.8, uv.y));
      bg += vec3(1.0, 0.95, 0.85) * 0.16 * exp(-dot(uv, uv) * 1.1);
      vec3 col = bg;

      if (hit > 0.5) {
        vec3 p = ro + rd * march;
        vec3 n = normalAt(p);

        // The two nearest bodies drive the base colour, so tint flows across merges.
        float b1 = 1e9;
        float b2 = 1e9;
        float i1 = 0.0;
        float i2 = 0.0;
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float bd = length(p - blobCenter(fi)) - blobRadius(fi);
          if (bd < b1) {
            b2 = b1;
            i2 = i1;
            b1 = bd;
            i1 = fi;
          } else if (bd < b2) {
            b2 = bd;
            i2 = fi;
          }
        }
        float mix01 = clamp(b1 / (b1 + b2 + 1e-4), 0.0, 1.0);
        vec3 base = mix(palette(i1), palette(i2), smoothstep(0.15, 0.6, mix01));

        // Soft studio: warm key, cool fill, one cheap AO tap, fresnel sheen.
        vec3 L1 = normalize(vec3(0.55, 0.75, 0.45));
        vec3 L2 = normalize(vec3(-0.6, 0.2, -0.35));
        float dif = max(dot(n, L1), 0.0);
        float fil = max(dot(n, L2), 0.0) * 0.3;
        float ao = clamp(map(p + n * 0.35) / 0.35, 0.0, 1.0);
        float fre = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
        float spec = pow(max(dot(reflect(rd, n), L1), 0.0), 40.0);

        col = base * (0.42 + 0.58 * dif) * ao + base * fil;
        col += vec3(1.0, 0.98, 0.92) * fre * 0.32;
        col += vec3(1.0, 0.97, 0.9) * spec * 0.55;
      }

      float vig = 1.0 - 0.16 * smoothstep(0.6, 1.6, length(uv));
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
  uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});
