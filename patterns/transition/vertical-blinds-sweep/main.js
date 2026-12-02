/**
 * Vertical blinds sweep.
 *
 * Twelve 3D vertical louver slats carry aligned slices of a dark scene on their front faces and
 * a light scene on their back faces. Clicking cascades a 180-degree Y-axis rotation across the
 * twelve slats so each louver turns edge-on through 90 degrees before locking into the opposite
 * lighting state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLIND_COUNT = 12; // number of vertical 3D louver slats across the viewport
const FLIP_DURATION = 1.05; // seconds for an individual blind to complete its flip
const CASCADE_STAGGER = 0.085; // seconds between adjacent blinds across the wave
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const SCENES = [
  {
    theme: 'scene--dark',
    kicker: 'Nordic Facade Lab · 01',
    title: 'Shadow<br /><em>Louver</em>',
    copy: 'Twelve anodized timber-clad blades pivot in sequence along the west elevation, closing the studio into a quiet dusk study when evening glare peaks.',
    image: '/assets/abstract-03.jpg',
    alt: 'High contrast linear architectural shadow study',
    specs: [
      ['Slats', '12 Vertical'],
      ['Pitch', '90° Sweep'],
      ['Luminance', '140 lux'],
    ],
    status: '12 Louvers · Night Mode',
    button: 'Rotate Blinds to Daylight',
  },
  {
    theme: 'scene--light',
    kicker: 'Nordic Facade Lab · 02',
    title: 'Daylight<br /><em>Aperture</em>',
    copy: 'Pivoting each louver back across the vertical axis floods the drafting tables with reflected northern light while preserving clean architectural sightlines.',
    image: '/assets/abstract-05.jpg',
    alt: 'Soft warm layered architectural mineral tones',
    specs: [
      ['Slats', '12 Vertical'],
      ['Pitch', '180° Open'],
      ['Luminance', '820 lux'],
    ],
    status: '12 Louvers · Daylight Mode',
    button: 'Rotate Blinds to Night',
  },
];

function sceneMarkup(scene) {
  return `
    <section class="scene ${scene.theme}">
      <div>
        <p class="kicker">${scene.kicker}</p>
        <h1>${scene.title}</h1>
        <p class="copy">${scene.copy}</p>
        <div class="metrics">
          ${scene.specs.map(([k, v]) => `<div><small>${k}</small>${v}</div>`).join('')}
        </div>
      </div>
      <div class="visual">
        <img src="${scene.image}" alt="${scene.alt}" />
      </div>
    </section>
  `;
}

const container = document.querySelector('[data-blinds]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const status = document.querySelector('[data-status]');

const darkHTML = sceneMarkup(SCENES[0]);
const lightHTML = sceneMarkup(SCENES[1]);

const slats = [];
for (let i = 0; i < BLIND_COUNT; i++) {
  const blind = document.createElement('div');
  blind.className = 'blind';

  const offset = `-${(i * 100) / BLIND_COUNT}vw`;

  const front = document.createElement('div');
  front.className = 'face face--front';
  const frontInner = document.createElement('div');
  frontInner.className = 'face-inner';
  frontInner.style.transform = `translateX(${offset})`;
  frontInner.innerHTML = darkHTML;
  front.appendChild(frontInner);

  const back = document.createElement('div');
  back.className = 'face face--back';
  const backInner = document.createElement('div');
  backInner.className = 'face-inner';
  backInner.style.transform = `translateX(${offset})`;
  backInner.innerHTML = lightHTML;
  back.appendChild(backInner);

  blind.appendChild(front);
  blind.appendChild(back);
  container.appendChild(blind);
  slats.push(blind);
}

let flipped = false;
let busy = false;

function sweepBlinds() {
  if (busy) return;
  busy = true;
  flipped = !flipped;
  container.classList.add('is-flipping');

  gsap.to(slats, {
    rotateY: flipped ? 180 : 0,
    duration: FLIP_DURATION,
    ease: EASE,
    stagger: {
      each: CASCADE_STAGGER,
      from: flipped ? 'start' : 'end',
    },
    onComplete() {
      container.classList.remove('is-flipping');
      const current = SCENES[flipped ? 1 : 0];
      status.textContent = current.status;
      label.textContent = current.button;
      busy = false;
    },
  });
}

trigger.addEventListener('click', sweepBlinds);
