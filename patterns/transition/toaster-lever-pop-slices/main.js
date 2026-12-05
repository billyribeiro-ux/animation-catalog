/**
 * Toaster lever transition. The lever clunks down, the slot glows, then two toast slices
 * spring up carrying the next view — an order ticket — between them; the ticket glides to
 * centre stage as the toaster recedes and the slices take up flanking positions.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LEVER_REST = -26; // degrees the lever rests at
const LEVER_DOWN = 58; // degrees the lever swings when pushed
const POP_TIME = 0.85; // seconds for the slices to spring up
const POP_Y = -320; // px the slices travel above the slot
const TICKET_Y = -160; // px the ticket rides above the slot before it is seated
// ---------------------------------------------------------------------------------------------

const arm = document.querySelector('.lever .arm');
const lever = document.querySelector('[data-lever]');
const toaster = document.querySelector('[data-toaster]');
const glow = document.querySelector('[data-glow]');
const sliceL = document.querySelector('[data-slice-l]');
const sliceR = document.querySelector('[data-slice-r]');
const ticket = document.querySelector('[data-ticket]');
const dinerCopy = document.querySelector('[data-copy]');
const replayBtn = document.querySelector('[data-replay]');

let tl = null;

function seat() {
  const r = ticket.getBoundingClientRect();
  const s = Math.min((window.innerWidth * 0.44) / 300, (window.innerHeight * 0.76) / r.height);
  const dx = window.innerWidth / 2 - (r.x + r.width / 2);
  const dy = window.innerHeight / 2 - (r.y + r.height / 2);
  const tx = gsap.getProperty(ticket, 'x');
  const ty = gsap.getProperty(ticket, 'y');
  const l = sliceL.getBoundingClientRect();
  const rt = sliceR.getBoundingClientRect();
  gsap.to(ticket, { x: tx + dx, y: ty + dy, scale: s, duration: 0.8, ease: 'power3.inOut' }, 0);
  gsap.to(
    sliceL,
    {
      x: gsap.getProperty(sliceL, 'x') + (window.innerWidth / 2 - (l.x + l.width / 2)) - (r.width * s) / 2 - 74,
      y: gsap.getProperty(sliceL, 'y') + (window.innerHeight / 2 - (l.y + l.height / 2)) + r.height * s * 0.32,
      scale: 0.72,
      rotation: -12,
      duration: 0.8,
      ease: 'power3.inOut',
    },
    0
  );
  gsap.to(
    sliceR,
    {
      x: gsap.getProperty(sliceR, 'x') + (window.innerWidth / 2 - (rt.x + rt.width / 2)) + (r.width * s) / 2 + 74,
      y: gsap.getProperty(sliceR, 'y') + (window.innerHeight / 2 - (rt.y + rt.height / 2)) + r.height * s * 0.32,
      scale: 0.72,
      rotation: 12,
      duration: 0.8,
      ease: 'power3.inOut',
    },
    0
  );
  gsap.to(toaster, { y: 110, autoAlpha: 0.45, duration: 0.7, ease: 'power2.inOut' }, 0.05);
  gsap.to(dinerCopy, { autoAlpha: 0.4, duration: 0.6, ease: 'power1.inOut' }, 0.05);
}

function reset() {
  if (tl) tl.kill();
  gsap.set(arm, { rotation: LEVER_REST });
  gsap.set(toaster, { y: 0, autoAlpha: 1 });
  gsap.set([sliceL, sliceR], { x: 0, y: 0, rotation: 0, scale: 1 });
  gsap.set(ticket, { x: 0, y: 260, scale: 1, autoAlpha: 0 });
  gsap.set(glow, { opacity: 0 });
  gsap.set(dinerCopy, { autoAlpha: 1 });
}

function play() {
  reset();
  tl = gsap.timeline();
  tl.to(arm, { rotation: LEVER_DOWN, duration: 0.3, ease: 'power2.in' }, 0)
    .to(toaster, { y: 6, duration: 0.1, ease: 'power2.in' }, 0.16)
    .to(toaster, { y: 0, duration: 0.34, ease: 'bounce.out' }, 0.26)
    .to(glow, { opacity: 0.9, duration: 0.18, ease: 'power1.out' }, 0.5)
    .to(glow, { opacity: 0, duration: 0.42, ease: 'power1.in' }, 0.92)
    .to(sliceL, { y: POP_Y, rotation: -8, duration: POP_TIME, ease: 'back.out(1.5)' }, 1.0)
    .to(sliceR, { y: POP_Y, rotation: 8, duration: POP_TIME, ease: 'back.out(1.5)' }, 1.06)
    .to(ticket, { y: TICKET_Y, autoAlpha: 1, duration: POP_TIME + 0.06, ease: 'back.out(1.3)' }, 1.04)
    .add(seat, 1.95);
}

lever.addEventListener('click', play);
replayBtn.addEventListener('click', play);
reset();
