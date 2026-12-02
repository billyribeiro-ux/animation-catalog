/**
 * Raymarched terrain fly-through. A full-screen quad marches a heightfield for every pixel: a
 * flat valley floor along a meandering path, a river channel cut into it, and ridged-noise
 * mountains rising on both sides. The camera follows the path at a height keyed per scroll
 * stop (river level, above the tree line, the pass), banks into the bends and looks ahead
 * along the path. Shading is by altitude and slope (grass, rock, snow that slides off steep
 * faces), with a soft shadow march, a water plane, planar clouds and squared-distance haze.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 72; // maximum marching steps per ray
const SHADOW_STEPS = 10; // maximum steps along each shadow ray
const RENDER_SCALE = 0.5; // internal resolution as a fraction of CSS pixels; raymarching is costly
const TRAVEL = 1500; // world units flown across the track
const ALTITUDE = [7, 96, 34]; // camera height above the valley floor at each stop
const PITCH = [-2, -16, 4]; // degrees the camera tilts at each stop
const LOOK_AHEAD = 110; // world units ahead that the camera aims at
const BANK = 0.011; // radians of roll per unit of bend in the path
const FOV = 52; // vertical field of view, in degrees
const SCRUB = 1.2; // seconds the flight lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const altitude = document.querySelector('[data-alt]');
const distance = document.querySelector('[data-km]');
const heading = document.querySelector('[data-hdg]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRo: { value: new THREE.Vector3() },
  uRight: { value: new THREE.Vector3() },
  uUp: { value: new THREE.Vector3() },
  uForward: { value: new THREE.Vector3() },
  uResolution: { value: new THREE.Vector2() },
  uFocal: { value: 1 / Math.tan(THREE.MathUtils.degToRad(FOV) / 2) },
  uSun: { value: new THREE.Vector3(-0.62, 0.5, 0.42).normalize() },
  uSunColor: { value: new THREE.Color('#fff0d6') },
  uSkyHigh: { value: new THREE.Color('#2f5fb0') },
  uSkyLow: { value: new THREE.Color('#f3cfae') },
  uFog: { value: new THREE.Color('#e6c6ad') },
  uGrass: { value: new THREE.Color('#4d6b2c') },
  uRock: { value: new THREE.Color('#7d7670') },
  uSnow: { value: new THREE.Color('#f6f4ef') },
  uWater: { value: new THREE.Color('#4a7a96') },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  defines: { STEPS, SHADOW_STEPS, OCTAVES: 5 },
  depthWrite: false,
  depthTest: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uRo;
    uniform vec3 uRight;
    uniform vec3 uUp;
    uniform vec3 uForward;
    uniform vec2 uResolution;
    uniform float uFocal;
    uniform vec3 uSun;
    uniform vec3 uSunColor;
    uniform vec3 uSkyHigh;
    uniform vec3 uSkyLow;
    uniform vec3 uFog;
    uniform vec3 uGrass;
    uniform vec3 uRock;
    uniform vec3 uSnow;
    uniform vec3 uWater;

    const float MAX_HEIGHT = 78.0;
    const float WATER_LEVEL = -0.4;

    float hash(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }

    // The flight path meanders through the range; the river keeps to one side of it.
    float pathX(float z) {
      return 26.0 * sin(z * 0.0085) + 10.0 * sin(z * 0.021 + 1.7);
    }

    float riverX(float z) {
      return pathX(z) + 11.0 + 4.0 * sin(z * 0.03 + 0.6);
    }

    // Ridged noise for the first octaves gives sharp crests; plain fbm after gives foothills.
    float mountain(vec2 p, float octaves) {
      float height = 0.0;
      float amplitude = 0.5;
      float total = 0.0;
      for (int i = 0; i < OCTAVES; i++) {
        if (float(i) >= octaves) break;
        float n = noise(p);
        float ridge = 1.0 - abs(2.0 * n - 1.0);
        height += amplitude * (i < 3 ? ridge * ridge : n);
        total += amplitude;
        p = mat2(1.6, 1.2, -1.2, 1.6) * p;
        amplitude *= 0.5;
      }
      return height / total;
    }

    // The heightfield: a meadow floor along the path with the river cut into it, and mountains
    // that rise steeply from either side of it, full height within seventy units of the path.
    float terrain(vec2 xz, float octaves) {
      float valley = smoothstep(14.0, 72.0, abs(xz.x - pathX(xz.y)));
      float channel = 1.0 - smoothstep(0.0, 6.0, abs(xz.x - riverX(xz.y)));
      float floorHeight = 0.8 + 1.2 * noise(xz * 0.05) + 1.6 * noise(xz * 0.021) - 5.0 * channel;
      float massif = mountain(xz * 0.014, octaves);
      return mix(floorHeight, massif * massif * MAX_HEIGHT, valley);
    }

    // Marches the heightfield, stepping by a share of the height above the ground so the ray
    // slows as it closes in, and interpolating the crossing once it dips under the surface.
    vec2 traceTerrain(vec3 ro, vec3 rd, float tmax) {
      float t = 0.0;
      float lastT = 0.0;
      float lastH = ro.y - terrain(ro.xz, 5.0);
      for (int i = 0; i < STEPS; i++) {
        t += max(0.32 * lastH, 0.003 * t);
        if (t > tmax) break;
        vec3 p = ro + rd * t;
        // Fewer octaves far away, where they would be smaller than a pixel.
        float lod = t < 180.0 ? 5.0 : (t < 600.0 ? 4.0 : 3.0);
        float h = p.y - terrain(p.xz, lod);
        if (h < 0.0) return vec2(lastT + (t - lastT) * lastH / (lastH - h), 1.0);
        if (h < 0.0012 * t) return vec2(t, 1.0);
        lastT = t;
        lastH = h;
      }
      return vec2(t, lastH < 0.03 * t ? 1.0 : 0.0);
    }

    vec3 calcNormal(vec3 p, float t) {
      float e = 0.02 * t + 0.05;
      vec2 k = vec2(1.0, -1.0);
      return normalize(
        k.xyy * terrain((p + k.xyy * e).xz, 5.0) +
        k.yyx * terrain((p + k.yyx * e).xz, 5.0) +
        k.yxy * terrain((p + k.yxy * e).xz, 5.0) +
        k.xxx * terrain((p + k.xxx * e).xz, 5.0));
    }

    // Soft shadow: the narrowest cone from a point to the ridge line, walking toward the sun.
    float softShadow(vec3 ro, vec3 rd) {
      float shade = 1.0;
      float t = 3.0;
      for (int i = 0; i < SHADOW_STEPS; i++) {
        vec3 p = ro + rd * t;
        if (p.y > MAX_HEIGHT) break;
        float h = p.y - terrain(p.xz, 3.0);
        shade = min(shade, 6.0 * h / t);
        t += clamp(h, 3.0, 45.0);
      }
      return clamp(shade, 0.0, 1.0);
    }

    vec3 albedoAt(vec3 p, vec3 n) {
      float detail = noise(p.xz * 0.35);
      float slope = 1.0 - n.y;
      float bare = clamp(smoothstep(0.12, 0.3, slope) + smoothstep(30.0, 50.0, p.y) * 0.7, 0.0, 1.0);
      vec3 ground = mix(uGrass * (0.7 + 0.6 * detail), uRock * (0.65 + 0.7 * detail), bare);
      // Snow holds on gentle faces and slides off steep ones, along a noisy line near the summits.
      float line = 40.0 + 14.0 * noise(p.xz * 0.06) - 34.0 * slope;
      return mix(ground, uSnow, smoothstep(line, line + 10.0, p.y));
    }

    vec3 skyColor(vec3 rd) {
      vec3 color = mix(uSkyLow, uSkyHigh, pow(clamp(rd.y, 0.0, 1.0), 0.55));
      float sun = clamp(dot(rd, uSun), 0.0, 1.0);
      color += uSunColor * (pow(sun, 1500.0) * 4.0 + pow(sun, 32.0) * 0.4 + pow(sun, 4.0) * 0.14);
      // A cloud layer overhead: project the view direction onto a plane and read two octaves.
      if (rd.y > 0.02) {
        vec2 q = rd.xz / rd.y * 1.6 + 4.0;
        float cloud = 0.62 * noise(q) + 0.38 * noise(q * 2.3 + 7.0);
        color = mix(color, vec3(1.0, 0.94, 0.88), smoothstep(0.55, 0.85, cloud) * smoothstep(0.02, 0.3, rd.y) * 0.5);
      }
      return color;
    }

    // Aerial perspective grows with the square of the distance, so the near valley keeps its colour.
    float hazeAt(float t) {
      return clamp(1.0 - exp(-t * t * 4.5e-7), 0.0, 1.0);
    }

    vec3 shadeSurface(vec3 p, vec3 n, vec3 rd, float t) {
      float diffuse = clamp(dot(n, uSun), 0.0, 1.0);
      float shadow = diffuse > 0.001 ? softShadow(p + n * (0.02 * t + 0.1), uSun) : 0.0;
      float sky = clamp(0.5 + 0.5 * n.y, 0.0, 1.0);
      float bounce = clamp(dot(n, normalize(vec3(-uSun.x, 0.0, -uSun.z))), 0.0, 1.0);
      // Sky light is cool, but the low sun warms the haze, so shadows bounce back warm rather than blue.
      vec3 color = albedoAt(p, n) * (uSunColor * 2.2 * diffuse * shadow + uSkyHigh * 0.45 * sky + uSkyLow * 0.55 * bounce);
      return mix(color, uFog, hazeAt(t));
    }

    vec3 shadeWater(vec3 p, vec3 rd, float t) {
      vec3 n = normalize(vec3(0.03 * sin(p.x * 0.9 + p.z * 0.4) + 0.02 * sin(p.z * 1.7), 1.0, 0.03 * cos(p.z * 1.1 + p.x * 0.3)));
      float fresnel = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
      vec3 color = mix(uWater, skyColor(reflect(rd, n)), 0.45 + 0.5 * fresnel);
      color += uSunColor * 0.6 * pow(clamp(dot(reflect(rd, n), uSun), 0.0, 1.0), 48.0);
      return mix(color, uFog, hazeAt(t));
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
      vec3 ro = uRo;
      vec3 rd = normalize(uForward * uFocal + uRight * uv.x + uUp * uv.y);

      // The farthest the ray could still meet ground: the top of the range, or the water plane.
      float tmax = 2400.0;
      if (rd.y > 0.0) tmax = min(tmax, (MAX_HEIGHT - ro.y) / rd.y);
      else if (rd.y < -0.0001) tmax = min(tmax, (WATER_LEVEL - ro.y) / rd.y);

      vec3 color = skyColor(rd);
      if (tmax > 0.0) {
        vec2 hit = traceTerrain(ro, rd, tmax);
        if (hit.y > 0.5) {
          color = shadeSurface(ro + rd * hit.x, calcNormal(ro + rd * hit.x, hit.x), rd, hit.x);
        } else if (rd.y < 0.0) {
          color = shadeWater(ro + rd * tmax, rd, tmax);
        }
      }

      color = 1.0 - exp(-color * 1.25); // soft shoulder on the highlights
      color *= 1.0 - 0.2 * dot(uv, uv); // vignette
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0; // dither hides banding in the sky
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Progress lives on a plain object so one timeline can scrub the flight and every caption.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold while the camera is on a stop and crossfade while it travels.
captions.forEach((caption, index) => {
  const at = index / (captions.length - 1);
  if (index > 0) timeline.fromTo(caption, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.12, ease: 'power2.out' }, at - 0.14);
  if (index < captions.length - 1) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.1, ease: 'power2.in' }, at + 0.15);
});

// Dwell easing: ease in and out between stops so the flight lingers on each framing.
const stops = ALTITUDE.length;
const dwell = (progress) => {
  const scaled = progress * (stops - 1);
  const segment = Math.min(stops - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (stops - 1);
};
const between = (keys, scaled) => {
  const segment = Math.min(stops - 2, Math.floor(scaled));
  return THREE.MathUtils.lerp(keys[segment], keys[segment + 1], scaled - segment);
};
const pathX = (z) => 26 * Math.sin(z * 0.0085) + 10 * Math.sin(z * 0.021 + 1.7);

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const size = new THREE.Vector2();

renderer.setAnimationLoop(() => {
  const scaled = dwell(state.progress) * (stops - 1);
  const z = -(scaled / (stops - 1)) * TRAVEL;
  const x = pathX(z);
  const y = 1 + between(ALTITUDE, scaled);
  const pitch = THREE.MathUtils.degToRad(between(PITCH, scaled));
  const roll = THREE.MathUtils.clamp((pathX(z - 40) - pathX(z + 40)) * BANK, -0.16, 0.16);

  // Look ahead along the path, then bank into the bend by rolling around the view direction.
  uniforms.uRo.value.set(x, y, z);
  forward.set(pathX(z - LOOK_AHEAD) - x, Math.tan(pitch) * LOOK_AHEAD, -LOOK_AHEAD).normalize();
  right.crossVectors(forward, WORLD_UP).normalize();
  up.crossVectors(right, forward).normalize();
  right.applyAxisAngle(forward, roll);
  up.applyAxisAngle(forward, roll);
  uniforms.uRight.value.copy(right);
  uniforms.uUp.value.copy(up);
  uniforms.uForward.value.copy(forward);
  renderer.getDrawingBufferSize(size);
  uniforms.uResolution.value.copy(size);

  altitude.textContent = String(Math.round(y)).padStart(3, '0');
  distance.textContent = (Math.abs(z) / 1000).toFixed(1);
  heading.textContent = String(Math.round((THREE.MathUtils.radToDeg(Math.atan2(forward.x, -forward.z)) + 360) % 360)).padStart(3, '0');
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1) * RENDER_SCALE);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
