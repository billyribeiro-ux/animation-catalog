/**
 * Offset blanket cylinder pass.
 *
 * A cylinder taller than the viewport rolls once across the frame. A progress proxy drives
 * everything from one apply() pass: the cylinder's position, its rolling registration marks,
 * the clip edge that presses the incoming sheet down behind it, the gripper bar riding that
 * edge, and the roller shadow falling ahead of the blanket. The cylinder peels off wet and
 * gleaming; an ink-tack sheen dries on the sheet after the pass.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYL_VH = 118;  // cylinder diameter, as a percentage of viewport height
const ROLL = 1.7;    // seconds the cylinder takes to cross the frame
const T_ROLL = 0.4;  // when the cylinder starts rolling
const TACK_AT = 0.45;   // fraction of the roll when the tack sheen appears
const TACK_DRY = 0.75;  // fraction of the roll when the sheen starts drying
const TACK_FADE = 0.5;  // seconds the sheen takes to dry
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-a]');
const viewB = document.querySelector('[data-b]');
const cyl = document.querySelector('[data-cyl]');
const face = document.querySelector('[data-face]');
const gripper = document.querySelector('[data-gripper]');
const shadow = document.querySelector('[data-shadow]');
const tack = document.querySelector('[data-tack]');
const prog = { p: 0 };

function apply() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const d = (CYL_VH / 100) * vh;
  const x = -d + (vw + d) * prog.p;
  const cx = x + d / 2;
  cyl.style.width = d + 'px';
  cyl.style.height = d + 'px';
  cyl.style.marginTop = -d / 2 + 'px';
  cyl.style.left = x + 'px';
  face.style.transform = `rotate(${(((vw + d) * prog.p) / (d / 2)) * (180 / Math.PI)}deg)`;
  viewB.style.clipPath = `inset(0 ${Math.max(0, vw - cx)}px 0 0)`;
  gripper.style.left = cx + 'px';
  shadow.style.left = cx + 'px';
  shadow.style.opacity = prog.p > 0.001 && prog.p < 0.999 ? 1 : 0;
}
apply();

document.querySelector('.go').addEventListener('click', () => {
  gsap
    .timeline()
    .to('.go', { autoAlpha: 0, duration: 0.2 }, 0)
    .to('[data-copy]', { autoAlpha: 0, y: 18, duration: 0.2, ease: 'power2.in', stagger: 0.04 }, 0)
    .to(prog, { p: 1, duration: ROLL, ease: 'none', onUpdate: apply }, T_ROLL)
    .set(tack, { autoAlpha: 0.85 }, T_ROLL + ROLL * TACK_AT)
    .to(tack, { autoAlpha: 0, duration: TACK_FADE, ease: 'power1.inOut' }, T_ROLL + ROLL * TACK_DRY);
});

document.querySelector('.ret').addEventListener('click', () => window.location.reload());
