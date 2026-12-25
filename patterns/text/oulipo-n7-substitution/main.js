import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;
const CARD_STEP = 196; // 184px card + 12px margin

const NOUNS = [
  {
    src: 'captain',
    dst: 'caravan',
    entries: [
      ['captain', 'commander of a vessel'],
      ['caption', 'brief printed title'],
      ['capture', 'act of seizing'],
      ['carafe', 'glass water flask'],
      ['caramel', 'browned sugar'],
      ['carapace', 'hard outer shell'],
      ['carat', 'unit of gem weight'],
      ['caravan', 'convoy of travelers'],
      ['carbon', 'dark mineral element'],
    ],
  },
  {
    src: 'map',
    dst: 'marmalade',
    entries: [
      ['map', 'chart of terrain'],
      ['maple', 'lobed-leaf tree'],
      ['marble', 'polished stone'],
      ['march', 'measured walk'],
      ['margin', 'blank page edge'],
      ['marigold', 'bright orange bloom'],
      ['marina', 'sheltered boat basin'],
      ['marmalade', 'bitter orange jam'],
      ['marquis', 'noble title'],
    ],
  },
  {
    src: 'lantern',
    dst: 'laughter',
    entries: [
      ['lantern', 'portable lamp'],
      ['lanyard', 'woven cord'],
      ['lapel', 'folded coat collar'],
      ['larder', 'cool food pantry'],
      ['lariat', 'braided rope'],
      ['lark', 'singing field bird'],
      ['latch', 'small door bolt'],
      ['laughter', 'sound of mirth'],
      ['laurel', 'evergreen wreath'],
    ],
  },
  {
    src: 'harbor',
    dst: 'hatbox',
    entries: [
      ['harbor', 'sheltered port'],
      ['hardware', 'iron fittings'],
      ['hare', 'long-eared runner'],
      ['harmonica', 'pocket reed organ'],
      ['harness', 'leather rigging'],
      ['harp', 'stringed triangle'],
      ['harpoon', 'barbed sea spear'],
      ['hatbox', 'round luggage case'],
      ['hatch', 'deck opening'],
    ],
  },
];

const dossier = document.getElementById('dossier');
const stripViewport = document.getElementById('stripViewport');
const stripTrack = document.getElementById('stripTrack');
const reticle = document.getElementById('reticle');
const lexTitle = document.getElementById('lexTitle');
const lexCounter = document.getElementById('lexCounter');
const ruleLabel = document.getElementById('ruleLabel');
const ruleValue = document.getElementById('ruleValue');
const rulePill = document.getElementById('rulePill');
const guidePath = document.getElementById('guidePath');
const guideDot = document.getElementById('guideDot');
const ledger = document.getElementById('ledger');
const connectorSvg = document.getElementById('connectorSvg');

const slotEls = Array.from(document.querySelectorAll('.noun-slot'));
const slots = slotEls.map((el, i) => ({
  el,
  tag: el.querySelector('.noun-tag'),
  oldEl: el.querySelector('.noun-word.old'),
  newEl: el.querySelector('.noun-word.new'),
  data: NOUNS[i],
}));

const ledgerEls = NOUNS.map((n, i) => {
  const item = document.createElement('div');
  item.className = 'ledger-item';
  item.innerHTML = `<span class="ledger-idx">Noun 0${i + 1}</span><span class="ledger-pair">${n.src}<span class="arrow">&rarr;</span><span class="dst">&mdash;</span></span>`;
  ledger.appendChild(item);
  return { item, dstEl: item.querySelector('.dst') };
});

let builtStripIdx = -1;

