/**
 * Jetliner on short final, scrubbed by scroll.
 *
 * One progress value drives everything, so every frame is a pure function of it: the slats
 * creep out, the double-slotted flaps step through their click stops, the gear unfolds with
 * the bogies rotating level, the jet flares and the mains touch down in tyre smoke. The HUD
 * readout is computed from that same progress, so it always agrees with the picture.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the scene lags behind the scroll
const ALT_KEYS = [[0, 3.3], [0.42, 3.0], [0.68, 2.72], [0.9, 2.18], [1, 2.16]]; // jet height; touchdown at 2.16
const PITCH_KEYS = [[0, 0.015], [0.5, 0.05], [0.86, 0.1], [1, 0.085]]; // nose-up radians
const JET_X_KEYS = [[0, 2.1], [1, 1.7]]; // hold right of the copy column, drift toward the centreline
const SLAT_STEPS = [[0.16, 0.1], [0.28, 0.19], [0.4, 0.3]]; // [scroll stop, slat droop rad]
const FLAP_STEPS = [[0.2, 0.22], [0.32, 0.4], [0.44, 0.64]]; // [scroll stop, flap deflection rad]
const GEAR_AT = [0.26, 0.46]; // scroll window the gear unfolds in
const FLEX_KEYS = [[0, 0.055], [0.6, 0.065], [0.92, 0.01]]; // wing flex rad: lift, then dump
const SMOKE_AT = 0.9; // scroll share where the tyres kiss
// Rear-quarter camera: close enough to read the wing's chord and surfaces, dropping to the
// tarmac for the touchdown. Driven by the same progress as everything else.
const CAM_POS_KEYS = [[0, [9.4, 5.3, 6.9]], [0.55, [8.0, 5.15, 5.9]], [1, [9.8, 3.4, 4.6]]];
const CAM_LOOK_KEYS = [[0, [-1.2, 2.75, -0.25]], [0.55, [-1.45, 3.05, -0.2]], [1, [-2.2, 1.3, -0.1]]];
const FOV = 44;
// ---------------------------------------------------------------------------------------------

const smooth01 = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const keyLerp = (keys, p) => {
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i][0];
    const b = keys[i + 1][0];
    if (p <= b || i === keys.length - 2) {
      const t = smooth01((p - a) / (b - a));
      return keys[i][1] + (keys[i + 1][1] - keys[i][1]) * t;
    }
  }
  return keys[keys.length - 1][1];
};
// Same interpolation for a keyframed vector.
const keyLerpV = (keys, p) => keys[0][1].map((_, axis) => keyLerp(keys.map(([at, v]) => [at, v[axis]]), p));
// Sum of smoothed click stops: the surface sits at each detent and snaps to the next.
const stepped = (p, steps, w = 0.02) => {
  let v = 0;
  let prev = 0;
  for (const [at, val] of steps) {
    v += (val - prev) * smooth01((p - (at - w)) / (2 * w));
    prev = val;
  }
  return v;
};

const stage = document.querySelector('[data-stage]');
const raOut = document.querySelector('[data-ra]');
const flapOut = document.querySelector('[data-flaps]');
const gearOut = document.querySelector('[data-gear]');
const stateOut = document.querySelector('[data-state]');
const railReadout = document.querySelector('[data-readout]');
const railFill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#161c23');
scene.fog = new THREE.FogExp2('#161c23', 0.02);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 400);

// --- Materials --------------------------------------------------------------------------------
const skin = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 0.25, roughness: 0.38 });
const skinDark = new THREE.MeshStandardMaterial({ color: 0xbfc6cd, metalness: 0.25, roughness: 0.45 });
const accent = new THREE.MeshStandardMaterial({ color: 0xe07030, metalness: 0.2, roughness: 0.5 });
const flapMat = new THREE.MeshStandardMaterial({ color: 0xd97b4a, metalness: 0.2, roughness: 0.5 });
const dark = new THREE.MeshStandardMaterial({ color: 0x14171c, metalness: 0.1, roughness: 0.7 });
const strutMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ab, metalness: 0.6, roughness: 0.4 });
const tyreMat = new THREE.MeshStandardMaterial({ color: 0x191b1e, metalness: 0, roughness: 0.9 });
const lampMat = (color, power = 2.4) =>
  new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: power, roughness: 0.5 });

function foil(points, depth) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.rotateX(Math.PI / 2); // span (shape y) becomes world z, thickness hangs below y=0
  return geo;
}

// --- The jet ----------------------------------------------------------------------------------
const jet = new THREE.Group();
scene.add(jet);

const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 6.3, 6, 20).rotateZ(Math.PI / 2), skin);
jet.add(fuselage);

// Fin (accent painted) and horizontal stabilisers. Extruded in the x-y plane so it stands
// upright on the tail spine; foil() would lay its height along the span axis.
const fin = new THREE.Mesh(
  new THREE.ExtrudeGeometry(
    new THREE.Shape([[2.35, 0.3], [3.7, 0.3], [3.7, 1.95], [3.1, 1.95]].map(([x, y]) => new THREE.Vector2(x, y))),
    { depth: 0.09, bevelEnabled: false }
  ),
  accent
);
fin.position.z = -0.045;
fin.position.y = 0.15;
jet.add(fin);
const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), lampMat(0xff3524, 3));
beacon.position.set(3.3, 2.16, 0);
jet.add(beacon);

for (const s of [1, -1]) {
  const stab = new THREE.Mesh(
    foil([[2.75, 0], [3.75, 0], [3.95, 1.5 * s], [3.5, 1.5 * s]], 0.06),
    skin
  );
  stab.position.y = 0.25;
  jet.add(stab);
}

// Wings with slats, flaps and engines, one assembly per side so the wing flexes as a unit.
const wingAssemblies = [];
const flapMeshes = [];
const slatMeshes = [];
for (const s of [1, -1]) {
  const wingG = new THREE.Group();
  wingG.position.set(0, -0.15, 0);
  jet.add(wingG);
  wingAssemblies.push({ group: wingG, side: s });

  const span = (y) => y * s;
  const panel = new THREE.Mesh(
    foil([[-0.5, 0], [1.6, 0], [2.3, span(5.2)], [1.7, span(5.2)]], 0.1),
    skin
  );
  wingG.add(panel);

  // Double-slotted flap: a fore vane and the main flap, hinged at the trailing edge. Both sit
  // tucked inside the wing panel until they deploy, so the clean wing shows no surfaces.
  const flap = new THREE.Mesh(foil([[0, -0.78], [0.78, -0.78], [0.78, 0.78], [0, 0.78]], 0.07), flapMat);
  flap.position.set(0.78, -0.015, 1.5 * s);
  wingG.add(flap);
  const vane = new THREE.Mesh(foil([[0, -0.55], [0.34, -0.55], [0.34, 0.55], [0, 0.55]], 0.06), flapMat);
  vane.position.set(0.66, -0.015, 1.5 * s);
  wingG.add(vane);
  flapMeshes.push({ flap, vane });

  // Leading-edge slat outboard of the engine, swept to sit flush along the swept leading edge.
  const slat = new THREE.Mesh(foil([[0, -0.75], [0.34, -0.75], [1.15, 0.75], [0.81, 0.75]], 0.08), dark);
  slat.position.set(0.5, 0.02, 2.6 * s);
  slat.visible = false;
  wingG.add(slat);
  slatMeshes.push(slat);

  // Engine pod on a pylon under the wing.
  const pod = new THREE.Group();
  pod.position.set(0.9, -0.62, 2.3 * s);
  const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 1.5, 16).rotateZ(Math.PI / 2), skin);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 20).rotateY(Math.PI / 2), dark);
  lip.position.x = -0.76;
  const intake = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16).rotateY(-Math.PI / 2), dark);
  intake.position.x = -0.75;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.5, 14).rotateZ(-Math.PI / 2), dark);
  cone.position.x = 0.82;
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.12), skin);
  pylon.position.set(0.15, 0.3, 0);
  pod.add(nacelle, lip, intake, cone, pylon);
  wingG.add(pod);

  // Navigation lights on the tips.
  const nav = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), lampMat(s === 1 ? 0xff3524 : 0x35ff6a, 3));
  nav.position.set(2.0, 0, 5.2 * s);
  wingG.add(nav);
}

// Landing gear: two main legs with tilting bogies, one nose leg.
function wheel(r, w) {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14).rotateX(Math.PI / 2), tyreMat);
}
const bogies = [];
const gearLegs = [];
for (const s of [1, -1]) {
  const leg = new THREE.Group();
  leg.position.set(0.9, -0.5, 1.15 * s);
  jet.add(leg);
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.1, 10), strutMat);
  strut.position.y = -0.55;
  leg.add(strut);
  const bogie = new THREE.Group();
  bogie.position.y = -1.1;
  leg.add(bogie);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.14), strutMat);
  bogie.add(beam);
  for (const dx of [-0.33, 0.33]) {
    const w = wheel(0.28, 0.2);
    w.position.set(dx, -0.28, 0);
    bogie.add(w);
  }
  bogies.push(bogie);
  gearLegs.push(leg);
}
const noseGear = new THREE.Group();
noseGear.position.set(-2.5, -0.5, 0);
jet.add(noseGear);
const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 10), strutMat);
noseStrut.position.y = -0.52;
noseGear.add(noseStrut);
for (const dz of [-0.2, 0.2]) {
  const w = wheel(0.26, 0.18);
  w.position.set(0, -1.05, dz);
  noseGear.add(w);
}
gearLegs.push(noseGear);

// --- Runway, ground and approach lighting -----------------------------------------------------
function runwayTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#3d434b';
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${190 + Math.random() * 40}, ${195 + Math.random() * 40}, 205, ${Math.random() * 0.05})`;
    g.fillRect(Math.random() * 1024, Math.random() * 512, 2, 2);
  }
  // rain sheen streaks along the runway
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(210, 225, 240, ${0.02 + Math.random() * 0.05})`;
    g.fillRect(Math.random() * 1024, 0, 1.5 + Math.random() * 2.5, 512);
  }
  // rubber of past landings around the touchdown zone
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(15, 16, 18, ${0.06 + Math.random() * 0.14})`;
    const u = 430 + Math.random() * 190;
    g.fillRect(u, 120 + Math.random() * 270, 10 + Math.random() * 26, 3 + Math.random() * 5);
  }
  // centreline, edge lines
  g.fillStyle = 'rgba(235, 238, 242, 0.85)';
  for (let u = 20; u < 1000; u += 84) g.fillRect(u, 250, 46, 9);
  g.fillStyle = 'rgba(235, 238, 242, 0.5)';
  g.fillRect(0, 26, 1024, 6);
  g.fillRect(0, 480, 1024, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const runway = new THREE.Mesh(
  new THREE.PlaneGeometry(220, 48),
  new THREE.MeshStandardMaterial({ map: runwayTexture(), roughness: 0.34, metalness: 0.05 })
);
runway.rotation.x = -Math.PI / 2;
runway.position.set(-30, 0.01, 0);
scene.add(runway);

const grass = new THREE.Mesh(
  new THREE.PlaneGeometry(900, 900),
  new THREE.MeshStandardMaterial({ color: 0x121a16, roughness: 1 })
);
grass.rotation.x = -Math.PI / 2;
grass.position.y = -0.05;
scene.add(grass);

const approachLights = [];
for (let i = 0; i < 16; i++) {
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), lampMat(0xffe9b8, 2.6));
  l.position.set(-2 - i * 4, 0.12, 0);
  scene.add(l);
  approachLights.push(l);
}
for (const dz of [-2.4, -1.2, 1.2, 2.4]) {
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), lampMat(0x4dff88, 2.6));
  l.position.set(6.5, 0.12, dz);
  scene.add(l);
}
for (const dz of [-9, -8.4, -7.8, -7.2]) {
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), lampMat(0xff5340, 2.2));
  l.position.set(6.5, 0.12, dz);
  scene.add(l);
}

// Landing light pool that travels under the nose.
function radialTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 8, 128, 128, 126);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const pool = new THREE.Mesh(
  new THREE.PlaneGeometry(8, 12),
  new THREE.MeshBasicMaterial({
    map: radialTexture('rgba(255, 226, 168, 0.75)', 'rgba(255, 226, 168, 0)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.3,
  })
);
pool.rotation.x = -Math.PI / 2;
pool.position.y = 0.03;
scene.add(pool);

// --- Tyre smoke --------------------------------------------------------------------------------
const smokeTex = radialTexture('rgba(228, 232, 238, 0.85)', 'rgba(228, 232, 238, 0)');
const puffs = [];
for (let i = 0; i < 34; i++) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
  sprite.visible = false;
  scene.add(sprite);
  puffs.push({ sprite, seed: (i * 0.618) % 1 });
}

// --- Lights ------------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight(0x4b5a70, 0x0e1216, 0.85));
const sun = new THREE.DirectionalLight(0xe3ecf7, 1.15);
sun.position.set(-16, 24, 12);
scene.add(sun);
const landingLight = new THREE.PointLight(0xffdf9e, 60, 30, 2);
scene.add(landingLight);
scene.traverse((o) => {
  if (o.isMesh && o.material && o.material.envMapIntensity !== undefined) {
    o.material.envMapIntensity = o.material === runway.material ? 0.9 : 0.4;
  }
});

// --- Scroll driver -----------------------------------------------------------------------------
const move = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      railReadout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(railFill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { p: 1, ease: 'none', duration: 1 }, 0);

// --- Per-frame state ---------------------------------------------------------------------------
function apply(p) {
  const jetY = keyLerp(ALT_KEYS, p);
  const jetX = keyLerp(JET_X_KEYS, p);
  jet.position.set(jetX, jetY, 0);
  jet.rotation.z = -keyLerp(PITCH_KEYS, p); // nose toward -x, so negative z rotation pitches up
  camera.position.set(...keyLerpV(CAM_POS_KEYS, p));
  camera.lookAt(...keyLerpV(CAM_LOOK_KEYS, p));

  const slat = stepped(p, SLAT_STEPS);
  const flap = stepped(p, FLAP_STEPS);
  for (const slatMesh of slatMeshes) {
    slatMesh.visible = slat > 0.02;
    slatMesh.position.x = 0.5 - slat * 1.7; // slides forward out of the leading edge
    slatMesh.position.y = 0.02 - slat * 0.7; // and droops below the surface
    slatMesh.rotation.z = slat;
  }
  for (const { flap: f, vane } of flapMeshes) {
    f.position.x = 0.78 + flap * 0.85;
    f.rotation.z = -flap;
    vane.position.x = 0.66 + flap * 0.85;
    vane.position.y = -0.015 + flap * 0.16;
    vane.rotation.z = -flap * 0.55;
  }

  const g = smooth01((p - GEAR_AT[0]) / (GEAR_AT[1] - GEAR_AT[0]));
  for (const leg of gearLegs) {
    leg.visible = g > 0.02;
    leg.rotation.z = leg === noseGear ? -1.6 * (1 - g) : -1.9 * (1 - g);
  }
  for (const bogie of bogies) bogie.rotation.z = 1.25 * (1 - g);

  const flex = keyLerp(FLEX_KEYS, p);
  for (const { group, side } of wingAssemblies) group.rotation.z = flex * side;

  // Landing light pool and the moving point light under the nose.
  const low = smooth01((3.4 - jetY) / 1.3);
  pool.position.set(jetX - 3.4, 0.03, 0);
  pool.material.opacity = 0.22 + 0.4 * low;
  landingLight.position.set(jetX - 1.8, 1.6, 0);
  landingLight.intensity = 30 + 50 * low;

  // Tyre smoke: a pure function of progress so the captured frames agree with the geometry.
  const s = smooth01((p - SMOKE_AT) / 0.09);
  for (const { sprite, seed } of puffs) {
    if (s <= 0.02) {
      sprite.visible = false;
      continue;
    }
    sprite.visible = true;
    const tau = 0.35 + s * (0.3 + seed * 0.35);
    const side = seed > 0.5 ? 1 : -1;
    sprite.position.set(
      jetX + 0.9 + side * 0.3 + tau * (1.1 + seed * 0.9),
      0.25 + tau * 0.9,
      side * 1.15 + (seed - 0.5) * 0.8
    );
    const sc = 0.7 + tau * 1.7;
    sprite.scale.set(sc, sc, 1);
    sprite.material.opacity = 0.55 * Math.min(1, tau * 5) * Math.max(0.3, 1 - tau / 1.7);
  }

  // HUD: every value derives from the same progress the geometry uses.
  const ra = Math.max(0, Math.round((jetY - 2.16) * 100));
  raOut.textContent = `${ra} FT`;
  const clicks = FLAP_STEPS.filter(([at]) => p >= at - 0.005).length;
  flapOut.textContent = ['0', '1', '2', 'FULL'][clicks];
  gearOut.textContent = g < 0.02 ? 'UP' : g > 0.98 ? 'DOWN' : 'TRANSIT';
  stateOut.textContent = p > 0.93 ? 'TOUCHDOWN' : p > 0.44 ? 'FULL · GEAR DOWN' : 'ON THE GLIDE';
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

apply(0);
renderer.render(scene, camera);
renderer.setAnimationLoop(() => {
  apply(move.p);
  renderer.render(scene, camera);
});
