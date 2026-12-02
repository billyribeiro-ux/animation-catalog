/**
 * Stepper as breadcrumb using GSAP Flip.
 *
 * Workflow stages share a single breadcrumb bar: completed stages compact into emerald summary
 * chips with drawn checkmarks, the active stage expands to hold focus, and jumping across
 * multiple stages cascades step by step so every intermediate connector and checkmark animates.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const HOP_DURATION = 0.88; // seconds for each single-step Flip morph and connector fill
const HOP_GAP = 0.08; // seconds pause between cascaded steps when jumping ahead
const FLIP_EASE = 'power2.inOut';
const INITIAL_STEP = 1; // start on step 2 so done, active and upcoming states are all visible
// ---------------------------------------------------------------------------------------------

const STAGES = [
  {
    kicker: 'Step 01 · Regional Placement',
    title: 'Pin primary availability zones',
    desc: 'Select the sovereign region hosting leader leases and synchronous quorum replicas.',
    cost: '$1.18 / hr',
    options: [
      ['eu-west-2 (London)', '3 isolated AZs · 4 ms EU median', true],
      ['us-east-1 (Virginia)', '3 isolated AZs · 6 ms US median', false],
      ['ap-northeast-1 (Tokyo)', '3 isolated AZs · 8 ms APAC median', false],
      ['eu-central-1 (Frankfurt)', 'GDPR sovereign tier · 5 ms', false],
    ],
  },
  {
    kicker: 'Step 02 · Compute Tier',
    title: 'Select worker node profile',
    desc: 'Choose dedicated CPU and memory allocation for primary replicas. Auto-scaling adjusts replica count without draining active connections.',
    cost: '$1.42 / hr',
    options: [
      ['8 vCPU · 32 GB RAM', 'Balanced NVMe · 140k IOPS', true],
      ['16 vCPU · 64 GB RAM', 'High-throughput OLTP nodes', false],
      ['4 vCPU · 16 GB RAM', 'Staging & burst workloads', false],
      ['32 vCPU · 128 GB RAM', 'Dedicated metal isolation', false],
    ],
  },
  {
    kicker: 'Step 03 · Network Topology',
    title: 'Configure private VPC peering',
    desc: 'Bind internal ingress subnets and private link endpoints so traffic stays off the public internet.',
    cost: '$1.58 / hr',
    options: [
      ['Private VPC · /20 CIDR', 'Zero public egress · NAT gateway', true],
      ['Transit Gateway Mesh', 'Multi-account routed peering', false],
      ['Dual-Stack IPv6 Ingress', 'Anycast edge termination', false],
      ['Dedicated Direct Link', '10 Gbps hardware interconnect', false],
    ],
  },
  {
    kicker: 'Step 04 · Security Policy',
    title: 'Enforce encryption and access keys',
    desc: 'Enable mutual TLS between every replica and bind envelope encryption keys to a hardware security module.',
    cost: '$1.74 / hr',
    options: [
      ['Strict mTLS + HSM KMS', 'Automated 24h cert rotation', true],
      ['SOC2 Audit Streaming', 'Immutable S3 compliance log', false],
      ['IP Allowlist Enforcement', 'CIDR rules on admin API', false],
      ['Short-Lived OIDC Tokens', 'Zero static service credentials', false],
    ],
  },
  {
    kicker: 'Step 05 · Final Review',
    title: 'Verify manifest before launch',
    desc: 'All configuration stages are validated. Provisioning completes in roughly 90 seconds with zero-downtime health checks.',
    cost: '$1.74 / hr',
    options: [
      ['Canary Rollout Check', 'Verify 3 healthy replicas first', true],
      ['Automated Snapshot', 'Baseline backup right after boot', false],
      ['PagerDuty Webhook', 'Alert on quorum latency > 25 ms', false],
      ['Terraform Export', 'Download HCL state file', false],
    ],
  },
];

const stepper = document.querySelector('[data-stepper]');
const stepNodes = [...document.querySelectorAll('[data-step]')];
const connectors = [...document.querySelectorAll('[data-conn]')];
const checks = [...document.querySelectorAll('[data-check]')];
const manifestRows = [...document.querySelectorAll('[data-mrow]')];
const stepCounter = document.querySelector('[data-step-counter]');
const doneCount = document.querySelector('[data-done-count]');
const stagePanel = document.querySelector('[data-stage-panel]');
const stageKicker = document.querySelector('[data-stage-kicker]');
const stageTitle = document.querySelector('[data-stage-title]');
const stageDesc = document.querySelector('[data-stage-desc]');
const optionsBox = document.querySelector('[data-options]');
const costEl = document.querySelector('[data-cost]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');

const checkLengths = checks.map((path) => path.getTotalLength());
checks.forEach((path, idx) => {
  gsap.set(path, {
    strokeDasharray: checkLengths[idx],
    strokeDashoffset: idx < INITIAL_STEP ? 0 : checkLengths[idx],
  });
});

let currentStep = INITIAL_STEP;
let cascadeTimer = null;

function renderStageContent(index) {
  const stage = STAGES[index];
  stageKicker.textContent = stage.kicker;
  stageTitle.textContent = stage.title;
  stageDesc.textContent = stage.desc;
  costEl.textContent = stage.cost;
  stepCounter.textContent = `${index + 1} of ${STAGES.length}`;
  doneCount.textContent = `${index} / ${STAGES.length} verified`;

  optionsBox.innerHTML = stage.options
    .map(
      ([name, detail, picked]) =>
        `<div class="opt${picked ? ' is-picked' : ''}"><strong>${name}</strong><span>${detail}</span></div>`,
    )
    .join('');

  manifestRows.forEach((row, i) => {
    row.classList.toggle('is-done', i < index);
    row.classList.toggle('is-active', i === index);
  });

  prevBtn.disabled = index === 0;
  nextBtn.textContent = index === STAGES.length - 1 ? 'Restart' : 'Continue →';
}

function applyStep(nextIndex, duration) {
  const prevIndex = currentStep;
  const state = Flip.getState(stepNodes);

  currentStep = nextIndex;
  stepNodes.forEach((node, i) => {
    node.classList.toggle('is-done', i < nextIndex);
    node.classList.toggle('is-active', i === nextIndex);
  });

  Flip.from(state, {
    duration,
    ease: FLIP_EASE,
    nested: true,
    absolute: false,
  });

  connectors.forEach((conn, i) => {
    const fill = conn.querySelector('.connector-fill');
    const filled = i < nextIndex;
    conn.classList.toggle('is-filled', filled);
    gsap.to(fill, {
      scaleX: filled ? 1 : 0,
      duration: duration * 0.85,
      ease: FLIP_EASE,
    });
  });

  checks.forEach((path, i) => {
    const done = i < nextIndex;
    gsap.to(path, {
      strokeDashoffset: done ? 0 : checkLengths[i],
      duration: done ? duration * 0.6 : 0.25,
      delay: done && i === prevIndex ? duration * 0.22 : 0,
      ease: 'power2.out',
    });
  });

  renderStageContent(nextIndex);
  gsap.fromTo(
    [stageKicker, stageTitle, stageDesc, optionsBox],
    { opacity: 0.35, y: 10 },
    { opacity: 1, y: 0, duration: duration * 0.72, stagger: 0.04, ease: 'power2.out', overwrite: true },
  );
}

function goToStep(targetIndex) {
  if (cascadeTimer) {
    cascadeTimer.kill();
    cascadeTimer = null;
  }
  if (targetIndex === currentStep) return;

  const dir = targetIndex > currentStep ? 1 : -1;
  const hops = Math.abs(targetIndex - currentStep);
  if (hops === 1) {
    applyStep(targetIndex, HOP_DURATION);
    return;
  }

  let hop = 0;
  const runHop = () => {
    hop += 1;
    applyStep(currentStep + dir, HOP_DURATION);
    if (hop < hops) {
      cascadeTimer = gsap.delayedCall(HOP_DURATION + HOP_GAP, runHop);
    }
  };
  runHop();
}

renderStageContent(INITIAL_STEP);
connectors.forEach((conn, i) => {
  gsap.set(conn.querySelector('.connector-fill'), { scaleX: i < INITIAL_STEP ? 1 : 0 });
});

stepNodes.forEach((node, index) => {
  node.addEventListener('click', () => goToStep(index));
});

prevBtn.addEventListener('click', () => {
  if (currentStep > 0) goToStep(currentStep - 1);
});

nextBtn.addEventListener('click', () => {
  if (currentStep < STAGES.length - 1) goToStep(currentStep + 1);
  else goToStep(0);
});
