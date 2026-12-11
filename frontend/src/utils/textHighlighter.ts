export type HighlightTarget = {
  passageId: string;
  exact: string;
  prefix: string;
  suffix: string;
  start: number;
  end: number;
};

const getTextNodes = (root: HTMLElement) => {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];

  while (walker.nextNode()) {
    nodes.push(walker.currentNode as Text);
  }

  return nodes;
};

const getCanonicalText = (root: HTMLElement) => getTextNodes(root).map((node) => node.data).join('');

const getTextOffset = (root: HTMLElement, container: Node, offset: number) => {
  let textOffset = 0;

  const visit = (node: Node): number | null => {
    if (node === container) {
      if (node.nodeType === Node.TEXT_NODE) {
        return textOffset + Math.max(0, Math.min(offset, node.textContent?.length || 0));
      }
      const childrenBeforeOffset = Array.from(node.childNodes).slice(0, offset);
      return textOffset + childrenBeforeOffset.reduce((length, child) => length + (child.textContent?.length || 0), 0);
    }

    for (const child of Array.from(node.childNodes)) {
      if (child === container || child.contains(container)) {
        return visit(child);
      }
      textOffset += child.textContent?.length || 0;
    }
    return null;
  };

  return visit(root);
};

export const getPassageTextOffsetAtPoint = (root: HTMLElement, x: number, y: number) => {
  const document = root.ownerDocument as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const caret = document.caretPositionFromPoint?.(x, y);
  const range = caret
    ? (() => { const result = document.createRange(); result.setStart(caret.offsetNode, caret.offset); result.collapse(true); return result; })()
    : document.caretRangeFromPoint?.(x, y) || null;
  if (!range || !root.contains(range.startContainer)) return null;
  return getTextOffset(root, range.startContainer, range.startOffset);
};

export const getAnnotationRange = (target: HighlightTarget, root: HTMLElement) => {
  const offsets = resolveAnchorOffsets(target, getCanonicalText(root));
  if (!offsets) return null;
  const range = getRangeAtOffsets(root, offsets.start, offsets.end);
  return range?.toString() === target.exact ? range : null;
};

export const getHighlightTarget = (range: Range, passage: HTMLElement): HighlightTarget | null => {
  const passageId = passage.dataset.annotationRootId || passage.dataset.passageId;

  if (!passageId) {
    return null;
  }

  const start = getTextOffset(passage, range.startContainer, range.startOffset);
  const end = getTextOffset(passage, range.endContainer, range.endOffset);
  const text = getCanonicalText(passage);
  if (start === null || end === null || end < start) return null;
  const selectedText = text.slice(start, end);

  // If the DOM selection cannot be represented exactly in our flat passage
  // text, refuse to save it instead of anchoring a larger/different passage span.
  if (start === end || !selectedText.trim() || selectedText !== range.toString()) {
    return null;
  }

  return {
    passageId,
    exact: selectedText,
    prefix: text.slice(Math.max(0, start - 32), start),
    suffix: text.slice(end, end + 32),
    start,
    end,
  };
};

const resolveAnchorOffsets = (target: HighlightTarget, fullText: string) => {
  let start = target.start;
  let end = target.end;
  if (fullText.slice(start, end) === target.exact) return { start, end };
  if (target.exact) {
    const candidates: number[] = [];
    let cursor = fullText.indexOf(target.exact);
    while (cursor !== -1) {
      candidates.push(cursor);
      cursor = fullText.indexOf(target.exact, cursor + 1);
    }
    if (candidates.length) {
      const scored = candidates.map((position) => {
        const prefix = fullText.slice(Math.max(0, position - target.prefix.length), position);
        const suffix = fullText.slice(position + target.exact.length, position + target.exact.length + target.suffix.length);
        return { position, score: (prefix === target.prefix ? target.prefix.length : 0) + (suffix === target.suffix ? target.suffix.length : 0) };
      }).sort((a, b) => b.score - a.score);
      start = scored[0].position;
      end = start + target.exact.length;
    }
  }
  return fullText.slice(start, end) === target.exact ? { start, end } : null;
};

