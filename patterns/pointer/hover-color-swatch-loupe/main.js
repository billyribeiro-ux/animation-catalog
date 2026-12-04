/**
 * Colour swatch loupe. A vertical strip of seven palette chips shares one flex column; the
 * hovered chip eases taller while its siblings compress, and a readout panel beside the
 * strip acts as the loupe: name, hex, RGB, HSL and live WCAG contrast ratios against white
 * and ink, computed from the chip's colour as the pointer moves. Leaving the strip returns
 * everything to the first chip.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ACTIVE_GROW = 3; // flex-grow of the hovered chip (CSS mirrors this)
const AA = 4.5; // WCAG AA threshold for normal text
const WHITE = [255, 255, 255];
const INK = [13, 13, 15];
// ---------------------------------------------------------------------------------------------

const PALETTE = [
  { name: 'Kiln', hex: '#C24A1A', dark: true, use: 'Brand marks and calls to action' },
  { name: 'Ochre', hex: '#D9A441', dark: false, use: 'Foil edges and chapter openers' },
  { name: 'Moss', hex: '#6C7F45', dark: true, use: 'Marginalia and caption rules' },
  { name: 'Slate', hex: '#4A6FA5', dark: true, use: 'Diagrams, tables and links' },
  { name: 'Plum', hex: '#6E3B5C', dark: true, use: 'Endpapers and the colophon' },
  { name: 'Bone', hex: '#E8E1D3', dark: false, use: 'Interior stock, 90 g Munken' },
  { name: 'Ink', hex: '#191A1E', dark: true, use: 'Covers and binding cloth' },
];

const rgbOf = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const luminance = (rgb) => {
  const channel = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
};

const contrast = (a, b) => {
  const hi = luminance(a) > luminance(b) ? a : b;
  const lo = hi === a ? b : a;
  return (luminance(hi) + 0.05) / (luminance(lo) + 0.05);
};

const hslOf = (r, g, b) => {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
};

const chips = [...document.querySelectorAll('[data-chip]')];
const big = document.querySelector('[data-big]');
const bhex = document.querySelector('[data-bhex]');
const bname = document.querySelector('[data-bname]');
const rgbOut = document.querySelector('[data-rgb]');
const hslOut = document.querySelector('[data-hsl]');
const cwOut = document.querySelector('[data-cw]');
const cbOut = document.querySelector('[data-cb]');
const useOut = document.querySelector('[data-use]');

const ratioLine = (ratio) => {
  const verdict = ratio >= AA ? 'passes AA' : 'fails AA';
  return `${ratio.toFixed(1)} : 1 · ${verdict}`;
};

const setSwatch = (index) => {
  const swatch = PALETTE[index];
  const rgb = rgbOf(swatch.hex);
  const hsl = hslOf(rgb[0], rgb[1], rgb[2]);
  const vsWhite = contrast(rgb, WHITE);
  const vsInk = contrast(rgb, INK);
  const tone = swatch.dark ? 'on-dark' : 'on-light';

  chips.forEach((chip, i) => chip.classList.toggle('is-active', i === index));
  big.className = `big ${tone}`;
  big.style.backgroundColor = swatch.hex;
  bhex.textContent = swatch.hex;
  bname.textContent = swatch.name;
  rgbOut.textContent = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  hslOut.textContent = `hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)`;
  cwOut.textContent = ratioLine(vsWhite);
  cwOut.classList.toggle('fail', vsWhite < AA);
  cbOut.textContent = ratioLine(vsInk);
  cbOut.classList.toggle('fail', vsInk < AA);
  useOut.textContent = swatch.use;
};

chips.forEach((chip, i) => {
  chip.addEventListener('pointerenter', () => setSwatch(i));
});
document.querySelector('[data-chips]').addEventListener('pointerleave', () => setSwatch(0));

setSwatch(0);
