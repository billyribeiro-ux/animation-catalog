import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.6,
  slideOffset: 54,
  strobeSlices: 10,
};

const wordCore = document.getElementById('word-core');
const ghostA = document.getElementById('ghost-a');
const ghostB = document.getElementById('ghost-b');
const strobeBar = document.getElementById('strobe-bar');
const wordFrame = document.getElementById('word-frame');
const wordTag = document.getElementById('word-tag');

const chipColor = document.getElementById('chip-color');
const chipWeight = document.getElementById('chip-weight');
const chipStretch = document.getElementById('chip-stretch');

const cardA = document.getElementById('card-a');
const cardB = document.getElementById('card-b');
const badgeA = document.getElementById('badge-a');
const badgeB = document.getElementById('badge-b');
const declsA = document.querySelectorAll('[data-decl-a]');

const aId = document.getElementById('a-id');
const aCl = document.getElementById('a-cl');
const aTy = document.getElementById('a-ty');
const aIdN = document.getElementById('a-id-n');
const aClN = document.getElementById('a-cl-n');
const aTyN = document.getElementById('a-ty-n');

const bId = document.getElementById('b-id');
const bCl = document.getElementById('b-cl');
const bTy = document.getElementById('b-ty');
const bIdN = document.getElementById('b-id-n');
const bClN = document.getElementById('b-cl-n');
const bTyN = document.getElementById('b-ty-n');

const wireA = document.getElementById('wire-a');
const wireB = document.getElementById('wire-b');
const busNode = document.getElementById('bus-node');
const vsBadge = document.getElementById('vs-badge');
const vsMath = document.getElementById('vs-math');

