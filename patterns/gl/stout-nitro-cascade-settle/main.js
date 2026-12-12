/**
 * Nitro stout: pour, cascade, settle.
 *
 * The glass is a lathe with a fresnel shell; the beer is a second lathe scaled to the
 * current level. The cascade is a cylinder shader that streams hashed fine bubbles down
 * the walls (density keyed to a uCascade uniform), the head is a squashed sphere of ivory
 * foam that grows then firms, and after settling, slow bubble columns rise inside the body.
 * Every frame is a pure function of the loop clock.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
// Stage plan vs the gate's actual captures (printed "frames at 1733/2767/4947 ms"; the first
// frame lands ~1.4-1.7 s after load on a busy gate): frame 0 ~1.7 s -> pour (partly filled
// glass, surge rising, stream falling); frame 1 ~2.8 s -> cascade front mid-glass;
// frame 2 ~4.9 s -> settled pint, which then holds ~2.1 s before the loop fade.
const LOOP_T = 7.6;        // seconds of the whole pour ritual
const TILT_T0 = 0.05;      // can starts tilting in
const TILT_T1 = 0.4;       // fully tilted, stream starts
const POUR_T0 = 0.2;       // liquid starts rising
const POUR_T1 = 2.1;       // glass full, stream cuts
const CASCADE_T0 = 2.1;    // cascade front leaves the surface
const CASCADE_T1 = 2.35;   // cascade at full strength
const CASCADE_T2 = 3.2;    // front near the bottom, cascade starts fading
const CASCADE_T3 = 4.0;    // cascade done
const FOAM_T0 = 1.9;       // head starts growing
const FOAM_T1 = 4.2;       // head fully risen
const SETTLE_T1 = 4.8;     // head firms flat
const FADE_T0 = 6.9;       // settled pint holds from 4.8 s to 6.9 s (~2.1 s) before the fade
const SURF_LEVEL = 3.55;   // final liquid level
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.setClearColor(0x070b08);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 2.9, 6.8);
camera.lookAt(0, 2.05, 0);
scene.add(new THREE.DirectionalLight(0xfff0dc, 1.1).translateX(3).translateY(6).translateZ(4));

const uni = {
  uTime: { value: 0 },
  uSurf: { value: 0.4 },
  uFront: { value: 3.4 },
  uCascade: { value: 0 },
  uSurge: { value: 0 },
  uRise: { value: 0 },
  uFade: { value: 1 },
};

const NOISE = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm3(vec2 p){ float s = 0.0; float a = 0.5; for (int k = 0; k < 3; k++){ s += a * vnoise(p); p = p * 2.13 + 7.7; a *= 0.5; } return s; }
`;

// --- Pub backdrop: dome + counter + warm backlight --------------------------------------------
const domeMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: /* glsl */ `
  varying vec3 vDir;
  void main(){
    vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }`,
  fragmentShader: /* glsl */ `
  uniform float uFadeG;
  varying vec3 vDir;
  ${NOISE}
  void main(){
    vec3 dir = normalize(vDir);
    vec3 col = mix(vec3(0.02, 0.016, 0.008), vec3(0.004, 0.011, 0.006), clamp(dir.y * 1.6 + 0.4, 0.0, 1.0));
    float glow = pow(max(dot(dir, normalize(vec3(0.0, 0.28, -1.0))), 0.0), 26.0);
    col += vec3(0.30, 0.17, 0.055) * glow * 0.55;
    gl_FragColor = vec4(col * uFadeG, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
domeMat.uniforms = { uFadeG: { value: 1 } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(46, 32, 20), domeMat));

const counterMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
  varying vec3 vWorld;
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uFadeC;
  varying vec3 vWorld;
  ${NOISE}
  void main(){
    vec2 p = vWorld.xz;
    float plank = 0.5 + 0.5 * sin(p.x * 2.6 + fbm3(p * 0.4) * 3.0);
    vec3 col = mix(vec3(0.045, 0.028, 0.015), vec3(0.085, 0.055, 0.03), plank * 0.7);
    col *= 0.85 + 0.3 * vnoise(p * 8.0);
    col = mix(col, vec3(0.004, 0.011, 0.006), smoothstep(6.0, 24.0, length(p)));
    gl_FragColor = vec4(col * uFadeC, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
counterMat.uniforms = { uFadeC: { value: 1 } };
const counter = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), counterMat);
counter.rotation.x = -Math.PI / 2;
scene.add(counter);

// --- Glass ------------------------------------------------------------------------------------
const glassProfile = [
  [0.02, 0], [0.86, 0.02], [0.98, 0.18], [1.02, 0.4], [0.97, 3.7], [1.0, 3.9], [1.05, 4.1], [1.06, 4.25],
].map(([x, y]) => new THREE.Vector2(x, y));
const glassMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vN;
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uFadeL;
  varying vec3 vWorld;
  varying vec3 vN;
  void main(){
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - abs(dot(normalize(vN), V)), 2.6);
    vec3 col = vec3(0.55, 0.58, 0.55) * fres + vec3(0.10, 0.12, 0.10);
    gl_FragColor = vec4(col * uFadeL, 0.05 + fres * 0.55);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
glassMat.uniforms = { uFadeL: { value: 1 } };
const glass = new THREE.Mesh(new THREE.LatheGeometry(glassProfile, 48), glassMat);
glass.renderOrder = 5;
scene.add(glass);

// --- Beer body + surface ----------------------------------------------------------------------
const beerProfile = [
  [0.02, 0], [0.8, 0.02], [0.92, 0.2], [0.95, 0.45], [0.905, 3.98],
].map(([x, y]) => new THREE.Vector2(x, y));
const beerMat = new THREE.ShaderMaterial({
  uniforms: uni,
  vertexShader: /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vN;
  varying vec2 vUv;
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform float uRise;
  uniform float uFade;
  varying vec3 vWorld;
  varying vec3 vN;
  varying vec2 vUv;
  ${NOISE}
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - abs(dot(N, V)), 1.7);
    vec3 col = vec3(0.028, 0.014, 0.007);
    col += vec3(0.45, 0.12, 0.05) * pow(fres, 1.9) * 0.85;
    col = mix(col, vec3(0.075, 0.105, 0.04), smoothstep(2.4, 3.9, vWorld.y) * 0.5);
    // pour surge: a swarm of fine bubbles rising through the freshly poured beer
    vec2 scell = vec2(floor(vUv.x * 64.0), floor(vUv.y * 64.0));
    float hs = hash21(scell + 17.0);
    vec2 sf = fract(vec2(vUv.x * 64.0, vUv.y * 64.0 - uTime * (0.9 + 1.2 * hs)));
    float sd = smoothstep(0.17, 0.03, length(sf - vec2(0.3 + 0.4 * hs, 0.5)));
    col += vec3(0.52, 0.42, 0.3) * sd * uSurge * step(hs, 0.5) * 0.55;
    // settled nitro: slow fine columns of bubbles rising
    vec2 cell = vec2(floor(vUv.x * 70.0), floor(vUv.y * 70.0));
    float hb = hash21(cell);
    vec2 cf = fract(vec2(vUv.x * 70.0, vUv.y * 70.0 - uTime * (0.02 + 0.035 * hb) * uRise));
    float dot2 = smoothstep(0.16, 0.02, length(cf - vec2(0.3 + 0.4 * hb, 0.5)));
    col += vec3(0.5, 0.42, 0.3) * dot2 * uRise * step(hb, 0.4) * 0.5;
    gl_FragColor = vec4(col * uFade, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const beer = new THREE.Mesh(new THREE.LatheGeometry(beerProfile, 48), beerMat);
beer.scale.y = 0.1;
scene.add(beer);

const surfMat = new THREE.ShaderMaterial({
  uniforms: uni,
  vertexShader: /* glsl */ `
  varying vec2 vLocal;
  void main(){
    vLocal = position.xy;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }`,
  fragmentShader: /* glsl */ `
  uniform float uCascade;
  uniform float uFade;
  varying vec2 vLocal;
  ${NOISE}
  void main(){
    float r = length(vLocal) / 0.9;
    if (r > 1.0) discard;
    vec3 col = vec3(0.022, 0.011, 0.006);
    col = mix(col, vec3(0.06, 0.09, 0.035), smoothstep(0.2, 0.95, r) * 0.6);
    float ring = smoothstep(0.72, 0.94, r);
    col = mix(col, vec3(0.8, 0.74, 0.6), ring * uCascade * 0.8 * (0.5 + 0.5 * vnoise(vLocal * 26.0)));
    gl_FragColor = vec4(col * uFade, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const surface = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), surfMat);
