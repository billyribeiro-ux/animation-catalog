/**
 * Binary to word. Every slot of the display lines starts as a 0/1 flickering in
 * place; the flip rate slows as a slot nears its turn, then the digit crossfades
 * into the final serif character, left to right across the whole headline. After
 * the build, the occasional slot wins a flicker lottery and flashes back to
 * binary for a beat, so the page never quite goes still. Each slot reserves its
 * final character's width, and every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUILD = 4.2; // seconds until the last slot has settled
const STAGGER = 0.115; // seconds between successive slots
const FLIP_RATE = 13; // binary flips per second at full speed
const CROSSFADE = 0.4; // seconds a slot spends crossfading binary into type
const FLICKER_CHANCE = 0.16; // share of slots that flicker back each epoch
const FLICKER_LEN = 0.14; // seconds one flicker lasts
const FLICKER_EPOCH = 0.9; // seconds between flicker lotteries
// ---------------------------------------------------------------------------------------------

const host = document.querySelector('[data-display]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Deterministic hash in [0, 1): the same slot and tick always agree.
const hash = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

document.fonts.ready.then(() => {
  const slots = [];
  host.querySelectorAll('.dl').forEach((word) => {
    const text = word.textContent;
    word.textContent = '';
    word.setAttribute('aria-label', text);
    [...text].forEach((ch) => {
      if (ch === ' ') {
        word.appendChild(document.createTextNode(' '));
        slots.push(null);
        return;
      }
      const slot = document.createElement('span');
      slot.className = 'slot';
      const fin = document.createElement('span');
      fin.className = 'fin';
      fin.textContent = ch;
      const bin = document.createElement('span');
      bin.className = 'bin';
      bin.setAttribute('aria-hidden', 'true');
      bin.textContent = '0';
      slot.append(fin, bin);
      word.appendChild(slot);
      slots.push({ fin, bin });
    });
  });

  const settleAt = (index) => 0.35 + index * STAGGER + hash(index + 1, 3.7) * 0.18;
  const TOTAL = settleAt(slots.length - 1) + CROSSFADE / 2;

  if (reduced) {
    slots.forEach((s) => {
      if (s) {
        s.fin.style.opacity = '1';
        s.bin.style.opacity = '0';
      }
    });
    return;
  }

  const t0 = performance.now();
  const frame = (now) => {
    const t = (now - t0) / 1000;
    slots.forEach((s, index) => {
      if (!s) return;
      const settle = settleAt(index);
      const from = settle - CROSSFADE / 2;
      let finA = t >= from ? Math.min(1, (t - from) / CROSSFADE) : 0;
      let binA = 1 - finA;

      // Flicker lottery: once the build is done, a few slots flash binary again.
      if (finA >= 1) {
        const epoch = Math.floor((t - TOTAL) / FLICKER_EPOCH);
        if (epoch >= 0) {
          const local = t - TOTAL - epoch * FLICKER_EPOCH;
          if (hash(index * 7 + 11, epoch) < FLICKER_CHANCE && local < FLICKER_LEN) {
            finA = 0.25;
            binA = 1;
          }
        }
      }

      s.fin.style.opacity = finA.toFixed(3);
      s.bin.style.opacity = binA.toFixed(3);
      if (binA > 0) {
        const speed = 4 + FLIP_RATE * Math.min(1, Math.max(0, (settle - t) / 2));
        const digit = hash(index + 1, Math.floor(t * speed)) < 0.5 ? '0' : '1';
        if (s.bin.textContent !== digit) s.bin.textContent = digit;
      }
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