const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const statusPill = document.getElementById('status-pill');
const progressFill = document.getElementById('progress-fill');
const footerLeft = document.getElementById('footer-left');
const footerRight = document.getElementById('footer-right');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function setLit(el, numEl, val, lit) {
  numEl.textContent = val;
  el.classList.toggle('lit', lit);
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;

  // Slide-in envelope: outer poised at 0, slammed together by 0.36
  const slideT = easeOutCubic(Math.min(1, p / 0.36));
  const slideX = (1 - slideT) * CONFIG.slideOffset;

  // Duel envelope peaks sharply around p = 0.50 (unmistakable chromatic strobe)
  const duelIntensity = Math.max(0, 1 - Math.abs(p - 0.5) / 0.28);
  const settledT = Math.max(0, Math.min(1, (p - 0.72) / 0.24));
  const settleEase = easeInOutQuad(settledT);

  // Subtle step-quantized strobe phase
  const strobePhase = Math.floor(p * 30);
  const strobeFlip = strobePhase % 2 === 0;

  if (p < 0.2) {
    // Phase 1: Contested word before resolution
    cardA.style.transform = `translate3d(${-slideX.toFixed(1)}px, 0, 0)`;
    cardB.style.transform = `translate3d(${slideX.toFixed(1)}px, 0, 0)`;
    cardA.style.opacity = '0.84';
    cardB.style.opacity = '0.84';
    cardA.style.borderColor = 'rgba(56, 189, 248, 0.24)';
    cardB.style.borderColor = 'rgba(255, 90, 31, 0.24)';
    cardA.style.boxShadow = '0 20px 50px rgba(0, 0, 0, 0.4)';
    cardB.style.boxShadow = '0 20px 50px rgba(0, 0, 0, 0.4)';
    badgeA.textContent = 'QUEUED';
    badgeB.textContent = 'QUEUED';
    badgeA.style.background = 'transparent';
    badgeB.style.background = 'transparent';
    badgeA.style.color = '#38bdf8';
    badgeB.style.color = '#ff5a1f';
    declsA.forEach((d) => d.classList.remove('struck'));

    setLit(aId, aIdN, '0', false);
    setLit(aCl, aClN, '0', false);
    setLit(aTy, aTyN, '0', false);
    setLit(bId, bIdN, '0', false);
    setLit(bCl, bClN, '0', false);
    setLit(bTy, bTyN, '0', false);

    wordCore.style.opacity = '1';
    wordCore.style.color = '#efeae0';
    wordCore.style.fontWeight = '600';
    wordCore.style.fontStretch = '100%';
    wordCore.style.textShadow = 'none';
    ghostA.style.opacity = '0';
    ghostB.style.opacity = '0';
    strobeBar.style.opacity = '0';
    wordFrame.style.borderColor = 'rgba(239, 234, 224, 0.34)';
    wordFrame.style.borderStyle = 'dashed';
    wordTag.textContent = '<h1 class="word"> · 2 matching rules';
    wordTag.style.color = 'rgba(239, 234, 224, 0.62)';

    wireA.setAttribute('stroke', 'rgba(56, 189, 248, 0.25)');
    wireB.setAttribute('stroke', 'rgba(255, 90, 31, 0.25)');
    wireA.setAttribute('stroke-width', '2');
    wireB.setAttribute('stroke-width', '2');
    busNode.setAttribute('fill', '#efeae0');

    vsBadge.textContent = 'VS';
    vsBadge.style.borderColor = 'rgba(244, 241, 234, 0.16)';
    vsBadge.style.color = '#efeae0';
    vsMath.innerHTML = '<div>(?, ?, ?)</div><div>vs</div><div>(?, ?, ?)</div>';

    chipColor.innerHTML = 'color: <b>#efeae0</b>';
    chipWeight.innerHTML = 'font-weight: <b>600</b>';
    chipStretch.innerHTML = 'font-stretch: <b>100%</b>';

    statusDot.style.background = '#efeae0';
    statusText.textContent = 'CONFLICT DETECTED';
    statusPill.style.borderColor = 'rgba(244, 241, 234, 0.18)';
    progressFill.style.background = '#efeae0';
    footerLeft.textContent = 'MATCHED: 2 AUTHOR RULES ON <h1.word>';
    footerRight.textContent = 'STEP 01 / 03 · CONTESTED';
  } else if (p < 0.72) {
    // Phase 2: Mid-duel strobe & specificity counting
    const clashT = Math.min(1, (p - 0.2) / 0.22);
    const aClsCount = String(Math.min(3, Math.round(clashT * 3)));
    const bIdCount = clashT > 0.35 ? '1' : '0';
    const bClsCount = clashT > 0.6 ? '1' : '0';
    const bElCount = clashT > 0.8 ? '1' : '0';

    cardA.style.transform = `translate3d(${-slideX.toFixed(1)}px, 0, 0) scale(${(1 + duelIntensity * 0.015).toFixed(3)})`;
    cardB.style.transform = `translate3d(${slideX.toFixed(1)}px, 0, 0) scale(${(1 + duelIntensity * 0.015).toFixed(3)})`;
    cardA.style.opacity = '1';
    cardB.style.opacity = '1';
    cardA.style.borderColor = `rgba(56, 189, 248, ${(0.45 + duelIntensity * 0.5).toFixed(2)})`;
    cardB.style.borderColor = `rgba(255, 90, 31, ${(0.45 + duelIntensity * 0.5).toFixed(2)})`;
    cardA.style.boxShadow = '0 0 0 1px rgba(56,189,248,0.28), 0 24px 60px rgba(0, 0, 0, 0.55)';
    cardB.style.boxShadow = '0 0 0 1px rgba(255,90,31,0.28), 0 24px 60px rgba(0, 0, 0, 0.55)';
    badgeA.textContent = 'ACTIVE';
    badgeB.textContent = 'ACTIVE';
    badgeA.style.background = 'rgba(56,189,248,0.14)';
    badgeB.style.background = 'rgba(255,90,31,0.14)';
    badgeA.style.color = '#38bdf8';
    badgeB.style.color = '#ff5a1f';
    declsA.forEach((d) => d.classList.remove('struck'));

    setLit(aId, aIdN, '0', false);
    setLit(aCl, aClN, aClsCount, aClsCount !== '0');
    setLit(aTy, aTyN, '0', false);
    setLit(bId, bIdN, bIdCount, bIdCount !== '0');
    setLit(bCl, bClN, bClsCount, bClsCount !== '0');
    setLit(bTy, bTyN, bElCount, bElCount !== '0');

    // Unmistakable crisp chromatic horizontal split / strobe slices (stays inside frame)
    const disp = reduced ? 0 : 9 + duelIntensity * 6;
    wordCore.style.opacity = '0.16';
    wordCore.style.color = strobeFlip ? '#38bdf8' : '#ff5a1f';
    wordCore.style.fontWeight = '750';
    wordCore.style.fontStretch = '100%';
    wordCore.style.textShadow = 'none';

    // Complementary top/bottom sliced halves so both rule colors fight cleanly
    ghostA.style.opacity = '1';
    ghostA.style.fontWeight = '750';
    ghostA.style.fontStretch = '100%';
    ghostA.style.textShadow = '0 0 26px rgba(56, 189, 248, 0.35)';
    ghostA.style.transform = `translate3d(${(-disp).toFixed(1)}px, 0px, 0)`;
    ghostA.style.clipPath = 'inset(0 0 50% 0)';

    ghostB.style.opacity = '1';
    ghostB.style.fontWeight = '750';
    ghostB.style.fontStretch = '100%';
    ghostB.style.textShadow = '0 0 26px rgba(255, 90, 31, 0.35)';
    ghostB.style.transform = `translate3d(${disp.toFixed(1)}px, 0px, 0)`;
    ghostB.style.clipPath = 'inset(50% 0 0 0)';

    strobeBar.style.opacity = reduced ? '0' : (0.7 + duelIntensity * 0.28).toFixed(2);
    strobeBar.style.top = '50%';

    wordFrame.style.borderColor = 'rgba(244, 241, 234, 0.42)';
    wordFrame.style.borderStyle = 'solid';
    wordTag.textContent = 'COMPUTING · #38bdf8 ⇄ #ff5a1f';
    wordTag.style.color = '#efeae0';

    wireA.setAttribute('stroke', '#38bdf8');
    wireB.setAttribute('stroke', '#ff5a1f');
    wireA.setAttribute('stroke-width', '2.5');
    wireB.setAttribute('stroke-width', '2.5');
    busNode.setAttribute('fill', strobeFlip ? '#38bdf8' : '#ff5a1f');

    vsBadge.textContent = '⇄';
    vsBadge.style.borderColor = 'rgba(244, 241, 234, 0.42)';
    vsBadge.style.color = '#efeae0';
    vsMath.innerHTML = `<div style="color:#38bdf8">(0, ${aClsCount}, 0)</div><div>computing</div><div style="color:#ff5a1f">(${bIdCount}, ${bClsCount}, ${bElCount})</div>`;

    chipColor.innerHTML = 'color: <b style="color:#38bdf8">#38bdf8</b> ↔ <b style="color:#ff5a1f">#ff5a1f</b>';
    chipWeight.innerHTML = 'font-weight: <b>400 ↔ 850</b>';
    chipStretch.innerHTML = 'font-stretch: <b>118% ↔ 86%</b>';

    statusDot.style.background = strobeFlip ? '#38bdf8' : '#ff5a1f';
    statusText.textContent = 'ARBITRATING SPECIFICITY';
    statusPill.style.borderColor = 'rgba(244, 241, 234, 0.32)';
    progressFill.style.background = 'linear-gradient(90deg, #38bdf8, #ff5a1f)';
    footerLeft.textContent = 'COMPARING ID · CLASS · TYPE COLUMNS';
    footerRight.textContent = 'STEP 02 / 03 · DUELING';
  } else {
    // Phase 3: Winner settled cleanly (#hero h1.word → 1,1,1 beats 0,3,0)
    cardA.style.transform = `translate3d(0px, 6px, 0) scale(${(1 - settleEase * 0.025).toFixed(3)})`;
    cardB.style.transform = `translate3d(0px, ${(-4 * settleEase).toFixed(1)}px, 0) scale(${(1 + settleEase * 0.015).toFixed(3)})`;
    cardA.style.opacity = (1 - settleEase * 0.48).toFixed(2);
    cardB.style.opacity = '1';
    cardA.style.borderColor = 'rgba(244, 241, 234, 0.1)';
    cardB.style.borderColor = 'rgba(255, 90, 31, 0.9)';
    cardA.style.boxShadow = '0 14px 36px rgba(0, 0, 0, 0.3)';
    cardB.style.boxShadow = '0 0 0 1px rgba(255,90,31,0.45), 0 28px 70px rgba(255, 90, 31, 0.16)';

    badgeA.textContent = 'OVERRIDDEN';
    badgeB.textContent = 'WINNER';
    badgeA.style.background = 'transparent';
    badgeA.style.color = 'rgba(239,234,224,0.45)';
    badgeB.style.background = '#ff5a1f';
    badgeB.style.color = '#0b0e13';
    declsA.forEach((d) => d.classList.add('struck'));

    setLit(aId, aIdN, '0', false);
    setLit(aCl, aClN, '3', false);
    setLit(aTy, aTyN, '0', false);
    setLit(bId, bIdN, '1', true);
    setLit(bCl, bClN, '1', true);
    setLit(bTy, bTyN, '1', true);

    wordCore.style.opacity = '1';
    wordCore.style.color = '#ff5a1f';
    wordCore.style.fontWeight = '850';
    wordCore.style.fontStretch = '86%';
    wordCore.style.textShadow = '0 0 42px rgba(255, 90, 31, 0.28)';
    ghostA.style.opacity = '0';
    ghostB.style.opacity = '0';
    strobeBar.style.opacity = '0';

    wordFrame.style.borderColor = 'rgba(255, 90, 31, 0.56)';
    wordFrame.style.borderStyle = 'solid';
    wordTag.textContent = 'RESOLVED · campaign.css:08 (1,1,1)';
    wordTag.style.color = '#ff5a1f';

    wireA.setAttribute('stroke', 'rgba(56, 189, 248, 0.12)');
    wireB.setAttribute('stroke', '#ff5a1f');
    wireA.setAttribute('stroke-width', '1.5');
    wireB.setAttribute('stroke-width', '3');
    busNode.setAttribute('fill', '#ff5a1f');

    vsBadge.textContent = '<';
    vsBadge.style.borderColor = 'rgba(255, 90, 31, 0.65)';
    vsBadge.style.color = '#ff5a1f';
    vsMath.innerHTML = '<div style="opacity:0.45">(0, 3, 0)</div><div>loses to</div><div style="color:#ff5a1f"><strong>(1, 1, 1)</strong></div>';

    chipColor.innerHTML = 'color: <b style="color:#ff5a1f">#ff5a1f</b>';
    chipWeight.innerHTML = 'font-weight: <b style="color:#ff5a1f">850</b>';
    chipStretch.innerHTML = 'font-stretch: <b style="color:#ff5a1f">86%</b>';

    statusDot.style.background = '#ff5a1f';
    statusText.textContent = 'SETTLED · ID WINS';
    statusPill.style.borderColor = 'rgba(255, 90, 31, 0.55)';
    progressFill.style.background = '#ff5a1f';
    footerLeft.textContent = 'COMPUTED: #hero h1.word (1,1,1) > .article .headline .word (0,3,0)';
    footerRight.textContent = 'STEP 03 / 03 · SETTLED';
  }
}

render(0);

if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(self.progress);
    },
  });
}
