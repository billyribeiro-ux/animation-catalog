<!--
  Catalog Progress Dashboard (`/progress`)
  Visualizes per-category verification progress across all 8 motion disciplines with GPU-only
  `transform: scaleX()` progress bars and direct filter links back to the gallery.
-->
<script lang="ts">
  import { motion } from "#lib/motion/choreography.svelte";
  import { catalogStore } from "#lib/state/catalog.svelte";

  let containerEl = $state<HTMLElement | null>(null);

  const summary = $derived(catalogStore.seed.progress);
  const overallPct = $derived(Math.round((100 * summary.done) / summary.total));
  const totalFailing = $derived(summary.categories.reduce((sum, c) => sum + c.failing, 0));
  const totalRemaining = $derived(summary.total - summary.done);
  const categoryCards = $derived(
    summary.categories.map((cat) => {
      const ratio = cat.total > 0 ? cat.done / cat.total : 0;
      return {
        ...cat,
        ratio,
        pct: Math.round(ratio * 100),
      };
    }),
  );

  $effect(() => {
    const el = containerEl;
    if (!el) return;
    return motion.revealStagger(el, "[data-reveal]", 0.04);
  });
</script>

<svelte:head>
  <title>Catalog Progress — Motion Catalog</title>
</svelte:head>

<section class="progress-page" bind:this={containerEl} aria-label="Catalog completion progress">
  <header class="page-head" data-reveal>
    <p class="eyebrow">Verification Telemetry</p>
    <h1>
      {summary.done.toLocaleString("en-US")} of {summary.total.toLocaleString("en-US")} Patterns
      Verified
    </h1>
    <p class="subcopy">
      Every verified pattern has passed the Chromium frame-diff and zero-error gate.
      {totalFailing === 0
        ? "Zero written patterns are currently failing."
        : `${totalFailing} pattern(s) require repair.`}
    </p>
  </header>

  <div class="kpi-grid" data-reveal>
    <article class="kpi-card">
      <span class="kpi-label">Verified Pass Rate</span>
      <strong class="kpi-value">{overallPct}%</strong>
      <span class="kpi-sub">{summary.done.toLocaleString("en-US")} verified</span>
    </article>
    <article class="kpi-card">
      <span class="kpi-label">Failing Gate</span>
      <strong class={["kpi-value", { zero: totalFailing === 0 }]}>{totalFailing}</strong>
      <span class="kpi-sub">written patterns</span>
    </article>
    <article class="kpi-card">
      <span class="kpi-label">Unstarted Backlog</span>
      <strong class="kpi-value">{totalRemaining.toLocaleString("en-US")}</strong>
      <span class="kpi-sub">across 8 disciplines</span>
    </article>
    <article class="kpi-card">
      <span class="kpi-label">Active Discipline</span>
      <strong class="kpi-value accent">{summary.current ?? "complete"}</strong>
      <span class="kpi-sub">working order queue</span>
    </article>
  </div>

  <div class="category-grid">
    {#each categoryCards as cat (cat.name)}
      <article class="cat-card" data-reveal>
        <div class="cat-top">
          <h2>{cat.name}</h2>
          <span class="cat-pct">{cat.pct}%</span>
        </div>

        <div
          class="bar-track"
          role="progressbar"
          aria-valuenow={cat.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${cat.name} completion`}
        >
          <div class="bar-fill" style:transform={`scaleX(${cat.ratio.toFixed(4)})`}></div>
        </div>

        <dl class="cat-stats">
          <div>
            <dt>Verified</dt>
            <dd>{cat.done.toLocaleString("en-US")}</dd>
          </div>
          <div>
            <dt>Failing</dt>
            <dd>{cat.failing}</dd>
          </div>
          <div>
            <dt>Backlog</dt>
            <dd>{cat.todo.toLocaleString("en-US")}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{cat.total.toLocaleString("en-US")}</dd>
          </div>
        </dl>

        <a href={`/?category=${encodeURIComponent(cat.name)}`} class="cat-link">
          Browse {cat.done.toLocaleString("en-US")} {cat.name} patterns →
        </a>
      </article>
    {/each}
  </div>
</section>

<style>
  .progress-page {
    padding: 1.75rem var(--gutter) 2.5rem;
    max-width: 1440px;
    margin: 0 auto;
    display: grid;
    gap: 1.75rem;
  }

  .eyebrow {
    margin: 0 0 0.35rem;
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--accent-signal);
  }

  .page-head h1 {
    margin: 0 0 0.5rem;
    font-family: var(--font-display);
    font-size: var(--text-hero);
    line-height: 1.08;
    letter-spacing: -0.03em;
  }

  .subcopy {
    margin: 0;
    max-width: 68ch;
    color: var(--ink-secondary);
  }

  .kpi-grid {
    display: grid;
    gap: 1rem;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  }

  .kpi-card {
    padding: 1.15rem 1.25rem;
    border-radius: var(--radius-lg);
    border: 1px solid var(--line-hairline);
    background: var(--surface-card);
    display: grid;
    gap: 0.25rem;
  }

  .kpi-label {
    font-size: var(--text-xs);
    color: var(--ink-muted);
  }

  .kpi-value {
    font-family: var(--font-display);
    font-size: 1.85rem;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }

  .kpi-value.zero {
    color: var(--status-verified);
  }

  .kpi-value.accent {
    color: var(--accent-signal);
  }

  .kpi-sub {
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    color: var(--ink-muted);
  }

  .category-grid {
    display: grid;
    gap: 1.1rem;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  }

  .cat-card {
    padding: 1.2rem 1.25rem;
    border-radius: var(--radius-lg);
    border: 1px solid var(--line-hairline);
    background: var(--surface-card);
    display: grid;
    gap: 0.85rem;
  }

  .cat-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }

  .cat-top h2 {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 1.05rem;
  }

  .cat-pct {
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    color: var(--accent-signal);
    font-variant-numeric: tabular-nums;
  }

  .bar-track {
    height: 6px;
    border-radius: var(--radius-pill);
    background: var(--surface-control);
    overflow: hidden;
  }

  .bar-fill {
    width: 100%;
    height: 100%;
    transform-origin: 0 50%;
    background: var(--accent-signal);
    border-radius: var(--radius-pill);
  }

  .cat-stats {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.5rem;
    font-variant-numeric: tabular-nums;
  }

  .cat-stats dt {
    font-size: 0.7rem;
    color: var(--ink-muted);
  }

  .cat-stats dd {
    margin: 0.1rem 0 0;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    font-weight: 600;
  }

  .cat-link {
    font-size: var(--text-xs);
    font-weight: 500;
    color: var(--accent-signal);
  }
</style>
