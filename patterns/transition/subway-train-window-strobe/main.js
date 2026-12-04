/**
 * Subway train window strobe. Dispatching shakes the frame, a lit train thunders across with
 * its windows flickering while the foreground pillars strobe past faster than the train moves,
 * and a strobe flash hides the instant the next station locks in behind it. The back control
 * runs the whole passage in reverse and relocks the first station.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRAIN = { from: -110, to: 110, dur: 1.7, ease: 'power1.in' }; // the pass-through
const PILLARS = { from: '22vw', to: '-175vw', at: 0, dur: 1.45, ease: 'power2.inOut' }; // foreground pan
const FLASH = { at: 0.52, peak: 0.95, decay: 0.3 }; // hides the station swap
const SWAP_AT = 0.56; // where the next station locks in
const SHAKE = { y: 5, step: 0.07, times: 7 }; // dispatch rumble
const STROBE = { px: -1680, dur: 0.9 }; // window flicker loop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const train = document.querySelector('[data-train]');
const windows = document.querySelector('.windows');
const pillars = document.querySelector('[data-pillars]');
const flash = document.querySelector('[data-flash]');
const stationA = document.querySelector('[data-station-a]');
const stationB = document.querySelector('[data-station-b]');

gsap.set(train, { xPercent: TRAIN.from });
gsap.set(stationB, { autoAlpha: 0 });

// The windows flicker for as long as the train is in frame.
const strobe = gsap.fromTo(
  windows,
  { backgroundPosition: '0px 0px' },
  { backgroundPosition: `${STROBE.px}px 0px`, duration: STROBE.dur, ease: 'none', repeat: -1, paused: true }
);

const tl = gsap.timeline({
  paused: true,
  onStart: () => strobe.play(0),
  onComplete: () => strobe.pause(),
});
tl.fromTo(stage, { y: 0 }, { y: SHAKE.y, duration: SHAKE.step, repeat: SHAKE.times, yoyo: true, ease: 'none' }, 0);
tl.fromTo(train, { xPercent: TRAIN.from }, { xPercent: TRAIN.to, duration: TRAIN.dur, ease: TRAIN.ease }, 0);
tl.fromTo(pillars, { x: PILLARS.from }, { x: PILLARS.to, duration: PILLARS.dur, ease: PILLARS.ease }, PILLARS.at);
tl.to(flash, { opacity: FLASH.peak, duration: 0.06, ease: 'none' }, FLASH.at);
tl.to(flash, { opacity: 0, duration: FLASH.decay, ease: 'power2.out' }, FLASH.at + 0.06);
// .set tweens so the swap also rewinds when the timeline is reversed.
tl.set(stationA, { autoAlpha: 0 }, SWAP_AT);
tl.set(stationB, { autoAlpha: 1 }, SWAP_AT);

let busy = false;
function play() {
  if (busy) return;
  busy = true;
  tl.play(0);
}
tl.eventCallback('onComplete', () => {
  busy = false;
});
tl.eventCallback('onReverseComplete', () => {
  strobe.pause();
  busy = false;
});

document.querySelector('[data-dispatch]').addEventListener('click', play);
document.querySelector('[data-back]').addEventListener('click', () => {
  if (!busy) {
    busy = true;
    tl.reverse();
  }
});
