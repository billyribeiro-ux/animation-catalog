/**
 * Avatar image swap flip: turns a two-sided 3D circular avatar coin on click with a gentle lift,
 * slight z-axis bank, dynamic floor shadow and specular sheen while crossing 90 deg briskly so
 * mid-flight frames stay legible and dimensional.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 1.65; // total seconds for the 3D coin turn and settle
const LIFT_SCALE = 1.13; // scale boost at the apex of the flip
const TILT_Z = -7; // subtle bank angle in degrees during mid-turn
const SHEEN_OPACITY = 0.85; // peak specular sweep intensity across the face
// ---------------------------------------------------------------------------------------------

const coin = document.querySelector('[data-flip-trigger]');
const altBtn = document.querySelector('[data-alt-btn]');
const shadow = document.querySelector('[data-shadow]');
const sheenFront = document.querySelector('[data-sheen-front]');
const sheenBack = document.querySelector('[data-sheen-back]');
const kickerEl = document.querySelector('[data-kicker]');
const roleEl = document.querySelector('[data-role]');
const hintEl = document.querySelector('[data-hint]');
const btnText = document.querySelector('[data-btn-text]');

const FACES = [
  {
    kicker: 'Editorial Profile',
    role: 'Creative Director · Stockholm',
    hint: 'Face A · Studio mode',
    btn: 'Flip to Afterhours',
    alt: false,
  },
  {
    kicker: 'Live Persona',
    role: 'Modular Synth Set · Stage B',
    hint: 'Face B · Afterhours mode',
    btn: 'Flip to Studio',
    alt: true,
  },
];

let flipped = false;
let currentAngle = 0;
let activeTl = null;

function applyPersona(face) {
  kickerEl.textContent = face.kicker;
  kickerEl.classList.toggle('is-alt', face.alt);
  roleEl.textContent = face.role;
  hintEl.textContent = face.hint;
  btnText.textContent = face.btn;
  altBtn.classList.toggle('is-alt', face.alt);
}

function flipAvatar() {
  if (activeTl) activeTl.kill();
  flipped = !flipped;
  const startAngle = currentAngle;
  const targetAngle = flipped ? 180 : 0;
  const dir = targetAngle > startAngle ? 1 : -1;

  // Asymmetric 3-beat turn: wind up into 3D perspective, pass 90deg quickly, glide into settle.
  const preEdge = startAngle + dir * 56;
  const postEdge = startAngle + dir * 134;
  const t1 = FLIP_DURATION * 0.3;
  const t2 = FLIP_DURATION * 0.14;
  const t3 = FLIP_DURATION * 0.56;

  const tl = gsap.timeline({
    onComplete() {
      currentAngle = targetAngle;
    },
  });
  activeTl = tl;

  tl.to(coin, { rotationY: preEdge, scale: LIFT_SCALE, rotationZ: TILT_Z * dir, duration: t1, ease: 'power2.in' }, 0)
    .to(coin, { rotationY: postEdge, duration: t2, ease: 'none' }, t1)
    .to(
      coin,
      { rotationY: targetAngle, scale: 1, rotationZ: 0, duration: t3, ease: 'power3.out' },
      t1 + t2
    );

  // Floor shadow widens and softens as the coin lifts off the card
  tl.to(shadow, { scaleX: 0.72, opacity: 0.45, duration: t1 + t2 * 0.5, ease: 'power2.inOut' }, 0)
    .to(shadow, { scaleX: 1, opacity: 1, duration: t3, ease: 'power3.out' }, t1 + t2);

  // Specular sheen glides across outgoing and incoming faces
  const outgoing = flipped ? sheenFront : sheenBack;
  const incoming = flipped ? sheenBack : sheenFront;
  tl.fromTo(outgoing, { opacity: 0, xPercent: -60 }, { opacity: SHEEN_OPACITY, xPercent: 55, duration: t1, ease: 'power1.in' }, 0)
    .set(outgoing, { opacity: 0 }, t1 + 0.04)
    .fromTo(
      incoming,
      { opacity: SHEEN_OPACITY, xPercent: -55 },
      { opacity: 0, xPercent: 65, duration: t3 * 0.85, ease: 'power2.out' },
      t1 + t2 * 0.7
    );

  // Swap profile copy right as the back face clears the edge
  tl.call(() => applyPersona(FACES[flipped ? 1 : 0]), null, t1 + t2 * 0.6);
  tl.fromTo(
    [kickerEl, roleEl],
    { y: 6, opacity: 0.35 },
    { y: 0, opacity: 1, duration: 0.55, stagger: 0.06, ease: 'power2.out' },
    t1 + t2 * 0.65
  );

  currentAngle = targetAngle;
}

coin.addEventListener('click', flipAvatar);
altBtn.addEventListener('click', flipAvatar);
