<!--
  StageViewerDialog — Native HTML5 `<dialog>` modal using `.showModal()` to display any pattern
  at its verified 1280×720 stage geometry, GPU-scaled via `transform: scale(var(--zoom))`.
-->
<script lang="ts">
  import { motion } from "#lib/motion/choreography.svelte";
  import { catalogStore } from "#lib/state/catalog.svelte";

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let stageEl = $state<HTMLDivElement | null>(null);
  let zoom = $state(1);

  const pattern = $derived(catalogStore.viewerPattern);

  $effect(() => {
    const dialog = dialogEl;
    if (!dialog) return;

    if (pattern) {
      if (!dialog.open) {
        dialog.showModal();
      }
      motion.setModalLock(true);
    } else {
      if (dialog.open) {
        dialog.close();
      }
      motion.setModalLock(false);
    }

    return () => {
      motion.setModalLock(false);
    };
  });

  $effect(() => {
    const stage = stageEl;
    if (!pattern || !stage) return;

    const updateZoom = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const next = Math.max(0.2, Math.min((rect.width - 24) / 1280, (rect.height - 24) / 720));
      zoom = Number(next.toFixed(4));
    };

    const observer = new ResizeObserver(updateZoom);
    observer.observe(stage);
    updateZoom();

    return () => {
      observer.disconnect();
    };
  });

  function handleClose(): void {
    catalogStore.closeViewer();
  }

  function handleBackdropClick(event: MouseEvent): void {
    if (event.target === dialogEl || event.target === stageEl) {
      catalogStore.closeViewer();
    }
  }
</script>

<dialog
  bind:this={dialogEl}
  class="stage-dialog"
  aria-label={pattern ? `1280 by 720 stage viewer for ${pattern.id}` : "Stage viewer"}
  onclose={handleClose}
  onclick={handleBackdropClick}
>
  {#if pattern}
    <div class="dialog-shell">
      <div class="dialog-bar">
        <div class="dialog-id">
          <code>{pattern.id}</code>
          <span class="dialog-dim">1280 × 720 · scaled {Math.round(zoom * 100)}%</span>
        </div>

        <div class="dialog-actions">
          <a
            href={`/pattern/${encodeURIComponent(pattern.id)}`}
            class="dialog-link"
            onclick={handleClose}
          >
            Inspect route
          </a>
          <a href={pattern.path} target="_blank" rel="noopener noreferrer" class="dialog-link">
            Open raw ↗
          </a>
          <button type="button" class="close-btn" onclick={handleClose}>Close (Esc)</button>
        </div>
      </div>

      <div class="dialog-stage" bind:this={stageEl} style:--zoom={zoom}>
        <iframe src={pattern.path} title={pattern.id}></iframe>
      </div>
    </div>
  {/if}
</dialog>

<style>
  .stage-dialog {
    width: 100vw;
    height: 100dvh;
    max-width: 100vw;
    max-height: 100dvh;
    margin: 0;
    padding: 0;
    border: 0;
    background: oklch(0.09 0.006 265 / 0.96);
    color: var(--ink-primary);
  }

  .stage-dialog::backdrop {
    background: oklch(0.06 0.005 265 / 0.88);
    backdrop-filter: blur(8px);
  }

  .dialog-shell {
    display: grid;
    grid-template-rows: auto 1fr;
    width: 100%;
    height: 100%;
  }

  .dialog-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem 1.25rem;
    padding: 0.75rem var(--gutter);
    border-bottom: 1px solid var(--line-hairline);
    background: var(--surface-elevated);
  }

  .dialog-id {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.75rem;
  }

  .dialog-id code {
    font-family: var(--font-mono);
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--ink-primary);
  }

  .dialog-dim {
    font-size: var(--text-xs);
    color: var(--ink-muted);
    font-variant-numeric: tabular-nums;
  }

  .dialog-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
  }

  .dialog-link {
    font-size: var(--text-sm);
    color: var(--accent-signal);
  }

  .close-btn {
    padding: 0.45rem 0.9rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--line-strong);
    background: var(--surface-control);
    color: var(--ink-primary);
    font-size: var(--text-sm);
    font-weight: 500;
  }

  .dialog-stage {
    position: relative;
    min-height: 0;
    overflow: hidden;
  }

  .dialog-stage iframe {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 1280px;
    height: 720px;
    border: 0;
    background: #000;
    transform: translate(-50%, -50%) scale(var(--zoom, 1));
    box-shadow:
      0 0 0 1px var(--line-hairline),
      0 32px 84px oklch(0 0 0 / 0.75);
  }
</style>
