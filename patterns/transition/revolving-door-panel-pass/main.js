/**
 * Revolving door panel pass. The three glass panels sweep a half turn around the centre shaft
 * while the whole door assembly zooms toward the camera, so the panels cross the viewport like
 * glass wings and the lobby gives way to the atrium beyond. The back control reverses the
 * timeline and the panels carry you back out to the street lobby.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = { deg: 180, dur: 1.7, ease: 'power2.inOut' }; // panel rotation around the shaft
const ZOOM = { scale: 5.6, dur: 1.7, ease: 'power2.in' }; // door assembly toward the camera
const EXIT = { at: 1.5, dur: 0.5 }; // lobby fade once the door fills the screen
const ARRIVE = { at: 0.6, dur: 1.5 }; // the atrium settles from 1.14 to 1
// ---------------------------------------------------------------------------------------------

const rotator = document.querySelector('[data-rotator]');
const lobby = document.querySelector('[data-lobby]');
const beyond = document.querySelector('[data-beyond]');

// Three glass panels hinged at the centre shaft, spaced a third of a turn apart.
for (let i = 0; i < 3; i++) {
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.style.transform = `rotateY(${i * 120}deg)`;
  rotator.appendChild(panel);
}

const tl = gsap.timeline({ paused: true });
tl.to('.intro', { autoAlpha: 0, y: -26, duration: 0.45, ease: 'power2.in' }, 0);
tl.fromTo(rotator, { rotationY: 0 }, { rotationY: SWEEP.deg, duration: SWEEP.dur, ease: SWEEP.ease }, 0.08);
tl.fromTo('[data-zoom]', { scale: 1 }, { scale: ZOOM.scale, duration: ZOOM.dur, ease: ZOOM.ease }, 0.25);
tl.to(lobby, { autoAlpha: 0, duration: EXIT.dur, ease: 'power2.in' }, EXIT.at);
tl.fromTo(beyond, { scale: 1.14 }, { scale: 1, duration: ARRIVE.dur, ease: 'power2.out' }, ARRIVE.at);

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

document.querySelector('[data-door]').addEventListener('click', play);
document.querySelector('[data-back]').addEventListener('click', () => {
  if (!busy) {
    busy = true;
    tl.reverse();
  }
});