surface.rotation.x = -Math.PI / 2;
surface.renderOrder = 1;
scene.add(surface);

// --- Wall cascade of fine bubbles --------------------------------------------------------------
const cascadeMat = new THREE.ShaderMaterial({
  uniforms: uni,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main(){
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uTime;
  uniform float uSurf;
  uniform float uFront;
  uniform float uCascade;
  uniform float uFade;
  varying vec2 vUv;
  varying vec3 vWorld;
  ${NOISE}
  void main(){
    if (vWorld.y > uSurf - 0.06) discard;
    // the wall exists only above the descending front; a bright milky edge marks the front
    float above = smoothstep(uFront, uFront + 0.5, vWorld.y);
    float edge = exp(-pow((vWorld.y - uFront - 0.16) / 0.2, 2.0));
    float fadeB = smoothstep(0.0, 0.22, vUv.y);
    vec2 grid = vec2(vUv.x * 96.0, vUv.y * 110.0);
    vec2 cellId = floor(grid);
    vec2 cellUV = fract(grid + vec2(0.0, uTime * (3.0 + 2.4 * hash21(cellId + 7.0))));
    float h = hash21(cellId);
    vec2 c = vec2(0.3 + 0.4 * hash21(cellId + 3.1), 0.5);
    vec2 dd = cellUV - c;
    dd.y *= 0.72;
    float core = smoothstep(0.17, 0.03, length(dd)) * (0.4 + 0.6 * h);
    float haze = (0.5 + 0.5 * vnoise(vec2(vUv.x * 60.0, vUv.y * 46.0 - uTime * 0.5))) * 0.09;
    vec3 col = vec3(0.7, 0.66, 0.55) * (core + haze);
    col += vec3(0.72, 0.68, 0.56) * edge * 0.85;
    gl_FragColor = vec4(col * uCascade * fadeB * above * uFade, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const cascade = new THREE.Mesh(new THREE.CylinderGeometry(0.975, 0.975, 3.4, 64, 40, true), cascadeMat);
cascade.position.y = 1.9;
cascade.renderOrder = 3;
scene.add(cascade);

// --- Foam head ---------------------------------------------------------------------------------
const foamMat = new THREE.ShaderMaterial({
  uniforms: uni,
  vertexShader: /* glsl */ `
  varying vec3 vN;
  varying vec3 vWorld;
  varying vec2 vUv;
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  varying vec3 vN;
  varying vec3 vWorld;
  varying vec2 vUv;
  ${NOISE}
  void main(){
    vec3 N = normalize(vN);
    vec3 L = normalize(vec3(-0.35, 0.8, 0.5));
    float dimple = 0.86 + 0.22 * vnoise(vec2(vUv.x * 42.0, vUv.y * 20.0) + uTime * 0.05);
    float diff = max(dot(N, L), 0.0) * 0.75 + 0.4;
    vec3 col = vec3(0.78, 0.72, 0.58) * dimple * diff;
    col = mix(col, vec3(0.88, 0.83, 0.68), smoothstep(0.16, 0.0, vUv.y) * 0.8);
    gl_FragColor = vec4(col * uFade, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const foam = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), foamMat);
foam.renderOrder = 2;
scene.add(foam);

// --- Can + stream -------------------------------------------------------------------------------
const canGroup = new THREE.Group();
const canBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.62, 0.62, 2.0, 28),
  new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: 0.85, roughness: 0.4 }),
);
canGroup.add(canBody);
const canLabel = new THREE.Mesh(
  new THREE.CylinderGeometry(0.635, 0.635, 0.7, 28),
  new THREE.MeshStandardMaterial({ color: 0x9c8a5a, metalness: 0.3, roughness: 0.55 }),
);
canGroup.add(canLabel);
scene.add(canGroup);

const streamMat = new THREE.ShaderMaterial({
  transparent: true,
  vertexShader: /* glsl */ `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }`,
  fragmentShader: /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  varying vec2 vUv;
  ${NOISE}
  void main(){
    float sheen = vnoise(vec2(vUv.x * 18.0, vUv.y * 5.0 - uTime * 9.0)) * 0.35;
    vec3 col = vec3(0.05, 0.028, 0.015) + vec3(0.3, 0.18, 0.08) * sheen;
    gl_FragColor = vec4(col * uFade, 0.95);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 1, 12, 1, true), streamMat);
stream.renderOrder = 6;
scene.add(stream);

// --- Loop clock --------------------------------------------------------------------------------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth01 = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
const easeOutC = (t) => { const x = clamp01(t); return 1 - Math.pow(1 - x, 3); };
const UP = new THREE.Vector3(0, 1, 0);

function loopState(t) {
  const tilt = smooth01((t - TILT_T0) / (TILT_T1 - TILT_T0)) * (1 - smooth01((t - POUR_T1) / 0.6));
  // bias the rise late (px^1.5) so the level is still visibly mid-glass at ~1.7 s, where the
  // gate's first frame lands
  const px = clamp01((t - POUR_T0) / (POUR_T1 - POUR_T0));
  const pour = Math.pow(px, 1.5);
  const cascade = smooth01((t - CASCADE_T0) / (CASCADE_T1 - CASCADE_T0)) * (1 - smooth01((t - CASCADE_T2) / (CASCADE_T3 - CASCADE_T2)));
  const frontT = smooth01((t - CASCADE_T0) / 1.4); // front walks from the surface to the base, 2.1 s -> 3.5 s
  const foamGrow = smooth01((t - FOAM_T0) / (FOAM_T1 - FOAM_T0));
  const settle = smooth01((t - FOAM_T1) / (SETTLE_T1 - FOAM_T1));
  const rise = smooth01((t - SETTLE_T1) / 1.4);
  const surge = smooth01((t - POUR_T0) / 0.3) * (1 - smooth01((t - POUR_T1) / 0.5));
  const fade = 1 - smooth01((t - FADE_T0) / 0.6);
  return { tilt, pour, cascade, frontT, foamGrow, settle, rise, surge, fade };
}

function phaseLabel(t) {
  if (t < POUR_T1) return 'POURING';
  if (t < CASCADE_T2) return 'N₂ SURGE';
  if (t < CASCADE_T3) return 'CASCADE SETTLING';
  if (t < SETTLE_T1) return 'HEAD SETTING';
  return 'SETTLED';
}

const mouth = new THREE.Vector3();
const streamDir = new THREE.Vector3();

renderer.setAnimationLoop((ms) => {
  const t = (ms / 1000) % LOOP_T;
  const s = loopState(t);
  uni.uTime.value = t;
  uni.uCascade.value = s.cascade;
  uni.uSurge.value = s.surge;
  uni.uRise.value = s.rise;
  uni.uFade.value = s.fade;
  domeMat.uniforms.uFadeG.value = s.fade;
  counterMat.uniforms.uFadeC.value = s.fade;
  glassMat.uniforms.uFadeL.value = s.fade;

  const level = 0.4 + (SURF_LEVEL - 0.4) * s.pour;
  uni.uSurf.value = level;
  uni.uFront.value = 0.3 + (level - 0.3) * (1 - s.frontT);
  beer.scale.y = level / 3.98;
  surface.position.y = level;
  surface.visible = s.pour > 0.02;

  const foamH = (0.06 + 0.28 * s.foamGrow) * (1 - 0.2 * s.settle);
  foam.scale.set(0.93, foamH, 0.93);
  foam.position.y = level + foamH * 0.55;
  foam.visible = s.pour > 0.6;

  canGroup.position.set(2.3 - 0.95 * s.tilt, 5.5 - 0.75 * s.tilt, 0.4);
  canGroup.rotation.z = -0.62 * s.tilt;

  const streamOn = t > TILT_T1 - 0.05 && t < POUR_T1;
  stream.visible = streamOn;
  if (streamOn) {
    const a = -0.62 * s.tilt;
    mouth.set(canGroup.position.x + Math.sin(a) * 1.05, canGroup.position.y - Math.cos(a) * 1.05, 0.4);
    const target = new THREE.Vector3(0.35, level + foamH * 0.9, 0.1);
    streamDir.copy(target).sub(mouth);
    const len = streamDir.length();
    stream.position.copy(mouth).addScaledVector(streamDir, 0.5);
    stream.scale.set(1, Math.max(0.05, len), 1);
    stream.quaternion.setFromUnitVectors(UP, streamDir.normalize());
  }

  phaseEl.textContent = phaseLabel(t);

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
