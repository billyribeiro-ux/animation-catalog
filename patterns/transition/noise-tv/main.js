/**
 * TV static view transition.
 *
 * Pre-generates six low-resolution analog snow ImageData buffers at startup so the frame loop
 * allocates nothing. Clicking the tuner shakes vertical sync, floods the screen with cycling
 * monochrome static, horizontal tracking tears, CRT scanlines and a flickering channel OSD,
 * swaps the underlying channel mid-static, and snaps into vertical lock on the next broadcast.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.04; // total seconds for the channel switch
const NOISE_W = 320; // static canvas horizontal grain resolution
const NOISE_H = 180; // static canvas vertical grain resolution
const FRAMES = 6; // pre-baked static frames cycled during the snow burst
const SCANLINE_ALPHA = 0.28; // darkness of CRT scanlines over the static
const SYNC_BAND_H = 26; // height of the rolling horizontal sync tear band (canvas px)
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-static]');
const ctx = canvas.getContext('2d');
const button = document.querySelector('[data-switch]');
const label = document.querySelector('[data-label]');
const labels = ['Tune CH 07', 'Tune CH 04'];
const osdCodes = ['CH 04  VHF', 'CH 07  UHF'];

canvas.width = NOISE_W;
canvas.height = NOISE_H;

// Pre-bake analog static frames once with subtle phosphor speckle so rendering stays lightweight.
const noiseFrames = [];
let seed = 1337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let f = 0; f < FRAMES; f++) {
  const img = ctx.createImageData(NOISE_W, NOISE_H);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    const speckle = rand() > 0.96 ? 35 : 0;
    data[i] = Math.min(255, v + speckle);
    data[i + 1] = Math.min(255, v + (rand() > 0.97 ? 24 : 0));
    data[i + 2] = Math.min(255, v + (rand() > 0.95 ? 40 : 0));
    data[i + 3] = 255;
  }
  noiseFrames.push(img);
}

let active = 0;
let busy = false;
let frameTick = 0;

gsap.set(views[0], { autoAlpha: 1, zIndex: 2 });
gsap.set(views[1], { autoAlpha: 0, zIndex: 1 });

function drawStatic(progress, targetChannel) {
  frameTick = (frameTick + 1) % FRAMES;
  ctx.putImageData(noiseFrames[frameTick], 0, 0);

  // Rolling dark sync bar + bright white retrace tear across the cathode screen.
  const bandY = ((progress * 2.4) % 1.3) * NOISE_H - SYNC_BAND_H;
  ctx.fillStyle = 'rgba(8, 10, 14, 0.62)';
  ctx.fillRect(0, bandY, NOISE_W, SYNC_BAND_H);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillRect(0, bandY + SYNC_BAND_H - 3, NOISE_W, 3);

  // Random horizontal RF dropouts.
  ctx.fillStyle = 'rgba(245, 248, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const y = Math.floor(((progress * 97 + i * 43) % 1) * NOISE_H);
    ctx.fillRect(0, y, NOISE_W, 2);
  }

  // CRT scanlines.
  ctx.fillStyle = `rgba(0, 0, 0, ${SCANLINE_ALPHA})`;
  for (let y = 0; y < NOISE_H; y += 3) {
    ctx.fillRect(0, y, NOISE_W, 1);
  }

  // Classic green broadcast OSD ghost during peak static.
  if (progress > 0.25 && progress < 0.78) {
    ctx.fillStyle = 'rgba(110, 255, 145, 0.86)';
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(osdCodes[targetChannel], 20, 30);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('TUNING // NO SYNC', 20, 44);
  }
}

function tuneChannel(next) {
  if (busy || next === active) return;
  busy = true;

  const outgoing = views[active];
  const incoming = views[next];
  const state = { p: 0 };
  let swapped = false;

  gsap.set(canvas, { autoAlpha: 1, opacity: 0 });
  label.textContent = labels[next];

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(incoming, { autoAlpha: 1, y: 0, filter: 'none', zIndex: 2 });
      incoming.removeAttribute('aria-hidden');
      gsap.set(outgoing, { autoAlpha: 0, y: 0, filter: 'none', zIndex: 1 });
      outgoing.setAttribute('aria-hidden', 'true');
      gsap.set(canvas, { autoAlpha: 0, opacity: 0 });
      active = next;
      busy = false;
    },
  });

  // Outgoing channel loses sync and spikes brightness into snow.
  tl.to(outgoing, { y: -14, filter: 'contrast(1.8) brightness(1.45)', duration: DURATION * 0.28, ease: 'power2.in' }, 0)
    .to(canvas, { opacity: 1, duration: DURATION * 0.24, ease: 'power2.in' }, 0)
    .to(canvas, { opacity: 0, duration: DURATION * 0.28, ease: 'power2.out' }, DURATION * 0.72)
    .fromTo(
      incoming,
      { y: 20, filter: 'contrast(1.6) brightness(1.35)' },
      { y: 0, filter: 'contrast(1) brightness(1)', duration: DURATION * 0.34, ease: 'power3.out' },
      DURATION * 0.64,
    )
    .to(
      state,
      {
        p: 1,
        duration: DURATION,
        ease: 'none',
        onUpdate() {
          drawStatic(state.p, next);
          if (!swapped && state.p >= 0.5) {
            swapped = true;
            gsap.set(outgoing, { autoAlpha: 0, zIndex: 1 });
            outgoing.setAttribute('aria-hidden', 'true');
            gsap.set(incoming, { autoAlpha: 1, zIndex: 2 });
            incoming.removeAttribute('aria-hidden');
          }
        },
      },
      0,
    );
}

button.addEventListener('click', () => tuneChannel(1 - active));
