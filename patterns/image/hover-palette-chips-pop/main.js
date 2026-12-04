/**
 * Palette chips. The image is downsampled to a tiny canvas and its pixels are bucketed into
 * a coarse RGB grid; the fullest buckets are picked greedily (keeping neighbours apart) to
 * yield the dominant colours. On hover the resulting swatches spring up along the base of
 * the print, each with its hex readout, and breathe gently while the pointer stays.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHIP_COUNT = 6; // swatches to show
const POP_TIME = 0.72; // seconds for one chip to spring up
const POP_STAGGER = 0.085; // seconds between chips
const SAMPLE_WIDTH = 96; // px wide of the offscreen sample canvas
const MIN_DISTANCE = 60; // min Manhattan RGB distance between picked swatches
// ---------------------------------------------------------------------------------------------

const print = document.querySelector('[data-print]');
const img = print.querySelector('.sheet');
const chips = [...print.querySelectorAll('.chip')];

function toHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.round(v).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function sample() {
  const w = SAMPLE_WIDTH;
  const h = Math.max(8, Math.round((SAMPLE_WIDTH * img.naturalHeight) / img.naturalWidth));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  // Bucket every pixel into a 4-bits-per-channel grid and average each bucket.
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const entry = buckets.get(key);
    if (entry) {
      entry[0] += data[i];
      entry[1] += data[i + 1];
      entry[2] += data[i + 2];
      entry[3] += 1;
    } else {
      buckets.set(key, [data[i], data[i + 1], data[i + 2], 1]);
    }
  }

  // fullest buckets first, keeping picked colours apart so near-duplicates collapse.
  const sorted = [...buckets.values()].sort((a, b) => b[3] - a[3]);
  const picked = [];
  for (const entry of sorted) {
    const r = entry[0] / entry[3];
    const g = entry[1] / entry[3];
    const b = entry[2] / entry[3];
    const far = picked.every(
      (p) => Math.abs(p[0] - r) + Math.abs(p[1] - g) + Math.abs(p[2] - b) > MIN_DISTANCE,
    );
    if (far) picked.push([r, g, b]);
    if (picked.length === CHIP_COUNT) break;
  }
  while (picked.length > 0 && picked.length < CHIP_COUNT) picked.push(picked[picked.length - 1]);

  chips.forEach((chip, i) => {
    const [r, g, b] = picked[i] || [128, 128, 128];
    chip.querySelector('.swatch').style.background = toHex(r, g, b);
    chip.querySelector('.hex').textContent = toHex(r, g, b);
  });
}

if (img.complete && img.naturalWidth > 0) sample();
else img.addEventListener('load', sample, { once: true });

gsap.set(chips, { yPercent: 145, autoAlpha: 0 });

print.addEventListener('pointerenter', () => {
  print.classList.add('is-hot');
  gsap.to(chips, {
    yPercent: 0,
    autoAlpha: 1,
    duration: POP_TIME,
    ease: 'back.out(1.7)',
    stagger: POP_STAGGER,
    overwrite: true,
  });
});

print.addEventListener('pointerleave', () => {
  print.classList.remove('is-hot');
  gsap.to(chips, {
    yPercent: 145,
    autoAlpha: 0,
    duration: 0.45,
    ease: 'power3.in',
    stagger: 0.04,
    overwrite: true,
  });
});
