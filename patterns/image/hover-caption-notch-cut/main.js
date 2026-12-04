/**
 * Notch caption. The caption is laid out underneath the image; the image itself is clipped
 * with a chamfered rectangular notch carved from its bottom-left corner, so the caption
 * shows only through the cut. On hover the notch widens and deepens smoothly, revealing
 * more of the caption; on leave it closes back to its resting bite.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const NOTCH_W_REST = 185; // notch width at rest, px
const NOTCH_H_REST = 98; // notch depth at rest, px
const NOTCH_CH_REST = 28; // chamfer at rest, px
const NOTCH_W_HOVER = 470; // notch width when open, px
const NOTCH_H_HOVER = 150; // notch depth when open, px
const NOTCH_CH_HOVER = 46; // chamfer when open, px
const OPEN_TIME = 2.2; // seconds the notch takes to open
const CLOSE_TIME = 1.3; // seconds the notch takes to close
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const holder = document.querySelector('[data-holder]');
const art = document.querySelector('[data-art]');

// The notch state is a plain object so GSAP can tween all three dimensions together.
const notch = { w: NOTCH_W_REST, h: NOTCH_H_REST, ch: NOTCH_CH_REST };
const box = { w: 1, h: 1 };

function measure() {
  const rect = holder.getBoundingClientRect();
  box.w = rect.width;
  box.h = rect.height;
}

function apply() {
  const { w, h, ch } = notch;
  const { w: W, h: H } = box;
  const top = H - h;
  art.style.clipPath = `polygon(0px 0px, ${W}px 0px, ${W}px ${H}px, ${w}px ${H}px, ${w}px ${top + ch}px, ${w - ch}px ${top}px, 0px ${top}px)`;
}

function open() {
  gsap.to(notch, {
    w: NOTCH_W_HOVER,
    h: NOTCH_H_HOVER,
    ch: NOTCH_CH_HOVER,
    duration: OPEN_TIME,
    ease: EASE,
    overwrite: true,
    onUpdate: apply,
  });
}

function close() {
  gsap.to(notch, {
    w: NOTCH_W_REST,
    h: NOTCH_H_REST,
    ch: NOTCH_CH_REST,
    duration: CLOSE_TIME,
    ease: EASE,
    overwrite: true,
    onUpdate: apply,
  });
}

measure();
apply();
window.addEventListener('resize', () => {
  measure();
  apply();
});

holder.addEventListener('pointerenter', open);
holder.addEventListener('pointerleave', close);
