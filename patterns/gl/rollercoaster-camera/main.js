/**
 * POV camera on a rollercoaster track.
 *
 * The track is one Catmull-Rom spline; the scrubbed timeline drives a single progress value
 * and the camera sits on the track looking down the tangent, banking into turns from the
 * change of heading and widening its field of view on descents. Ties, twin rails and
 * supports are generated from the same curve, so nothing can drift apart.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.4; // seconds the ride lags behind the scroll
const POINTS = [
  // x, y, z control points of the track: lift hill, crest, big drop, camel backs, final rise
  [0, 6, 0],
  [0, 9.2, -14],
  [0, 13.5, -26],
  [0.6, 4.2, -44],
  [6, 7.6, -58],
  [10, 5.4, -72],
  [4, 9.2, -86],
  [-4, 5.2, -100],
  [-9, 8.6, -114],
  [-4, 4.6, -128],
  [2, 7.2, -142],
  [2, 8.6, -158],
];
const ROLL_GAIN = 13; // how strongly the camera banks into a turn
const FOV_BASE = 58; // field of view on flat track
const FOV_DROP = 24; // extra field of view at the steepest descent
const AHEAD = 6; // how far down the track the camera looks
const EYE = 0.9; // camera height above the rails
const RIDE_END = 0.96; // stop the ride short of the last spline point so track stays ahead
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const altEl = document.querySelector('[data-alt]');
const spdEl = document.querySelector('[data-spd]');
const fillEl = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// Fog and background share the exact horizon colour so the dunes melt into the sunset.
const HORIZON = '#e8945a';
const scene = new THREE.Scene();
scene.background = new THREE.Color(HORIZON);
scene.fog = new THREE.Fog(HORIZON, 60, 220);

const camera = new THREE.PerspectiveCamera(FOV_BASE, window.innerWidth / window.innerHeight, 0.1, 500);

scene.add(new THREE.HemisphereLight('#8a5a7e', '#4a3038', 0.55));
const sun = new THREE.DirectionalLight('#ffc9a0', 2.2);
sun.position.set(-30, 26, -150);
scene.add(sun);

// Sky dome with a gradient and a low sun, unaffected by fog.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(300, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color('#241d3d') },
      mid: { value: new THREE.Color('#b0527a') },
      low: { value: new THREE.Color(HORIZON) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 top;
      uniform vec3 mid;
      uniform vec3 low;
      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 c = mix(low, mid, smoothstep(0.5, 0.62, h));
        c = mix(c, top, smoothstep(0.62, 0.92, h));
        float sun = pow(max(dot(dir, normalize(vec3(-0.35, 0.1, -0.92))), 0.0), 30.0);
        c += vec3(1.0, 0.65, 0.35) * sun * 0.6;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
);
scene.add(sky);

const curve = new THREE.CatmullRomCurve3(POINTS.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
const frames = curve.computeFrenetFrames(400, false);
const frameAt = (u) => frames.normals[Math.min(400, Math.round(u * 400))];

// Track: a central spine tube, two rails offset along the normals, ties and supports.
scene.add(
  new THREE.Mesh(
    new THREE.TubeGeometry(curve, 400, 0.14, 8, false),
    new THREE.MeshStandardMaterial({ color: '#54454b', roughness: 0.5, metalness: 0.35 })
  )
);
[-0.42, 0.42].forEach((offset) => {
  const pts = [];
  for (let i = 0; i <= 400; i++) {
    const u = i / 400;
    pts.push(curve.getPointAt(u).addScaledVector(frameAt(u), offset));
  }
  const rail = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 380, 0.05, 6, false),
    new THREE.MeshStandardMaterial({ color: '#d9cfc2', roughness: 0.35, metalness: 0.6 })
  );
  scene.add(rail);
});

const TIES = 160;
const ties = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1.3, 0.06, 0.3),
  new THREE.MeshStandardMaterial({ color: '#3a2f34', roughness: 0.8, metalness: 0.2 }),
  TIES
);
const dummy = new THREE.Object3D();
const basis = new THREE.Matrix4();
for (let i = 0; i < TIES; i++) {
  const u = i / (TIES - 1);
  const idx = Math.min(400, Math.round(u * 400));
  dummy.position.copy(curve.getPointAt(u)).addScaledVector(frames.binormals[idx], -0.18);
  basis.makeBasis(frames.normals[idx], frames.binormals[idx], frames.tangents[idx]);
  dummy.quaternion.setFromRotationMatrix(basis);
  dummy.updateMatrix();
  ties.setMatrixAt(i, dummy.matrix);
}
scene.add(ties);

const duneY = (x, z) =>
  1.5 * Math.sin(x * 0.045) * Math.cos(z * 0.036) + 0.9 * Math.sin(x * 0.11 + 1.7) * Math.sin(z * 0.083 + 0.4);

const supports = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(0.09, 0.14, 1, 10),
  new THREE.MeshStandardMaterial({ color: '#5a4a4e', roughness: 0.6, metalness: 0.3 }),
  41
);
let used = 0;
for (let i = 0; i <= 40; i++) {
  const p = curve.getPointAt(i / 40);
  if (p.y <= 3.2) continue;
  const gy = duneY(p.x, p.z);
  const h = p.y - gy;
  dummy.position.set(p.x, gy + h / 2, p.z);
  dummy.scale.set(1, h, 1);
  dummy.rotation.set(0, 0, 0);
  dummy.quaternion.identity();
  dummy.updateMatrix();
  supports.setMatrixAt(used++, dummy.matrix);
}
supports.count = used;
scene.add(supports);

// Low-poly dusk dunes.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(560, 560, 110, 110),
  new THREE.MeshStandardMaterial({ color: '#4a3440', roughness: 1, metalness: 0, flatShading: true })
);
ground.geometry.rotateX(-Math.PI / 2);
{
  const gp = ground.geometry.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, duneY(gp.getX(i), gp.getZ(i)));
  gp.needsUpdate = true;
  ground.geometry.computeVertexNormals();
}
scene.add(ground);

// A few rocks well clear of the track.
let rockSeed = 5;
const rockRandom = () => {
  rockSeed = (rockSeed * 16807) % 2147483647;
  return rockSeed / 2147483647;
};
for (let i = 0; i < 7; i++) {
  let x = 0;
  let z = 0;
  for (let attempt = 0; attempt < 12; attempt++) {
    x = (rockRandom() - 0.5) * 160;
    z = -20 - rockRandom() * 160;
    if (Math.abs(x) > 20 || z < -170 || z > 14) break;
  }
  const rock = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.6 + rockRandom() * 2.4, 0),
    new THREE.MeshStandardMaterial({ color: '#5b4448', roughness: 1, flatShading: true })
  );
  rock.position.set(x, duneY(x, z) + 0.4, z);
  rock.rotation.set(rockRandom() * 0.6, rockRandom() * Math.PI, rockRandom() * 0.6);
  scene.add(rock);
}

// Station under the start of the track.
{
  const p0 = curve.getPointAt(0);
  const idx = 0;
  const basis0 = new THREE.Matrix4().makeBasis(frames.normals[idx], frames.binormals[idx], frames.tangents[idx]);
  const q0 = new THREE.Quaternion().setFromRotationMatrix(basis0);
  const stationMat = new THREE.MeshStandardMaterial({ color: '#4a3a40', roughness: 0.7, metalness: 0.2 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.5, 9), stationMat);
  slab.position.copy(p0).addScaledVector(frames.binormals[idx], -1.1);
  slab.position.y -= 0.55;
  slab.quaternion.copy(q0);
  scene.add(slab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.25, 10), new THREE.MeshStandardMaterial({ color: '#2e262c', roughness: 0.8 }));
  roof.position.copy(p0).addScaledVector(frames.binormals[idx], -1.1);
  roof.position.y += 2.6;
  roof.quaternion.copy(q0);
  scene.add(roof);
  [[-1.9, -3.8], [1.9, -3.8], [-1.9, 3.8], [1.9, 3.8]].forEach(([nx, tz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 8), stationMat);
    const base = p0.clone().addScaledVector(frames.normals[idx], nx).addScaledVector(frames.tangents[idx], tz);
    const gy = duneY(base.x, base.z);
    const topY = p0.y + 2.5;
    post.scale.y = topY - gy;
    post.position.set(base.x, gy + (topY - gy) / 2, base.z);
    scene.add(post);
  });
}

// --- Scroll -----------------------------------------------------------------------------------
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold while on a beat and crossfade while travelling, on the same 0-1 timeline.
const stops = [0.0, 0.34, 0.72];
captions.forEach((caption, i) => {
  const stop = stops[i];
  const last = i === captions.length - 1;
  if (i > 0) {
    timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.1, ease: 'power2.out' }, stop);
  }
  if (!last) {
    timeline.to(caption, { autoAlpha: 0, yPercent: -12, duration: 0.08, ease: 'power2.in' }, stop + 0.3);
  } else {
    timeline.to(caption, { autoAlpha: 0, duration: 0.1 }, 0.96);
  }
});

const pos = new THREE.Vector3();
const tan = new THREE.Vector3();
const look = new THREE.Vector3();
const t1 = new THREE.Vector3();
const t2 = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const p = Math.min(1, Math.max(0, move.progress)) * RIDE_END;
  curve.getPointAt(p, pos);
  curve.getTangentAt(Math.max(0.001, p), tan);
  camera.position.copy(pos).add(new THREE.Vector3(0, EYE, 0));
  look.copy(pos).addScaledVector(tan, AHEAD);
  camera.lookAt(look);

  // Bank into turns from the change of heading, then roll around the view axis.
  curve.getTangentAt(Math.max(0.001, p - 0.004), t1);
  curve.getTangentAt(Math.min(1, p + 0.004), t2);
  let dh = Math.atan2(t2.x, t2.z) - Math.atan2(t1.x, t1.z);
  dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  camera.rotateZ(THREE.MathUtils.clamp(-dh * ROLL_GAIN, -0.35, 0.35));

  // Widen the lens on descents for a speed rush.
  camera.fov = FOV_BASE + Math.max(0, -tan.y) * FOV_DROP;
  camera.updateProjectionMatrix();

  const alt = (pos.y + EYE) * 3;
  const speed = 34 + Math.max(0, -tan.y) * 160;
  altEl.textContent = String(Math.round(alt)).padStart(3, '0') + ' m';
  spdEl.textContent = String(Math.round(speed)).padStart(3, '0');

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
