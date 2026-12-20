/**
 * Acronym collapse. A title-case phrase holds the stage; its lowercase letters fade,
 * the five capitals gather into a tight ember cluster, then lock into one bold
 * initialism. A hairline draws beneath the seal and the full expansion slides in
 * under it. One GSAP timeline per run; every beat is keyed to the tunables below.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FADE_RESTS_AT = 1.6; // s the lowercase letters begin to fade
const GATHER_AT = 1.75; // s the capitals leave their words
const GATHER_TIME = 1.2; // s the capitals spend gathering into the cluster
const SEASON = 0.55; // how tightly the capitals bunch before the lock
const LOCK_AT = 2.95; // s the cluster snaps into the initialism
const LOCK_TIME = 0.37; // s the lock takes
const RULE_AT = 3.34; // s the hairline draws
const EXPANSION_AT = 3.52; // s the expansion slides beneath the hairline
const HOLD_SEAL = 4.6; // s the sealed state holds before the loop turns over
const FADE_LOOP = 0.45; // s of crossfade between runs
const GATHER_WEIGHT = 640; // weight of a capital mid-gather
const EMBER = '#ff8a50';
const INK = '#ece7dc';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const block = document.querySelector('.block');
const phrase = document.querySelector('.phrase');
const seal = document.querySelector('.seal');
const rule = document.querySelector('.hairline');
const expansion = document.querySelector('.expansion');
const sealLetters = [...seal.querySelectorAll('span')];
const rests = [...phrase.querySelectorAll('.rest')];
const caps = [...phrase.querySelectorAll('.cap')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let flyers = [];
let timeline = null;
let generation = 0;

function resetVisualState() {
  flyers.forEach((flyer) => flyer.remove());
  flyers = [];
  gsap.set(caps, { clearProps: 'visibility' });
  gsap.set(rests, { autoAlpha: 1 });
  gsap.set(seal, { autoAlpha: 0 });
  gsap.set(rule, { scaleX: 0 });
  gsap.set(expansion, { autoAlpha: 0, y: 16 });
}

/* Clone each capital into an absolutely positioned flyer at its exact spot, then hide
   the inline original, so the capitals can fly without disturbing the phrase's layout. */
function makeFlyers() {
  const stageBox = stage.getBoundingClientRect();
  const phraseFS = parseFloat(getComputedStyle(caps[0]).fontSize);
  caps.forEach((cap) => {
    const box = cap.getBoundingClientRect();
    const flyer = document.createElement('span');
    flyer.className = 'flyer';
    flyer.textContent = cap.textContent;
    flyer.style.fontSize = phraseFS + 'px';
    flyer.style.left = box.left - stageBox.left + 'px';
    flyer.style.top = box.top - stageBox.top + 'px';
    stage.appendChild(flyer);
    flyers.push(flyer);
    cap.style.visibility = 'hidden';
  });
  return phraseFS;
}

function build() {
  if (timeline) timeline.kill();
  const gen = generation;
  resetVisualState();
  const phraseFS = makeFlyers();

  // The hairline and the expansion sit under the seal, in the stage's own space.
  const sealBox = seal.getBoundingClientRect();
  const stageBox = stage.getBoundingClientRect();
  const ruleY = sealBox.bottom - stageBox.top + Math.round(phraseFS * 0.42);
  rule.style.top = ruleY + 'px';
  expansion.style.top = ruleY + 20 + 'px';

  // Slots are the seal letters' real boxes; the gather pulls each flyer toward the
  // seal's centre first, so the capitals visibly shrink together before the lock.
  const slots = sealLetters.map((el) => {
    const box = el.getBoundingClientRect();
    return {
      cx: box.left - stageBox.left + box.width / 2,
      cy: box.top - stageBox.top + box.height / 2,
      h: box.height,
    };
  });

  const tl = gsap.timeline({ onComplete: () => { if (gen === generation) build(); } });

  tl.to(rests, { autoAlpha: 0, duration: 0.4, stagger: 0.045, ease: 'power1.out' }, FADE_RESTS_AT);

  flyers.forEach((flyer, i) => {
    const capBox = caps[i].getBoundingClientRect();
    const baseCx = capBox.left - stageBox.left + capBox.width / 2;
    const baseCy = capBox.top - stageBox.top + capBox.height / 2;
    const slot = slots[i];
    const scale = slot.h / capBox.height;
    const gatherX = slot.cx + (baseCx - slot.cx) * SEASON - baseCx;
    const gatherY = slot.cy + (baseCy - slot.cy) * SEASON - baseCy;
    gsap.set(flyer, { transformOrigin: '50% 60%', color: INK });
    tl.to(
      flyer,
      {
        x: gatherX,
        y: gatherY,
        scale: scale * SEASON,
        color: EMBER,
        fontWeight: GATHER_WEIGHT,
        duration: GATHER_TIME,
        ease: 'power2.inOut',
      },
      GATHER_AT
    );
    tl.to(
      flyer,
      {
        x: slot.cx - baseCx,
        y: slot.cy - baseCy,
        scale,
        fontWeight: 900,
        fontStretch: '100%',
        duration: LOCK_TIME,
        ease: 'back.out(1.6)',
      },
      LOCK_AT
    );
  });

  tl.add(() => {
    if (gen !== generation) return;
    gsap.set(flyers, { autoAlpha: 0 });
    gsap.set(seal, { autoAlpha: 1 });
  }, LOCK_AT + LOCK_TIME);

  tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.24, ease: 'power3.out' }, RULE_AT);
  tl.fromTo(expansion, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power3.out' }, EXPANSION_AT);

  const fadeAt = LOCK_AT + LOCK_TIME + HOLD_SEAL;
  tl.to(block, { autoAlpha: 0, duration: FADE_LOOP, ease: 'power1.inOut' }, fadeAt);
  tl.add(() => { if (gen === generation) resetVisualState(); }, fadeAt + FADE_LOOP);
  tl.to(block, { autoAlpha: 1, duration: FADE_LOOP, ease: 'power1.out' }, fadeAt + FADE_LOOP + 0.05);

  timeline = tl;
}

if (reduced) {
  gsap.set(phrase, { autoAlpha: 0 });
  gsap.set(seal, { autoAlpha: 1 });
  gsap.set(rule, { scaleX: 1 });
  gsap.set(expansion, { autoAlpha: 1, y: 0 });
} else {
  document.fonts.ready.then(() => build());
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (reduced) return;
    generation += 1;
    resetVisualState();
    build();
  }, 180);
});