const getRangeAtOffsets = (root: HTMLElement, start: number, end: number) => {
  const textNodes = getTextNodes(root);
  const range = root.ownerDocument.createRange();
  let seen = 0;
  let started = false;
  let ended = false;

  for (const node of textNodes) {
    const nextSeen = seen + node.data.length;

    if (!started && start >= seen && start <= nextSeen) {
      range.setStart(node, start - seen);
      started = true;
    }

    if (!ended && end >= seen && end <= nextSeen) {
      range.setEnd(node, end - seen);
      ended = true;
      break;
    }

    seen = nextSeen;
  }

  if (!started || !ended || range.collapsed) {
    return null;
  }
  return range;
};

type PersistentTextAnnotation = { id: string; type: 'highlight' | 'note'; anchor: HighlightTarget };

/** Render saved annotations using the CSS Custom Highlight API. It paints native Ranges
 * without modifying React-owned passage nodes, so text offsets and selection stay exact. */
export const renderTextAnnotations = (roots: HTMLElement[], annotations: PersistentTextAnnotation[]) => {
  const view = roots[0]?.ownerDocument.defaultView as (Window & { Highlight?: new (...ranges: Range[]) => object; CSS?: { highlights?: Map<string, object> } }) | null;
  const registry = view?.CSS?.highlights;
  const HighlightConstructor = view?.Highlight;
  if (!registry || !HighlightConstructor) return false;

  const groups: Record<'highlight' | 'note', Range[]> = { highlight: [], note: [] };
  const renderedIds = new Set<string>();
  for (const annotation of annotations) {
    const root = roots.find((candidate) => candidate.dataset.annotationRootId === annotation.anchor.passageId || candidate.dataset.passageId === annotation.anchor.passageId);
    if (!root || renderedIds.has(annotation.id)) continue;
    const offsets = resolveAnchorOffsets(annotation.anchor, getCanonicalText(root));
    if (!offsets) continue;
    const range = getRangeAtOffsets(root, offsets.start, offsets.end);
    if (!range || range.toString() !== annotation.anchor.exact) continue;
    renderedIds.add(annotation.id);
    groups[annotation.type].push(range);
  }

  const highlightSet = new HighlightConstructor(...groups.highlight) as { priority?: number };
  const noteSet = new HighlightConstructor(...groups.note) as { priority?: number };
  highlightSet.priority = 0;
  noteSet.priority = 1;
  registry.set('jawaaf-reading-highlight', highlightSet);
  registry.set('jawaaf-reading-note-selection', noteSet);
  return true;
};

export const clearTextAnnotations = () => {
  const registry = (window as Window & { CSS?: { highlights?: Map<string, object> } }).CSS?.highlights;
  registry?.delete('jawaaf-reading-highlight');
  registry?.delete('jawaaf-reading-note-selection');
};

export const applyTextAnnotationTarget = (target: HighlightTarget, root: HTMLElement, className: string) => {
  const type = className === 'ielts-note-selection' ? 'note' : 'highlight';
  const current = (window as Window & { CSS?: { highlights?: Map<string, object> }; Highlight?: new (...ranges: Range[]) => object });
  const registry = current.CSS?.highlights;
  const Constructor = current.Highlight;
  if (!registry || !Constructor) return false;
  const offsets = resolveAnchorOffsets(target, getCanonicalText(root));
  const range = offsets && getRangeAtOffsets(root, offsets.start, offsets.end);
  if (!range) return false;
  const name = type === 'note' ? 'jawaaf-reading-note-selection' : 'jawaaf-reading-highlight';
  const existing = registry.get(name) as { add?: (range: Range) => void } | undefined;
  if (existing?.add) existing.add(range);
  else registry.set(name, new Constructor(range));
  return true;
};

export const applyHighlightTarget = (target: HighlightTarget, root: HTMLElement) => (
  applyTextAnnotationTarget(target, root, 'ielts-highlighted')
);
