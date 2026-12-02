/**
 * Click raycast highlight.
 *
 * A nine-slab structural array under a slow ambient sway. A click casts a ray from the pointer
 * into the scene; the hit slab ramps an amber emissive highlight, lifts slightly, and a live
 * annotation pinned to the slab's projected position reports its spec while the previous
 * selection relaxes. The canonical pick-an-object interaction for 3D viewers.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RAMP = 1.5; // seconds the highlight takes to reach full strength
const SPACING = 2.6; // grid spacing of the array
const SWAY = 0.5; // amplitude of the ambient camera sway, in world units
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutEl = document.querySelector('[data-readout]');
const hintEl = document.querySelector('[data-hint]');
const tagEl = document.querySelector('[data-tag]');
const tagNameEl = document.querySelector('[data-tag-name]');
const tagSpecEl = document.querySelector('[data-tag-spec]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0e13');
scene.fog = new THREE.FogExp2('#0b0e13', 0.028);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 120);

// -- the array ---------------------------------------------------------------------------------
const HEIGHTS = [
  [2.4, 3.1, 2.6],
  [2.9, 3.8, 2.5],
  [2.3, 3, 3.4],
];
const slabs = [];
const geometryCache = new Map();
HEIGHTS.forEach((row, rowindex) => {
  row.forEach((height, colindex) => {
    if (!geometryCache.has(height)) {
      const geometry = new THREE.BoxGeometry(1.15, height, 0.6);
      geometry.translate(0, height / 2, 0); // origin at the base, so scaling lifts the slab
      geometryCache.set(height, geometry);
    }
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(0.585 + slabs.length * 0.004, 0.25, 0.15 + (slabs.length % 3) * 0.02),
      roughness: 0.42,
      metalness: 0.55,
      emissive: new THREE.Color('#ffb247'),
      emissiveIntensity: 0,
    });
    const slab = new THREE.Mesh(geometryCache.get(height), material);
    slab.position.set((colindex - 1) * SPACING, 0, (rowindex - 1) * SPACING);
    const load = 20 + ((slabs.length * 37) % 70);
    slab.userData = {
      height,
      baseY: 0,
      name: 'Unit ' + String(slabs.length + 1).padStart(2, '0'),
      spec: 'load ' + load + '% · core ' + (30 + ((slabs.length * 53) % 24)) + '° · bay ' + 'ABC'[rowindex] + (colindex + 1),
      selected: false,
    };
    slabs.push(slab);
    scene.add(slab);
  });
});

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  new THREE.MeshStandardMaterial({ color: '#0c1017', roughness: 0.9, metalness: 0.1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.01;
scene.add(ground);
const grid = new THREE.GridHelper(46, 24, '#2b3648', '#1a2230');
scene.add(grid);

scene.add(new THREE.HemisphereLight('#46587a', '#05070c', 0.9));
const key = new THREE.DirectionalLight('#cfe0ff', 2);
key.position.set(6, 9, 4);
scene.add(key);
const ember = new THREE.PointLight('#ff9a4a', 24, 26, 2);
ember.position.set(-5, 4, 5);
scene.add(ember);

// -- picking -----------------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
function pick(clientX, clientY) {
  pointerNdc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(slabs, false);
  return hits.length ? hits[0].object : null;
}

let selected = null;
let hovered = null;
let hinted = false;

function relax(slab) {
  gsap.to(slab.material, { emissiveIntensity: 0, duration: 0.9, ease: 'power2.inOut' });
  gsap.to(slab.scale, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'power2.inOut' });
  slab.userData.selected = false;
}
function select(slab) {
  if (slab === selected) return;
  const previous = selected;
  selected = slab;
  slab.userData.selected = true;
  if (previous) relax(previous);
  gsap.to(slab.material, { emissiveIntensity: 0.85, duration: RAMP, ease: 'power2.out' });
  gsap.to(slab.scale, { x: 1.07, y: 1.05, z: 1.07, duration: RAMP, ease: 'power2.out' });
  tagNameEl.textContent = slab.userData.name;
  tagSpecEl.textContent = slab.userData.spec;
  gsap.fromTo(tagEl, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' });
  readoutEl.innerHTML = 'UNITS 09 · SELECTED <b>' + slab.userData.name + '</b>';
  if (!hinted) {
    hinted = true;
    gsap.to(hintEl, { autoAlpha: 0, duration: 0.4 });
  }
}

window.addEventListener('click', (event) => {
  const hit = pick(event.clientX, event.clientY);
  if (hit) select(hit);
});
window.addEventListener('pointermove', (event) => {
  const hit = pick(event.clientX, event.clientY);
  if (hit === hovered) return;
  if (hovered && !hovered.userData.selected) {
    gsap.to(hovered.material, { emissiveIntensity: 0, duration: 0.5, ease: 'power2.out' });
  }
  hovered = hit;
  if (hovered && !hovered.userData.selected) {
    gsap.to(hovered.material, { emissiveIntensity: 0.28, duration: 0.35, ease: 'power2.out' });
  }
  document.body.style.cursor = hovered ? 'pointer' : '';
});

// -- ambient loop ------------------------------------------------------------------------------
const projected = new THREE.Vector3();
renderer.setAnimationLoop((time) => {
  slabs.forEach((slab, index) => {
    slab.position.y = slab.userData.baseY + Math.sin(time * 0.0008 + index * 1.7) * 0.06;
  });
  camera.position.set(Math.sin(time * 0.00012) * SWAY, 4.6 + Math.sin(time * 0.00009) * 0.15, 10.4);
  camera.lookAt(0, 1.7, 0);
  if (selected) {
    projected.set(selected.position.x, selected.position.y + selected.userData.height * selected.scale.y + 0.35, selected.position.z);
    projected.project(camera);
    tagEl.style.left = ((projected.x * 0.5 + 0.5) * window.innerWidth).toFixed(1) + 'px';
    tagEl.style.top = ((-projected.y * 0.5 + 0.5) * window.innerHeight).toFixed(1) + 'px';
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
