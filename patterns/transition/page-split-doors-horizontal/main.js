/**
 * Split doors. The viewport halves each carry one half of the current page, written once as
 * a template and stamped into both panels. A red seam zips across first, then the top half
 * slides left and the bottom half slides right like elevator doors, revealing the next page
 * behind them. The doors slide shut again to return.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SEAM_SECONDS = 0.4; // red seam zipping across
const DOOR_SECONDS = 1.95; // the halves sliding apart or shut
const DOOR_DELAY = 0.3; // the seam leads the doors by this much
const OVERLAP_PX = 2; // the two halves overlap by this much to kill the centre hairline
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const viewB = document.querySelector('[data-view-b]');
const doorTop = document.querySelector('[data-door-top]');
const doorBottom = document.querySelector('[data-door-bottom]');
const plateTop = document.querySelector('[data-plate-top]');
const plateBottom = document.querySelector('[data-plate-bottom]');
const seam = document.querySelector('[data-seam]');
const templateA = document.querySelector('[data-template="a"]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const button = document.querySelector('[data-next]');

plateTop.appendChild(templateA.content.cloneNode(true));
plateBottom.appendChild(templateA.content.cloneNode(true));

function layout() {
  const height = window.innerHeight;
  const doorH = Math.ceil(height / 2) + OVERLAP_PX;
  doorTop.style.height = `${doorH}px`;
  doorBottom.style.height = `${doorH}px`;
  doorBottom.style.top = `${height - doorH}px`;
  for (const plate of [plateTop, plateBottom]) plate.style.height = `${height}px`;
  plateTop.style.top = '0px';
  plateBottom.style.top = `${-(height - doorH)}px`;
}

let onA = true;
let busy = false;

function finish(opened) {
  busy = false;
  onA = !onA;
  label.textContent = onA ? 'What opens next' : 'Back to Terra Firma';
  arrow.textContent = onA ? '→' : '←';
  if (!opened) viewB.style.visibility = 'hidden';
}

function play() {
  if (busy) return;
  busy = true;
  const opened = onA; // doors part when leaving the cover page
  if (opened) viewB.style.visibility = 'visible';
  const tl = gsap.timeline({ onComplete: () => finish(opened) });
  tl.to(seam, { scaleX: 1, duration: SEAM_SECONDS, ease: 'power2.out' }, 0);
  if (opened) {
    tl.to(doorTop, { xPercent: -104, duration: DOOR_SECONDS, ease: EASE }, DOOR_DELAY)
      .to(doorBottom, { xPercent: 104, duration: DOOR_SECONDS, ease: EASE }, DOOR_DELAY)
      .to(seam, { autoAlpha: 0, duration: 0.25 }, DOOR_DELAY + DOOR_SECONDS - 0.3);
  } else {
    tl.to(doorTop, { xPercent: 0, duration: DOOR_SECONDS, ease: EASE }, DOOR_DELAY - 0.05)
      .to(doorBottom, { xPercent: 0, duration: DOOR_SECONDS, ease: EASE }, DOOR_DELAY - 0.05)
      .to(seam, { scaleX: 0, duration: 0.3, ease: 'power2.in' }, DOOR_DELAY + DOOR_SECONDS - 0.1);
  }
}

window.addEventListener('resize', layout);
layout();
button.addEventListener('click', play);
