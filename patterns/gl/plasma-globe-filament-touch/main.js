/**
 * Plasma globe. Filaments run from a central electrode to points on the glass, drawn as
 * additive line ribbons that are re-jittered every frame for flicker. A pointer-driven
 * "finger" point on the glass attracts the nearest filaments: each one leans toward it with
 * a strength given by how close it already is, so the cluster visibly snaps across the
 * sphere and settles on the pointer. With no pointer the finger drifts on a slow orbit.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FILAMENTS = 14; // number of discharge filaments
const GLOBE_R = 2.0; // glass sphere radius
const POINTS = 26; // polyline points per filament
const SNAP = 5.5; // how fast a filament leans toward the finger, 1/s
const SPREAD = 0.85; // angular width of the finger's pull, radians
const IDLE_SPIN = 0.42; // idle finger orbit speed, rad/s
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutVolt = document.querySelector('[data-volt]');
const readoutCluster = document.querySelector('[data-cluster]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050507');
scene.fog = new THREE.FogExp2('#050507', 0.05);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.2, 6.6);
camera.lookAt(0, 0, 0);

const globeCenter = new THREE.Vector3(0, 0.05, 0);

// Base plinth under the globe.
const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(1.05, 1.3, 0.6, 32),
  new THREE.MeshStandardMaterial({ color: 0x121217, roughness: 0.5, metalness: 0.4 })
);
pedestal.position.set(0, globeCenter.y - GLOBE_R - 0.3, 0);
scene.add(pedestal);

// Central electrode.
const electrode = new THREE.Mesh(
  new THREE.SphereGeometry(0.17, 24, 18),
  new THREE.MeshBasicMaterial({ color: 0xf4ecff, toneMapped: false })
);
electrode.position.copy(globeCenter);
scene.add(electrode);

function radialTexture(inner, mid) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.4, mid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const electrodeGlow = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: radialTexture('rgba(238, 224, 255, 0.9)', 'rgba(178, 132, 255, 0.35)'),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
electrodeGlow.scale.setScalar(1.6);
electrodeGlow.position.copy(globeCenter);
scene.add(electrodeGlow);

const electrodeLight = new THREE.PointLight(0xb284ff, 18, 9, 2);
electrodeLight.position.copy(globeCenter);
scene.add(electrodeLight);

// Filaments: additive line ribbons with per-vertex colour, rewritten every frame.
const lineMat = new THREE.LineBasicMaterial({
  vertexColors: true,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const filaments = [];
let seed = 31;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < FILAMENTS; i++) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3));
  const theta = random() * Math.PI * 2;
  const phi = Math.acos(2 * random() - 1);
  const endDir = new THREE.Vector3(
    Math.sin(phi) * Math.cos(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.sin(theta)
  );
  const swayAxis = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize();
  const line = new THREE.Line(geo, lineMat);
  line.frustumCulled = false;
  scene.add(line);
  filaments.push({ geo, endDir, home: endDir.clone(), swayAxis, phase: random() * Math.PI * 2, weight: 0 });
}

// Glass: a fresnel rim, additive, so it reads as a sphere without hiding the filaments.
const glassMat = new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color('#b9a6ff') } },
  vertexShader: /* glsl */ `
    varying vec3 vNormalW;
    varying vec3 vViewW;
    void main() {
      vNormalW = normalize(mat3(modelMatrix) * normal);
      vec4 world = modelMatrix * vec4(position, 1.0);
      vViewW = normalize(cameraPosition - world.xyz);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    varying vec3 vNormalW;
    varying vec3 vViewW;
    void main() {
      float facing = abs(dot(normalize(vNormalW), normalize(vViewW)));
      float rim = pow(1.0 - facing, 3.0);
      gl_FragColor = vec4(uColor * rim, rim * 0.85);
    }
  `,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const glass = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R, 48, 32), glassMat);
glass.position.copy(globeCenter);
glass.renderOrder = 4;
scene.add(glass);

// The finger: a glowing touch point plus the light it casts inside the globe.
const fingerSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: radialTexture('rgba(255, 250, 255, 0.95)', 'rgba(213, 198, 255, 0.4)'),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
);
fingerSprite.scale.setScalar(0.5);
scene.add(fingerSprite);
const fingerLight = new THREE.PointLight(0xd5c6ff, 14, 6, 2);
scene.add(fingerLight);

