/**
 * Horizontal venetian blinds. Seven full-width slats close one after another down the
 * screen, the view swaps while they are shut under a wordmark, and they reopen
 * top-to-bottom on the next page — the whole curtain travels downward, like pulling a cord.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLATS = 7;
const CLOSE_SECONDS = 0.7; // one slat closing
const OPEN_SECONDS = 0.7; // one slat opening
const STAGGER = 0.06; // seconds between slats
const HOLD = 0.55; // covered beat while the wordmark shows
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const blinds = document.querySelector('[data-blinds]');
const mark = document.querySelector('[data-mark]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const button = document.querySelector('[data-next]');

for (let i = 0; i < SLATS; i++) {
  const slat = document.createElement('div');
  slat.className = `slat ${i % 2 === 0 ? 'tone-a' : 'tone-b'}`;
  slat.style.top = `${(i * 100) / SLATS}%`;
  slat.style.height = `${100 / SLATS + 0.2}%`;
  blinds.appendChild(slat);
}
const slats = [...blinds.children];
gsap.set(slats, { scaleY: 0, transformOrigin: '50% 0%' });

let onA = true;
let busy = false;

function swap() {
  onA = !onA;
  viewA.style.visibility = onA ? 'visible' : 'hidden';
  viewB.style.visibility = onA ? 'hidden' : 'visible';
  label.textContent = onA ? 'View index' : 'Back to Werk 14';
  arrow.textContent = onA ? '→' : '←';
}

function play() {
  if (busy) return;
  busy = true;
  const openAt = CLOSE_SECONDS + (SLATS - 1) * STAGGER + HOLD; // curtain fully shut + hold
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      blinds.style.visibility = 'hidden';
    },
  });
  tl.set(blinds, { visibility: 'visible' }, 0)
    .to(slats, { scaleY: 1, duration: CLOSE_SECONDS, ease: 'power2.inOut', stagger: STAGGER }, 0)
    .fromTo(
      mark,
      { autoAlpha: 0, letterSpacing: '0.3em' },
      { autoAlpha: 1, letterSpacing: '0.55em', duration: 0.35, ease: 'power1.out' },
      openAt - HOLD * 0.55
    )
    .call(swap, null, openAt - HOLD * 0.35)
    .to(
      mark,
      { autoAlpha: 0, letterSpacing: '0.62em', duration: 0.3, ease: 'power1.in' },
      openAt + 0.05
    )
    .set(slats, { transformOrigin: '50% 100%' }, openAt + 0.05)
    .to(
      slats,
      { scaleY: 0, duration: OPEN_SECONDS, ease: 'power2.inOut', stagger: STAGGER },
      openAt + 0.12
    );
}

button.addEventListener('click', play);
