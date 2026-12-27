import { useEffect } from 'react';

// Keep the shared launcher at its homepage position whenever it is clear of pricing controls.
export function usePricingHootyClearance() {
  useEffect(() => {
    let frame = 0;
    let launcher: HTMLElement | null = null;
    let shift = 0;
    let widgetObserver: MutationObserver | undefined;
    let resizeObserver: ResizeObserver | undefined;
    const selector = [
      '.ps-hero .ps-tabs button', '.ps-hero .ps-pass', '.ps-hero .ps-primary',
      '.ps-hero .ps-demo-link', '.ps-hero .ps-device-toggle',
      '.ps-section .ps-feature b', '.ps-section .ps-feature small',
      '.ps-section .ps-enrol', '.ps-section .ps-see-premium', '.ps-preview-toolbar',
      '.ps-stage .demo-tools', '.ps-criteria', '.ps-essay-heading',
      '.ps-comparison .ps-enrol', '.ps-expand-comparison',
    ].join(',');
    const update = () => {
      frame = 0;
      if (!launcher?.isConnected) return;
      const boxes = [launcher, launcher.querySelector<HTMLElement>('.hooty-speech-bubble')]
        .filter((el): el is HTMLElement => !!el && getComputedStyle(el).visibility !== 'hidden')
        .map(el => {
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top + shift, bottom: r.bottom + shift };
        });
      const controls = Array.from(document.querySelectorAll<HTMLElement>(selector))
        .map(el => el.getBoundingClientRect())
        .filter(r => r.bottom > 70 && r.top < innerHeight && r.width > 0 && r.height > 0);
      let best = 0, score = Infinity;
      for (const offset of [0, 100, 200, 300, 400, 500]) {
        if (boxes.some(b => b.top - offset < 75)) continue;
        let overlap = 0;
        for (const b of boxes) for (const r of controls) {
          const w = Math.max(0, Math.min(b.right + 4, r.right) - Math.max(b.left - 4, r.left));
          const h = Math.max(0, Math.min(b.bottom - offset + 4, r.bottom) - Math.max(b.top - offset - 4, r.top));
          overlap += w * h;
        }
        const cost = overlap / 100 + offset * .12;
        if (cost < score) { score = cost; best = offset; }
      }
      if (best !== shift) {
        shift = best;
        launcher.style.setProperty('--pricing-hoo-clearance', shift + 'px');
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const attach = () => {
      const found = document.querySelector<HTMLElement>('.hooty-launcher');
      if (!found || found === launcher) return;
      launcher = found; shift = 0;
      resizeObserver?.disconnect();
      resizeObserver = new ResizeObserver(schedule);
      resizeObserver.observe(found);
      const observeBubble = () => {
        const bubble = found.querySelector('.hooty-speech-bubble');
        if (bubble) resizeObserver?.observe(bubble);
        schedule();
      };
      widgetObserver?.disconnect();
      widgetObserver = new MutationObserver(observeBubble);
      widgetObserver.observe(found, { childList: true, subtree: true });
      observeBubble();
    };
    const mountObserver = new MutationObserver(attach);
    mountObserver.observe(document.body, { childList: true, subtree: true });
    attach();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    document.addEventListener('click', schedule);
    return () => {
      cancelAnimationFrame(frame);
      mountObserver.disconnect(); widgetObserver?.disconnect(); resizeObserver?.disconnect();
      launcher?.style.removeProperty('--pricing-hoo-clearance');
      window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule);
      document.removeEventListener('click', schedule);
    };
  }, []);
}
