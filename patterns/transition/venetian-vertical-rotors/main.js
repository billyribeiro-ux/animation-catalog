/**
 * Venetian vertical rotors: ten tall vertical 3D blade prisms rotate 90 degrees around their
 * vertical axis in staggered sequence, swinging outgoing scene slices away while incoming
 * scene slices turn flush into the viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLADE_COUNT = 10; // number of tall vertical rotating blades
const BLADE_DURATION = 1.05; // seconds for one blade to complete its 90-degree turn
const STAGGER = 0.11; // seconds between successive blades
const EASE = 'power3.inOut'; // rotation curve for each vertical rotor
const SHADE_MAX = 0.52; // peak shadow opacity on retreating / emerging 3D blade faces
// ---------------------------------------------------------------------------------------------

const base = document.querySelector('[data-base]');
const rotorStage = document.querySelector('[data-rotor-stage]');
const topbar = document.querySelector('[data-topbar]');
const indexLabel = document.querySelector('[data-index-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const templates = [...document.querySelectorAll('template[data-scene]')];

const META = [
  { dark: false, index: 'Plate 01 / 02', nextLabel: 'Rotate to Plate 02', bg: '#f3efe6' },
  { dark: true, index: 'Plate 02 / 02', nextLabel: 'Rotate to Plate 01', bg: '#101318' },
];

let active = 0;
let busy = false;
let halfW = 64;

const blades = [];

function buildRotors() {
  rotorStage.innerHTML = '';
  blades.length = 0;
  for (let i = 0; i < BLADE_COUNT; i++) {
    const slot = document.createElement('div');
    slot.className = 'blade-slot';
    slot.style.setProperty('--i', String(i));

    const rotor = document.createElement('div');
    rotor.className = 'rotor';

    const front = document.createElement('div');
    front.className = 'face face--front';
    const frontInner = document.createElement('div');
    frontInner.className = 'face__inner';
    const frontShade = document.createElement('div');
    frontShade.className = 'face__shade';
    const frontEdge = document.createElement('div');
    frontEdge.className = 'face__edge';
    front.append(frontInner, frontShade, frontEdge);

    const side = document.createElement('div');
    side.className = 'face face--side';
    const sideInner = document.createElement('div');
    sideInner.className = 'face__inner';
    const sideShade = document.createElement('div');
    sideShade.className = 'face__shade';
    const sideEdge = document.createElement('div');
    sideEdge.className = 'face__edge';
    side.append(sideInner, sideShade, sideEdge);

    rotor.append(front, side);
    slot.append(rotor);
    rotorStage.append(slot);
    blades.push({ rotor, frontInner, sideInner, frontShade, sideShade });
  }
}

function measure() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const bladeW = vw / BLADE_COUNT;
  halfW = bladeW / 2;
  rotorStage.style.setProperty('--vw', `${vw}px`);
  rotorStage.style.setProperty('--vh', `${vh}px`);
  rotorStage.style.setProperty('--blade-w', `${bladeW}px`);
  rotorStage.style.setProperty('--half-w', `${halfW}px`);
  if (!busy) {
    blades.forEach(({ rotor }) => {
      gsap.set(rotor, { z: -halfW, rotationY: 0 });
    });
  }
}

function mountBase(sceneIdx) {
  base.innerHTML = '';
  base.appendChild(templates[sceneIdx].content.cloneNode(true));
  document.documentElement.style.background = META[sceneIdx].bg;
  document.body.style.background = META[sceneIdx].bg;
}

function populateFaces(fromIdx, toIdx) {
  blades.forEach(({ frontInner, sideInner, frontShade, sideShade, rotor }) => {
    frontInner.innerHTML = '';
    sideInner.innerHTML = '';
    frontInner.appendChild(templates[fromIdx].content.cloneNode(true));
    sideInner.appendChild(templates[toIdx].content.cloneNode(true));
    gsap.set(rotor, { z: -halfW, rotationY: 0 });
    gsap.set(frontShade, { opacity: 0 });
    gsap.set(sideShade, { opacity: SHADE_MAX });
  });
}

function triggerTransition() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;

  populateFaces(from, to);
  rotorStage.classList.add('is-running');
  mountBase(to);

  const tl = gsap.timeline({
    onComplete() {
      active = to;
      busy = false;
      rotorStage.classList.remove('is-running');
    },
  });

  blades.forEach(({ rotor, frontShade, sideShade }, i) => {
    const start = i * STAGGER;
    tl.to(rotor, { rotationY: -90, duration: BLADE_DURATION, ease: EASE }, start);
    tl.to(frontShade, { opacity: SHADE_MAX, duration: BLADE_DURATION, ease: EASE }, start);
    tl.to(sideShade, { opacity: 0, duration: BLADE_DURATION, ease: EASE }, start);
  });

  const midTime = (BLADE_COUNT * STAGGER + BLADE_DURATION) * 0.45;
  tl.call(() => {
    topbar.classList.toggle('is-dark', META[to].dark);
    trigger.classList.toggle('is-dark', META[to].dark);
    indexLabel.textContent = META[to].index;
    triggerLabel.textContent = META[to].nextLabel;
  }, [], midTime);
}

buildRotors();
measure();
mountBase(active);
window.addEventListener('resize', measure);
trigger.addEventListener('click', triggerTransition);