function buildStrip(nounIdx) {
  if (builtStripIdx === nounIdx) return;
  builtStripIdx = nounIdx;
  const group = NOUNS[nounIdx];
  stripTrack.innerHTML = '';
  group.entries.forEach(([word, def], offset) => {
    const card = document.createElement('div');
    card.className = `dict-card${offset === 7 ? ' is-target' : ''}`;
    card.innerHTML = `
      <div class="dict-top">
        <span class="dict-offset">+${offset}</span>
        <span>n.</span>
      </div>
      <div class="dict-word">${word}</div>
      <div class="dict-def">${def}</div>
    `;
    stripTrack.appendChild(card);
  });
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function updateGuide(activeIdx, opacity) {
  if (opacity <= 0.01) {
    guidePath.setAttribute('opacity', '0');
    guideDot.setAttribute('opacity', '0');
    return;
  }
  const dr = dossier.getBoundingClientRect();
  connectorSvg.setAttribute('viewBox', `0 0 ${Math.round(dr.width)} ${Math.round(dr.height)}`);
  const sr = slots[activeIdx].el.getBoundingClientRect();
  const rr = reticle.getBoundingClientRect();
  const x1 = sr.left - dr.left + sr.width / 2;
  const y1 = sr.bottom - dr.top + 4;
  const x2 = rr.left - dr.left + rr.width / 2;
  const y2 = rr.top - dr.top - 10;
  const midY = y1 + (y2 - y1) * 0.52;
  guidePath.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${midY.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`);
  guidePath.setAttribute('opacity', opacity.toFixed(3));
  guideDot.setAttribute('cx', x1.toFixed(1));
  guideDot.setAttribute('cy', y1.toFixed(1));
  guideDot.setAttribute('opacity', opacity.toFixed(3));
}

// Each noun gets its own clean pass window; at p=0.50 noun 2 ("map") is right mid-slide around +3..+4
const WINDOWS = [
  [0.08, 0.30],
  [0.36, 0.68],
  [0.70, 0.84],
  [0.86, 0.98],
];

function render(p) {
  let activeIdx = 0;
  let activeOffset = 0;
  let swappedCount = 0;
  let inFlight = false;

  // Determine which dictionary strip is active in the aperture
  if (p < WINDOWS[0][1]) {
    activeIdx = 0;
  } else if (p < WINDOWS[1][1]) {
    activeIdx = 1;
  } else if (p < WINDOWS[2][1]) {
    activeIdx = 2;
  } else {
    activeIdx = 3;
  }

  buildStrip(activeIdx);

  slots.forEach((s, i) => {
    const [wStart, wEnd] = WINDOWS[i];
    const u = clamp01((p - wStart) / (wEnd - wStart));
    const slideT = easeInOut(clamp01(u / 0.78));
    const swapT = easeInOut(clamp01((u - 0.62) / 0.34));

    // Roll old noun out upward, new N+7 noun in from below
    s.oldEl.style.transform = `translateY(${(-swapT * 115).toFixed(1)}%)`;
    s.oldEl.style.opacity = (1 - swapT).toFixed(3);
    s.newEl.style.transform = `translateY(${((1 - swapT) * 115).toFixed(1)}%)`;
    s.newEl.style.opacity = swapT.toFixed(3);

    const isActive = p >= wStart && p <= wEnd;
    const isDone = u >= 0.95;

    if (isActive) {
      inFlight = true;
      activeOffset = slideT * 7;
      s.el.style.borderBottomColor = '#d14d28';
      s.el.style.background = 'rgba(209, 77, 40, 0.08)';
      s.tag.textContent = `N${i + 1} · +${Math.round(activeOffset)}`;
      s.tag.style.color = '#d14d28';
    } else if (isDone) {
      swappedCount++;
      s.el.style.borderBottomColor = '#1f5c44';
      s.el.style.background = 'rgba(31, 92, 68, 0.08)';
      s.tag.textContent = `+7 ✓`;
      s.tag.style.color = '#1f5c44';
    } else {
      s.el.style.borderBottomColor = '#d5cebd';
      s.el.style.background = 'transparent';
      s.tag.textContent = `N${i + 1}`;
      s.tag.style.color = '#626e66';
    }

    // Update ledger
    const leg = ledgerEls[i];
    if (isDone) {
      leg.dstEl.textContent = s.data.dst;
      leg.item.style.borderColor = 'rgba(31, 92, 68, 0.45)';
      leg.item.style.background = '#f2f7f3';
    } else if (isActive) {
      const idxWord = Math.min(7, Math.round(slideT * 7));
      leg.dstEl.textContent = s.data.entries[idxWord][0];
      leg.item.style.borderColor = 'rgba(209, 77, 40, 0.5)';
      leg.item.style.background = '#fdf5f1';
    } else {
      leg.dstEl.textContent = '—';
      leg.item.style.borderColor = '#d5cebd';
      leg.item.style.background = '#f9f6ee';
    }
  });

  if (!inFlight) {
    activeOffset = p < WINDOWS[0][0] ? 0 : 7;
  }

  // Center the active offset card inside the fixed reticle
  const vpW = stripViewport.clientWidth || 1068;
  const centerX = vpW / 2 - 92; // 92 = half of 184px card width
  const tx = centerX - activeOffset * CARD_STEP;
  stripTrack.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;

  const roundedOff = Math.round(activeOffset);
  lexTitle.innerHTML = `Dictionary Strip &middot; &ldquo;${NOUNS[activeIdx].src}&rdquo;`;
  lexCounter.textContent = `OFFSET +${roundedOff} / +7`;
  lexCounter.style.color = roundedOff === 7 ? '#1f5c44' : '#d14d28';
  reticle.style.borderColor = roundedOff === 7 && !inFlight ? '#1f5c44' : '#d14d28';

  updateGuide(activeIdx, inFlight ? 0.85 : 0);

  if (p < 0.08) {
    ruleLabel.textContent = 'SOURCE';
    ruleValue.textContent = 'N + 0';
    ruleValue.style.color = '#626e66';
    rulePill.style.borderColor = '#d5cebd';
  } else if (swappedCount < 4) {
    ruleLabel.textContent = `SHIFTING ${activeIdx + 1} / 4`;
    ruleValue.textContent = `N + ${roundedOff}`;
    ruleValue.style.color = '#d14d28';
    rulePill.style.borderColor = 'rgba(209, 77, 40, 0.45)';
  } else {
    ruleLabel.textContent = 'RECAST';
    ruleValue.textContent = '4 × N+7';
    ruleValue.style.color = '#1f5c44';
    rulePill.style.borderColor = '#1f5c44';
  }
}

document.fonts.ready.then(() => {
  render(proxy.p);
});

window.addEventListener('resize', () => {
  render(proxy.p);
});

const proxy = { p: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  proxy.p = 1;
  render(1);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