// --- pointer steering ---------------------------------------------------------------------------
const ndc = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const fingerDir = new THREE.Vector3(0.3, 0.5, 0.8).normalize();
let fingerSeen = false;

stage.addEventListener('pointermove', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const toCenter = globeCenter.clone().sub(raycaster.ray.origin);
  const along = toCenter.dot(raycaster.ray.direction);
  if (along <= 0) return;
  const closest = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, along);
  const dir = closest.sub(globeCenter);
  if (dir.lengthSq() < 1e-6) return;
  fingerDir.copy(dir.normalize());
  fingerSeen = true;
});

const coreColor = new THREE.Color('#a06bff');
const hotColor = new THREE.Color('#f6efff');
const tmpPos = new THREE.Vector3();
const tmpColor = new THREE.Color();
const perp = new THREE.Vector3();

function updateFilaments(t, dt) {
  let cluster = 0;
  for (const f of filaments) {
    // idle wander: every filament drifts back toward its home direction
    f.endDir.lerp(f.home, Math.min(1, dt * 0.35)).normalize();
    f.endDir.applyAxisAngle(f.swayAxis, Math.sin(t * 0.3 + f.phase * 2) * dt * 0.22);
    // the finger pulls whichever filaments are already nearest to it
    const angle = f.endDir.angleTo(fingerDir);
    f.weight = Math.exp(-((angle / SPREAD) ** 2));
    if (fingerSeen && f.weight > 0.05) {
      f.endDir.lerp(fingerDir, Math.min(1, SNAP * f.weight * dt)).normalize();
    }
    if (fingerSeen && f.weight > 0.55) cluster++;

    // rebuild the jittered ribbon from the electrode out to the glass
    const posAttr = f.geo.getAttribute('position');
    const colAttr = f.geo.getAttribute('color');
    for (let j = 0; j < POINTS; j++) {
      const u = j / (POINTS - 1);
      const radial = GLOBE_R * (0.06 + 0.94 * Math.pow(u, 0.72));
      tmpPos.copy(f.endDir).multiplyScalar(radial);
      perp.crossVectors(f.endDir, f.swayAxis).normalize();
      const bend = Math.sin(u * 5 + t * 2.6 + f.phase) * u * 0.22;
      tmpPos.addScaledVector(perp, bend);
      tmpPos.addScaledVector(f.swayAxis, Math.sin(u * 7 - t * 3.1 + f.phase * 3) * u * 0.1);
      const flick = 0.012 + 0.03 * u;
      tmpPos.x += (random() * 2 - 1) * flick;
      tmpPos.y += (random() * 2 - 1) * flick;
      tmpPos.z += (random() * 2 - 1) * flick;
      posAttr.setXYZ(j, tmpPos.x + globeCenter.x, tmpPos.y + globeCenter.y, tmpPos.z + globeCenter.z);

      const bright = 0.25 + 0.75 * u * u;
      const hot = Math.min(1, f.weight * 1.4) * u;
      tmpColor.copy(coreColor).lerp(hotColor, hot).multiplyScalar(bright);
      colAttr.setXYZ(j, tmpColor.r, tmpColor.g, tmpColor.b);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }
  return cluster;
}

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, 1 / 60);
  if (!fingerSeen) {
    const theta = t * IDLE_SPIN;
    const phi = 1.25 + Math.sin(t * 0.23) * 0.5;
    fingerDir.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
  }

  const cluster = updateFilaments(t, dt);

  const touch = globeCenter.clone().addScaledVector(fingerDir, GLOBE_R * 1.005);
  fingerSprite.position.copy(touch);
  fingerLight.position.copy(globeCenter.clone().addScaledVector(fingerDir, GLOBE_R * 0.8));
  fingerLight.intensity = fingerSeen ? 16 + Math.sin(t * 30) * 3 : 7;

  electrodeLight.intensity = 15 + Math.sin(t * 24) * 4;
  electrodeGlow.scale.setScalar(1.55 + Math.sin(t * 18) * 0.12);

  renderer.render(scene, camera);
  readoutVolt.textContent = (4.2 + Math.sin(t * 9) * 0.4 + Math.sin(t * 23) * 0.15).toFixed(1) + ' kV';
  readoutCluster.textContent = `${String(cluster).padStart(2, '0')} / ${FILAMENTS}`;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera); // one synchronous frame before the loop starts
requestAnimationFrame(frame);
