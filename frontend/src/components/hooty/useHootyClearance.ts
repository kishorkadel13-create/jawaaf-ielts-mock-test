import { useLayoutEffect, useRef } from 'react';

const interactive = [
  'a[href]', 'button', 'summary', 'input', 'select', 'textarea', 'label[for]',
  'audio[controls]', 'video[controls]', '[contenteditable="true"]', '[onclick]',
  '[role="link"]', '[role="button"]', '[role="tab"]', '[role="menuitem"]',
  '[role="checkbox"]', '[role="switch"]', '[role="radio"]', '[role="slider"]',
  '.cursor-pointer', '[data-hooty-clearance]',
].join(',');

// Observe the two occupied regions separately so the gap between them stays usable.
// IntersectionObserver also clips targets to nested scroll containers.
export function useHootyClearance(enabled: boolean, route: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const launcher = ref.current;
    if (!launcher || !enabled || !window.IntersectionObserver) return;

    let frame = 0;
    let geometry = '';
    let bubble: Element | null = null;
    let regions: IntersectionObserver[] = [];
    const overlaps = new Map<IntersectionObserver, Set<Element>>();
    const update = () => {
      const blocked = [...overlaps.values()].some(targets => {
        for (const target of targets) {
          if (!target.isConnected || !target.matches(interactive) || target.matches(':disabled') || target.closest('[inert]')) continue;
          const style = getComputedStyle(target);
          if (style.visibility === 'visible' && style.pointerEvents !== 'none' && style.opacity !== '0') return true;
        }
        return false;
      });
      launcher.toggleAttribute('data-control-overlap', blocked);
    };
    const observe = (target: Element) => {
      if (!launcher.contains(target) && target.matches(interactive)) {
        for (const region of regions) region.observe(target);
      }
    };
    const measure = () => {
      frame = 0;
      const next = launcher.querySelector('.hooty-speech-bubble');
      if (next !== bubble) {
        if (bubble) resize.unobserve(bubble);
        bubble = next;
        if (bubble) resize.observe(bubble);
      }
      const margins = (bubble ? [launcher, bubble] : [launcher]).flatMap(element => {
        const r = element.getBoundingClientRect();
        if (!r.width || !r.height) return [];
        return [[-r.top, r.right - document.documentElement.clientWidth, r.bottom - document.documentElement.clientHeight, -r.left]
          .map(value => Math.ceil(value) + 1 + 'px').join(' ')];
      });
      const key = margins.join(',');
      if (key === geometry) return update();
      geometry = key;
      regions.forEach(region => region.disconnect());
      overlaps.clear();
      regions = margins.map(rootMargin => {
        const targets = new Set<Element>();
        const region = new IntersectionObserver(entries => {
          for (const entry of entries) {
            if (entry.isIntersecting && entry.boundingClientRect.width && entry.boundingClientRect.height) {
              targets.add(entry.target);
            } else targets.delete(entry.target);
          }
          update();
        }, { rootMargin });
        overlaps.set(region, targets);
        return region;
      });
      document.querySelectorAll(interactive).forEach(observe);
      if (!regions.length) update();
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const resize = new ResizeObserver(schedule);
    resize.observe(launcher);
    resize.observe(document.documentElement);
    const mutations = new MutationObserver(records => {
      for (const record of records) {
        if (launcher.contains(record.target)) continue;
        if (record.type === 'attributes') observe(record.target as Element);
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          observe(node);
          node.querySelectorAll(interactive).forEach(observe);
        }
      }
      schedule();
    });
    mutations.observe(document.body, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['class', 'style', 'href', 'role', 'disabled', 'inert', 'data-hooty-clearance'],
    });
    launcher.addEventListener('animationend', schedule);
    window.addEventListener('resize', schedule);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      launcher.removeEventListener('animationend', schedule);
      window.removeEventListener('resize', schedule);
      resize.disconnect();
      mutations.disconnect();
      regions.forEach(region => region.disconnect());
      launcher.removeAttribute('data-control-overlap');
    };
  }, [enabled, route]);
  return ref;
}
