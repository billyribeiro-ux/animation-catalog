/**
 * Anisotropic Kuwahara oil-paint filter over a live Three.js still-life scene.
 *
 * Pass 1 renders sculpted forms and bold studio lighting to an offscreen target.
 * Pass 2 derives the local structure tensor via a 3x3 Sobel gradient, rotates four
 * elliptical sampling sectors along the dominant edge tangent, selects the lowest-variance
 * brush lobe, and adds subtle impasto oil-ridge lighting.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH_RADIUS = 14.0; // half-width of each oriented brush sector in texels
const ANISOTROPY = 0.85; // stroke elongation along local contour tangents
const SHARPNESS = 16.0; // variance weighting sharpness (higher = bolder brush edges)
const IMPASTO = 0.45; // oil-ridge relief and linen weave highlight strength
const RENDER_SCALE = 0.85; // offscreen target resolution scale (software-WebGL friendly)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const angleReadout = document.querySelector('[data-angle]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// --- Pass 1: Live 3D Still-Life Scene ---------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1d2738');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(-0.9, 0.65, 9.4);
camera.lookAt(0.7, 0.1, 0);

// Richly painted gradient backdrop plane so brush strokes read across the whole canvas.
const backdropMat = new THREE.ShaderMaterial({
  depthWrite: false,
  uniforms: { uTime: { value: 0 } },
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
      float wave = sin(vUv.x * 6.5 + uTime * 0.45) * 0.12 + cos(vUv.y * 5.2 - uTime * 0.3) * 0.1;
      vec3 deepIndigo = vec3(0.08, 0.14, 0.27);
      vec3 cobalt     = vec3(0.16, 0.38, 0.62);
      vec3 ochre      = vec3(0.90, 0.62, 0.24);
      vec3 vermilion  = vec3(0.82, 0.26, 0.16);
      vec3 cream      = vec3(0.96, 0.89, 0.72);
      vec3 col = mix(deepIndigo, cobalt, smoothstep(0.05, 0.65, vUv.y + wave));
      // Swirling impasto cloud-bands so the anisotropic brush strokes flow across the sky too.
      float swirl = sin(vUv.x * 18.0 + sin(vUv.y * 12.0 + uTime * 0.4) * 2.2) * 0.5 + 0.5;
      float swirl2 = cos(vUv.y * 16.0 - sin(vUv.x * 11.0 - uTime * 0.35) * 2.0) * 0.5 + 0.5;
      col = mix(col, ochre, smoothstep(0.45, 0.88, swirl) * 0.42);
      col = mix(col, cream, smoothstep(0.62, 0.94, swirl * swirl2) * 0.45);
      float sun = exp(-length((vUv - vec2(0.68, 0.58)) * vec2(1.4, 1.1)) * 2.4);
      col = mix(col, ochre, sun * 0.82);
      float band = smoothstep(0.24, 0.54, vUv.x + wave) * (1.0 - smoothstep(0.42, 0.85, vUv.y));
      col = mix(col, vermilion, band * 0.48);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), backdropMat);
backdrop.position.set(0, 0, -9);
scene.add(backdrop);

const cluster = new THREE.Group();
cluster.position.set(1.25, 0.1, 0);
scene.add(cluster);

const ochreMat = new THREE.MeshStandardMaterial({ color: 0xe89b38, roughness: 0.34, metalness: 0.12 });
const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.38, metalness: 0.08 });
const ceruleanMat = new THREE.MeshStandardMaterial({ color: 0x2d74b8, roughness: 0.3, metalness: 0.16 });
const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf2e6cf, roughness: 0.28, metalness: 0.06 });
const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x2a7d66, roughness: 0.36, metalness: 0.1 });

const centerpiece = new THREE.Mesh(new THREE.TorusKnotGeometry(1.55, 0.48, 128, 28, 2, 3), ochreMat);
cluster.add(centerpiece);

const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.22, 20, 64), ceruleanMat);
ringA.rotation.set(0.65, 0.35, 0.2);
cluster.add(ringA);

const orbiters = [];
const orbSpecs = [
  { r: 0.68, dist: 3.1, speed: 0.62, phase: 0.2, yAmp: 0.9, mat: crimsonMat },
  { r: 0.52, dist: 2.8, speed: -0.78, phase: 2.1, yAmp: 1.2, mat: ivoryMat },
  { r: 0.6, dist: 3.35, speed: 0.5, phase: 4.0, yAmp: 0.75, mat: emeraldMat },
  { r: 0.42, dist: 2.25, speed: 0.95, phase: 5.1, yAmp: 1.35, mat: crimsonMat },
];
for (const spec of orbSpecs) {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(spec.r, 2), spec.mat);
  cluster.add(mesh);
  orbiters.push({ mesh, ...spec });
}

const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.4);
keyLight.position.set(6, 7, 8);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x5ea3ff, 1.35);
fillLight.position.set(-7, -3, 5);
scene.add(fillLight);

const warmRim = new THREE.PointLight(0xff6b35, 34, 24, 1.5);
warmRim.position.set(4.5, -2.5, 4);
scene.add(warmRim);

scene.add(new THREE.AmbientLight(0x3a3242, 0.95));

// --- Pass 2: Anisotropic Kuwahara Post-Processing Shader --------------------------------------
const rtWidth = Math.max(2, Math.round(window.innerWidth * RENDER_SCALE));
const rtHeight = Math.max(2, Math.round(window.innerHeight * RENDER_SCALE));
const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
});

const postScene = new THREE.Scene();
const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const postMaterial = new THREE.ShaderMaterial({
  uniforms: {
    tScene: { value: renderTarget.texture },
    uTexel: { value: new THREE.Vector2(1 / rtWidth, 1 / rtHeight) },
    uRadius: { value: BRUSH_RADIUS },
    uAniso: { value: ANISOTROPY },
    uSharpness: { value: SHARPNESS },
    uImpasto: { value: IMPASTO },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tScene;
    uniform vec2 uTexel;
    uniform float uRadius;
    uniform float uAniso;
    uniform float uSharpness;
    uniform float uImpasto;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      // 3x3 Sobel gradient for local structure tensor orientation.
      float tl = luma(texture2D(tScene, vUv + uTexel * vec2(-1.0,  1.0)).rgb);
      float tc = luma(texture2D(tScene, vUv + uTexel * vec2( 0.0,  1.0)).rgb);
      float tr = luma(texture2D(tScene, vUv + uTexel * vec2( 1.0,  1.0)).rgb);
      float ml = luma(texture2D(tScene, vUv + uTexel * vec2(-1.0,  0.0)).rgb);
      float mr = luma(texture2D(tScene, vUv + uTexel * vec2( 1.0,  0.0)).rgb);
      float bl = luma(texture2D(tScene, vUv + uTexel * vec2(-1.0, -1.0)).rgb);
      float bc = luma(texture2D(tScene, vUv + uTexel * vec2( 0.0, -1.0)).rgb);
      float br = luma(texture2D(tScene, vUv + uTexel * vec2( 1.0, -1.0)).rgb);

      float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
      float gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);

      float exx = gx * gx;
      float eyy = gy * gy;
      float exy = gx * gy;

      float phi = 0.5 * atan(2.0 * exy, exx - eyy + 1e-5) + 1.5707963;
      float lambda1 = 0.5 * (exx + eyy + sqrt((exx - eyy) * (exx - eyy) + 4.0 * exy * exy));
      float lambda2 = 0.5 * (exx + eyy - sqrt((exx - eyy) * (exx - eyy) + 4.0 * exy * exy));
      float anisoVal = clamp((lambda1 - lambda2) / (lambda1 + lambda2 + 0.002), 0.0, 1.0) * uAniso;

      float cs = cos(phi);
      float sn = sin(phi);
      mat2 rotMat = mat2(cs, -sn, sn, cs);

      // Elongate brush along edge tangent, tighten across the edge.
      vec2 stretch = vec2(1.0 + anisoVal * 1.45, 1.0 / (1.0 + anisoVal * 1.15));

      vec3 meanCol[4];
      vec3 sqCol[4];
      for (int k = 0; k < 4; k++) {
        meanCol[k] = vec3(0.0);
        sqCol[k] = vec3(0.0);
      }

      // Four directional quadrants, 4x4 taps each for lush, unmistakable oil-paint strokes.
      for (int q = 0; q < 4; q++) {
        float sx = (q == 0 || q == 2) ? 1.0 : -1.0;
        float sy = (q == 0 || q == 1) ? 1.0 : -1.0;
        vec3 m = vec3(0.0);
        vec3 s = vec3(0.0);
        for (int ix = 0; ix < 4; ix++) {
          for (int iy = 0; iy < 4; iy++) {
            vec2 local = vec2((float(ix) + 0.5) * sx, (float(iy) + 0.5) * sy) * (uRadius * 0.34);
            vec2 offset = rotMat * (local * stretch) * uTexel;
            vec3 c = texture2D(tScene, clamp(vUv + offset, 0.002, 0.998)).rgb;
            m += c;
            s += c * c;
          }
        }
        meanCol[q] = m / 16.0;
        sqCol[q] = abs(s / 16.0 - meanCol[q] * meanCol[q]);
      }

      vec3 accum = vec3(0.0);
      float totalW = 0.0;
      for (int k = 0; k < 4; k++) {
        float variance = dot(sqCol[k], vec3(0.3333));
        float w = 1.0 / (1.0 + pow(variance * uSharpness * 26.0, 3.0));
        accum += meanCol[k] * w;
        totalW += w;
      }
      vec3 painted = accum / max(totalW, 1e-4);

      // Bold impasto bristle ridges aligned along local tangent + subtle linen weave.
      vec2 brushCoord = rotMat * (vUv / uTexel);
      float bristle = sin(brushCoord.y * 0.42 + sin(brushCoord.x * 0.08) * 1.4) * 0.5 + 0.5;
      float weave = (sin(vUv.x / uTexel.x * 0.75) * sin(vUv.y / uTexel.y * 0.75)) * 0.5 + 0.5;
      float ridge = (gx * 0.75 + gy * 0.85);
      painted += (ridge * 0.34 + (bristle - 0.5) * 0.14 + (weave - 0.5) * 0.04) * uImpasto;

      // Subtle oil-pigment tonal richness.
      float lum = luma(painted);
      painted = mix(vec3(lum), painted, 1.24);
      gl_FragColor = vec4(clamp(painted, 0.0, 1.0), 1.0);
    }
  `,
});

const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
postScene.add(postQuad);

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2;
  pointer.ty = (event.clientY / window.innerHeight - 0.5) * 2;
});

function renderAt(seconds) {
  pointer.x += (pointer.tx - pointer.x) * 0.06;
  pointer.y += (pointer.ty - pointer.y) * 0.06;

  backdropMat.uniforms.uTime.value = seconds;
  centerpiece.rotation.y = seconds * 0.68 + 0.4;
  centerpiece.rotation.x = Math.sin(seconds * 0.52) * 0.55 + 0.25;
  ringA.rotation.z = -seconds * 0.55;
  ringA.rotation.x = 0.65 + Math.cos(seconds * 0.45) * 0.35;

  for (const orb of orbiters) {
    const a = seconds * orb.speed + orb.phase;
    orb.mesh.position.set(
      Math.cos(a) * orb.dist,
      Math.sin(a * 1.3) * orb.yAmp,
      Math.sin(a) * orb.dist * 0.72
    );
    orb.mesh.rotation.x = a * 0.9;
    orb.mesh.rotation.y = a * 1.1;
  }

  camera.position.x = -0.9 + Math.sin(seconds * 0.35) * 0.55 + pointer.x * 0.45;
  camera.position.y = 0.65 + Math.cos(seconds * 0.28) * 0.32 - pointer.y * 0.35;
  camera.lookAt(0.75, 0.08, 0);

  const deg = Math.round(((seconds * 42) % 180 + 180) % 180);
  angleReadout.textContent = `TANGENT ${String(deg).padStart(3, '0')}°`;

  renderer.setRenderTarget(renderTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCamera);
}

// Render synchronously on boot so the first capture is never blank.
renderAt(0.4);

const startTime = performance.now();
function frame(now) {
  const elapsed = (now - startTime) / 1000 + 0.4;
  renderAt(elapsed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  const rw = Math.max(2, Math.round(w * RENDER_SCALE));
  const rh = Math.max(2, Math.round(h * RENDER_SCALE));
  renderTarget.setSize(rw, rh);
  postMaterial.uniforms.uTexel.value.set(1 / rw, 1 / rh);
});
