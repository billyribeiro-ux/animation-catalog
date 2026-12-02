/**
 * Split door parting.
 *
 * The active full-bleed view is duplicated into left and right 50vw clipped door halves while the
 * incoming view rests underneath. Clicking ignites the vertical center seam and parts the two
 * halves outward like weighted elevator doors, then seamlessly promotes the exposed view back into
 * the closed doors so the transition can repeat indefinitely.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SEAM_DURATION = 0.24; // seconds the vertical center seam flashes before parting
const PART_DURATION = 1.55; // seconds for the left and right doors to slide completely off-screen
const UNDER_SCALE = 1.07; // starting scale of the exposed panel for subtle depth
const DOOR_EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const SCENES = [
  {
    theme: 'chamber--obsidian',
    code: 'Monolith Hall · Wing 01',
    floor: 'Level B2 · Vault',
    title: 'Chamber of<br /><em>Obsidian</em>',
    copy: 'Brushed bronze sliding partitions enclose the acoustic archive. A central hairline seam divides the elevation into twin counterweighted leaves.',
    image: '/assets/abstract-03.jpg',
    alt: 'Architectural vertical stripe composition in deep shadows',
    button: 'Part Doors · Enter Hall II',
  },
  {
    theme: 'chamber--travertine',
    code: 'Monolith Hall · Wing 02',
    floor: 'Level 04 · Atrium',
    title: 'Gallery of<br /><em>Travertine</em>',
    copy: 'Honed Roman stone slabs rise three stories toward a diffused clerestory skylight, opening immediately once the bronze entrance doors retract.',
    image: '/assets/abstract-06.jpg',
    alt: 'Textured abstract mineral composition in warm tones',
    button: 'Part Doors · Return to Hall I',
  },
];

const under = document.querySelector('[data-under]');
const doorsWrap = document.querySelector('.doors');
const doorLeft = document.querySelector('[data-door-left]');
const doorRight = document.querySelector('[data-door-right]');
const innerLeft = document.querySelector('[data-inner-left]');
const innerRight = document.querySelector('[data-inner-right]');
const seam = document.querySelector('[data-seam]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

function markup(scene) {
  return `
    <section class="chamber ${scene.theme}">
      <img class="chamber-bg" src="${scene.image}" alt="${scene.alt}" />
      <div class="chamber-scrim"></div>
      <header class="chamber-top">
        <span>${scene.code}</span>
        <span>${scene.floor}</span>
      </header>
      <div class="chamber-center">
        <h1>${scene.title}</h1>
        <p>${scene.copy}</p>
      </div>
    </section>
  `;
}

let activeIndex = 0;
let busy = false;

function mount(frontIndex) {
  const backIndex = (frontIndex + 1) % SCENES.length;
  const frontHtml = markup(SCENES[frontIndex]);
  innerLeft.innerHTML = frontHtml;
  innerRight.innerHTML = frontHtml;
  under.innerHTML = markup(SCENES[backIndex]);
  label.textContent = SCENES[frontIndex].button;
  gsap.set([doorLeft, doorRight], { xPercent: 0 });
  gsap.set(under, { scale: UNDER_SCALE });
}

mount(activeIndex);

function partDoors() {
  if (busy) return;
  busy = true;
  doorsWrap.classList.add('is-parting');
  const nextIndex = (activeIndex + 1) % SCENES.length;

  const tl = gsap.timeline({
    onComplete() {
      doorsWrap.classList.remove('is-parting');
      activeIndex = nextIndex;
      mount(activeIndex);
      busy = false;
    },
  });

  // Ignite the vertical center seam right as the latch releases
  tl.fromTo(
    seam,
    { scaleY: 0, opacity: 1 },
    { scaleY: 1, duration: SEAM_DURATION, ease: 'power2.out' },
    0,
  );
  tl.to(seam, { opacity: 0, duration: 0.25, ease: 'power2.in' }, SEAM_DURATION * 0.85);

  // Slide left and right halves apart like counterweighted elevator doors
  tl.to(doorLeft, { xPercent: -100, duration: PART_DURATION, ease: DOOR_EASE }, SEAM_DURATION * 0.45);
  tl.to(doorRight, { xPercent: 100, duration: PART_DURATION, ease: DOOR_EASE }, SEAM_DURATION * 0.45);

  // Exposed full-bleed panel settles forward into focus
  tl.to(under, { scale: 1, duration: PART_DURATION, ease: 'power2.out' }, SEAM_DURATION * 0.45);
}

trigger.addEventListener('click', partDoors);
