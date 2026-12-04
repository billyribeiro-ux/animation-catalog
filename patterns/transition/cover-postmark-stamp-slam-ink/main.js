/**
 * Cover postmark stamp slam. Clicking the corner stamp brings an oversized postmark down from
 * above with a heavy squash, throws an ink splat with satellite droplets where it lands, and
 * the new page unfolds outward from beneath it like a letter opened flat. The postmark and
 * splat stay on the page as decoration; the back control folds the letter and lifts the stamp.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAM = { dur: 0.5, ease: 'power4.in', from: '-46vh', scale: 2.4 }; // the postmark drops
const SPLAT = { at: 0.5, scaleDur: 0.22, drops: 6 }; // ink bloom under the slam
const UNFOLD = { at: 0.85, dur: 1.15, ease: 'power3.inOut' }; // the letter opens outward
const FOLD_START = { inset: '46% 46% 46% 46% round 10px', scale: 0.62 }; // the folded sliver
// ---------------------------------------------------------------------------------------------

const postmark = document.querySelector('[data-postmark]');
const splat = document.querySelector('[data-splat]');
const letter = document.querySelector('[data-letter]');
const blob = splat.querySelector('.blob');
const drops = [...splat.querySelectorAll('.drop')];

gsap.set(letter, { scale: FOLD_START.scale, transformOrigin: '50% 50%' });

const tl = gsap.timeline({ paused: true });
tl.fromTo(
  postmark,
  { autoAlpha: 0, y: SLAM.from, scale: SLAM.scale },
  { autoAlpha: 1, y: 0, scale: 1, duration: SLAM.dur, ease: SLAM.ease },
  0
);
tl.to(postmark, { scaleY: 0.92, duration: 0.09, yoyo: true, repeat: 1, ease: 'power2.out' }, SLAM.dur);
tl.to('[data-cover]', { y: 7, duration: 0.1, yoyo: true, repeat: 1, ease: 'power2.out' }, SLAM.dur - 0.02);
tl.fromTo(blob, { scale: 0 }, { scale: 1, duration: SPLAT.scaleDur, ease: 'back.out(2.2)' }, SPLAT.at);
tl.add(() => {
  drops.forEach((drop) => {
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 70;
    gsap.fromTo(
      drop,
      { x: 0, y: 0, opacity: 0.9, scale: 0.5 + Math.random() * 0.9 },
      { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.7, opacity: 0, duration: 0.5 + Math.random() * 0.3, ease: 'power2.out' }
    );
  });
}, SPLAT.at + 0.02);
tl.fromTo(
  letter,
  { clipPath: `inset(${FOLD_START.inset})`, scale: FOLD_START.scale },
  { clipPath: 'inset(0% 0% 0% 0% round 0px)', scale: 1, duration: UNFOLD.dur, ease: UNFOLD.ease },
  UNFOLD.at
);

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
  busy = false;
});

document.querySelector('[data-post]').addEventListener('click', play);
document.querySelector('[data-back]').addEventListener('click', () => {
  if (!busy) {
    busy = true;
    tl.reverse();
  }
});
