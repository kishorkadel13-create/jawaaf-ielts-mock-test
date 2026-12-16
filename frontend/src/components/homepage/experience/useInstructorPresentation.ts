import { useLayoutEffect, useRef } from 'react';

// Each observer and animation belongs to this section. No page scroll configuration is changed.
export function useInstructorPresentation() {
  const instructorSectionRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const section = instructorSectionRef.current;
    if (!section || !('IntersectionObserver' in window) || !Element.prototype.animate) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const owned = new Map<Element, Animation[]>();
    let observers: IntersectionObserver[] = [];
    let entered = false;
    let startedAt = 0;
    let mediaInteracted = false;
    const targets = [
      { selector: '.jca-instructor-intro', line: .72, kind: 'intro' },
      { selector: '.jca-comparison-card-wrap', line: .82, kind: 'card' },
      { selector: '.jca-comparison-right', line: .72, kind: 'media' },
      { selector: '.jca-comparison-arrow', line: .72, kind: 'arrow' },
    ] as const;
    const elements = targets.map(item => ({ ...item, element: section.querySelector<HTMLElement | SVGElement>(item.selector) }))
      .filter(item => item.element !== null);
    const cancel = (element?: Element) => {
      for (const [owner, animations] of owned) {
        if (element && owner !== element) continue;
        animations.forEach(animation => animation.cancel());
        owned.delete(owner);
      }
    };
    const run = (owner: Element, node: Element | null, frames: Keyframe[], duration: number, delay = 0, easing = 'cubic-bezier(.65, 0, .35, 1)') => {
      if (!node) return;
      const animation = node.animate(frames, { duration, delay, easing, fill: 'both' });
      const list = owned.get(owner) ?? [];
      list.push(animation); owned.set(owner, list);
      animation.onfinish = () => {
        animation.cancel();
        const current = owned.get(owner);
        if (current) {
          const index = current.indexOf(animation);
          if (index >= 0) current.splice(index, 1);
          if (!current.length) owned.delete(owner);
        }
      };
    };
    const mediaUsed = () => mediaInteracted || !!section.querySelector('[data-media-interacted]');
    const play = (element: Element, kind: typeof targets[number]['kind']) => {
      element.removeAttribute('data-instructor-pending');
      if (motion.matches) return;
      if (!startedAt) startedAt = performance.now();
      const elapsed = performance.now() - startedAt;
      const groupStart = { intro: 0, card: 800, media: 350, arrow: 1650 }[kind];
      const at = (ms: number) => Math.max(0, ms - (elapsed > 2800 ? groupStart : elapsed));
      const q = (selector: string) => element.querySelector(selector);
      const mobile = window.innerWidth < 700;
      if (kind === 'intro') {
        run(element, q('.jca-comparison-eyebrow span'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 500, at(0));
        run(element, q('.jca-comparison-eyebrow'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 450, at(100));
        run(element, q('.jca-heading-mask:first-child > span'), [{ transform: 'translateY(105%)' }, { transform: 'none' }], 850, at(200));
        run(element, q('.jca-heading-accent > span'), [{ clipPath: 'inset(-.2em 100% -.2em 0)' }, { clipPath: 'inset(-.2em 0% -.2em 0)' }], 1000, at(450));
        run(element, q('.jca-comparison-description'), [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], 600, at(650));
      } else if (kind === 'card') {
        run(element, element, [
          { opacity: 0, transform: 'translateY(' + (mobile ? 16 : 36) + 'px) scale(.98)' },
          { opacity: 1, transform: 'none' },
        ], 800, at(800));
        const children = ['.jca-comparison-icon', '.jca-comparison-module', '.jca-comparison-segment', '.jca-correction-text', '.jca-comparison-card-footer button', '.jca-comparison-card-footer a'];
        children.forEach((selector, i) => run(element, q(selector), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 450, at(850 + i * 70)));
      } else if (kind === 'media' && !mediaUsed()) {
        const mask = q('.jca-portrait-mask');
        run(element, mask, [
          { clipPath: 'inset(0% 42% 0% 42% round 26px)', transform: 'translateY(' + (mobile ? 12 : 28) + 'px)' },
          { clipPath: 'inset(0% 0% 0% 0% round 26px)', transform: 'none' },
        ], 1250, at(350));
        run(element, q('.jca-portrait-poster img'), [{ transform: 'scale(1.15)' }, { transform: 'scale(1)' }], 1250, at(350));
        run(element, q('.jca-portrait-play'), [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(.65)' },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1.04)', offset: .8 },
          { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
        ], 450, at(1450), 'cubic-bezier(.22, 1, .36, 1)');
        run(element, q('.jca-portrait-caption strong'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 450, at(1550));
        run(element, q('.jca-portrait-caption span'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 450, at(1650));
      } else if (kind === 'arrow') {
        const paths = element.querySelectorAll<SVGPathElement>('path');
        paths.forEach((path, i) => {
          const length = path.getTotalLength();
          path.style.strokeDasharray = String(length);
          run(element, path, [{ strokeDashoffset: String(length) }, { strokeDashoffset: '0' }], i ? 180 : 850, at(i ? 2400 : 1650), 'ease-out');
        });
        if (!mediaUsed()) run(element, section.querySelector('.jca-portrait-pulse'), [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(1)' },
          { opacity: .65, transform: 'translate(-50%, -50%) scale(1.05)', offset: .12 },
          { opacity: 0, transform: 'translate(-50%, -50%) scale(1.65)' },
        ], 650, at(2580), 'cubic-bezier(.22, 1, .36, 1)');
      }
    };
    const clear = () => {
      observers.forEach(observer => observer.disconnect()); observers = [];
      cancel();
      elements.forEach(({ element }) => element!.removeAttribute('data-instructor-pending'));
    };
    const setup = () => {
      clear();
      if (motion.matches) return;
      entered = false; startedAt = 0;
      const seen = new Set<Element>();
      for (const { element: target, line, kind } of elements) {
        const element = target!;
        const rect = element.getBoundingClientRect();
        if ((rect.top >= window.innerHeight * line || rect.bottom <= 0) && !(kind === 'media' && mediaUsed())) {
          element.setAttribute('data-instructor-pending', '');
        }
        const observer = new IntersectionObserver(([entry]) => {
          if (!entry.isIntersecting || seen.has(element)) return;
          seen.add(element);
          cancel(element);
          play(element, kind);
        }, { rootMargin: '0px 0px -' + Math.round(window.innerHeight * (1 - line)) + 'px 0px' });
        observer.observe(element); observers.push(observer);
      }
      const visibility = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) { entered = true; return; }
        if (!entered) return;
        entered = false; startedAt = 0; seen.clear(); cancel();
        elements.forEach(({ element, kind }) => {
          if (element && !(kind === 'media' && mediaUsed()) && !(kind === 'arrow' && window.getComputedStyle(element).display === 'none')) {
            element.setAttribute('data-instructor-pending', '');
          }
        });
      });
      visibility.observe(section); observers.push(visibility);
    };
    const interact = (event: Event) => {
      const target = event.target as Element;
      const frame = target.closest('.jca-portrait-frame');
      if (frame) {
        mediaInteracted = true;
        frame.setAttribute('data-media-interacted', '');
        const media = section.querySelector('.jca-comparison-right');
        const arrow = section.querySelector('.jca-comparison-arrow');
        if (media) cancel(media);
        if (arrow) cancel(arrow);
        media?.removeAttribute('data-instructor-pending');
      }
      for (const { element } of elements) {
        if (element?.contains(target)) {
          element.removeAttribute('data-instructor-pending');
          cancel(element);
        }
      }
    };
    setup();
    section.addEventListener('focusin', interact);
    section.addEventListener('pointerdown', interact);
    window.addEventListener('resize', setup);
    motion.addEventListener('change', setup);
    return () => {
      clear(); section.removeEventListener('focusin', interact); section.removeEventListener('pointerdown', interact);
      window.removeEventListener('resize', setup); motion.removeEventListener('change', setup);
    };
  }, []);
  return instructorSectionRef;
}
