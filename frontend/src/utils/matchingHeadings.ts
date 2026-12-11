export const isMatchingHeadingsInstruction = (text = '') => (
  /\bheading(s)?\b/i.test(text) || /\blist of headings\b/i.test(text)
);

export const isMatchingHeadingsQuestion = (question: any, groupInstruction = '') => {
  if (!question) return false;

  const originalType = question.extra_data_json?.original_type;
  if (question.question_type === 'MATCHING_HEADINGS' || originalType === 'MATCHING_HEADINGS') {
    return true;
  }

  return question.question_type === 'MATCHING' && isMatchingHeadingsInstruction(`${question.instruction || ''} ${groupInstruction}`);
};

export const normalizeMatchingQuestionType = (question: any, groupInstruction = '') => {
  if (isMatchingHeadingsQuestion(question, groupInstruction)) {
    question.question_type = 'MATCHING_HEADINGS';
  }
};

export const getMatchingHeadingQuestion = (questions: any[] = [], groupInstruction = '') => (
  questions.find((question) => isMatchingHeadingsQuestion(question, groupInstruction) && question.options_json?.length)
);

export const getMatchingHeadingQuestions = (questions: any[] = [], groupInstruction = '') => (
  questions.filter((question) => isMatchingHeadingsQuestion(question, groupInstruction))
);

export function toRoman(num: number): string {
  const romanNumerals: [number, string][] = [
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
  ];
  let result = '';
  for (const [value, numeral] of romanNumerals) {
    while (num >= value) {
      result += numeral;
      num -= value;
    }
  }
  return result;
}

export type MatchingHeadingZone = {
  questionId: string;
  questionNumber: number | string;
  sectionLabel: string | null;
  markerQuestionNumber?: number | null;
  groupId: string;
  optionValue: string;
  optionText: string;
  active: boolean;
};

export type MatchingHeadingZoneGroup = {
  groupId: string;
  zones: MatchingHeadingZone[];
};

const getSectionLabel = (value: unknown) => {
  if (typeof value !== 'string') return null;
  // Question labels are often stored as formatted HTML (for example,
  // `Paragraph <strong>B</strong>`). Match the visible text, not the markup.
  const normalized = value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\*\*|__|[*_`]/g, '')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
  const match = normalized.match(/^(?:paragraph|section)\s+([A-Z0-9]+)\b/i)
    || normalized.match(/^([A-Z])$/i);
  return match?.[1]?.toUpperCase() || null;
};

export const getMatchingHeadingSectionLabel = (question: any) => {
  const extra = question?.extra_data_json || {};
  const savedMapping = extra.matching_heading_mapping;
  if (savedMapping?.mode === 'paragraph' && savedMapping.section_label) {
    return getSectionLabel(String(savedMapping.section_label));
  }
  const metadataLabel = [
    extra.matching_section_label,
    extra.passage_section_label,
    extra.paragraph_label,
    extra.section_label,
  ].map(getSectionLabel).find(Boolean);

  return metadataLabel || getSectionLabel(String(question?.question_text || ''));
};

export const getMatchingHeadingGapMapping = (question: any) => {
  const saved = question?.extra_data_json?.matching_heading_mapping;
  if (saved?.mode === 'marker' && Number.isFinite(Number(saved.marker_question_number))) {
    return { mode: 'marker' as const, markerQuestionNumber: Number(saved.marker_question_number), sectionLabel: null };
  }
  if (saved?.mode === 'unmapped') return { mode: 'unmapped' as const, markerQuestionNumber: null, sectionLabel: null };
  const sectionLabel = getMatchingHeadingSectionLabel(question);
  return sectionLabel
    ? { mode: 'paragraph' as const, markerQuestionNumber: null, sectionLabel }
    : { mode: 'unmapped' as const, markerQuestionNumber: null, sectionLabel: null };
};

const escapeAttribute = (value: unknown) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

// Passage editors commonly wrap a standalone section letter in <strong>, <b>
// or <span> inside its paragraph, so include inline label elements as markers.
const PASSAGE_BLOCK_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, div, li, blockquote, strong, b, span';

const getStandaloneSectionLabel = (element: Element) => {
  const text = element.textContent?.trim() || '';
  const exactLabel = text.match(/^(?:([A-Z])|\(([A-Z])\))$/i);
  if (exactLabel) return (exactLabel[1] || exactLabel[2]).toUpperCase();
  return text.match(/^paragraph\s+([A-Z0-9]+)\s*[:.)]/i)?.[1]?.toUpperCase() || null;
};

const insertDropZoneAfterLabel = (marker: Element, label: string, zoneHtml: string) => {
  // When a section label has its own paragraph, put the answer slot after that
  // paragraph. If the label is inline with the paragraph text, put it after the
  // label element so the slot still sits between the label and its text.
  const labelBlock = marker.closest('p, h1, h2, h3, h4, h5, h6, div, li, blockquote');
  const target = labelBlock && getStandaloneSectionLabel(labelBlock) === label
    ? labelBlock
    : marker;
  target.insertAdjacentHTML('afterend', zoneHtml);
};

const addInlineParenthesizedLabels = (root: HTMLElement) => {
  const blocks = Array.from(root.querySelectorAll('p, h1, h2, h3, h4, h5, h6, div, li, blockquote'));
  blocks.forEach((block) => {
    // Preserve labels that already have their own inline element (for example
    // <strong>(A)</strong>) and only split labels embedded in a text node.
    if (!/^\s*\([A-Z]\)\s*\S/i.test(block.textContent || '')) return;
    const walker = block.ownerDocument.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let textNode = walker.nextNode() as Text | null;
    while (textNode && !textNode.textContent?.trim()) textNode = walker.nextNode() as Text | null;
    if (!textNode) return;
    const match = textNode.textContent?.match(/^(\s*)\(([A-Z])\)(\s*)/i);
    if (!match) return;

    const label = block.ownerDocument.createElement('span');
    label.setAttribute('data-passage-section-label', match[2].toUpperCase());
    label.textContent = `${match[1]}(${match[2]})`;
    textNode.parentNode?.insertBefore(label, textNode);
    textNode.textContent = `${match[3]}${textNode.textContent?.slice(match[0].length) || ''}`;
  });
};

const getSectionMarkers = (root: HTMLElement) => {
  addInlineParenthesizedLabels(root);
  return Array.from(root.querySelectorAll(PASSAGE_BLOCK_SELECTOR))
    .filter((element) => {
      const label = element.getAttribute('data-passage-section-label')?.toUpperCase() || getStandaloneSectionLabel(element);
      if (!label) return false;
      const matchingDescendant = Array.from(element.querySelectorAll(PASSAGE_BLOCK_SELECTOR))
        .some((descendant) => getStandaloneSectionLabel(descendant) === label);
      return !matchingDescendant;
    })
    .map((element) => ({ element, label: element.getAttribute('data-passage-section-label')?.toUpperCase() || getStandaloneSectionLabel(element)! }));
};

const buildDropZoneHtml = (zone: MatchingHeadingZone) => {
  const hasAnswer = Boolean(zone.optionValue && zone.optionText);
  const display = hasAnswer ? zone.optionText : String(zone.questionNumber);
  const accessibleName = hasAnswer
    ? `Question ${zone.questionNumber}: ${zone.optionText}. Drag to move or click to return it to the heading list.`
    : `Question ${zone.questionNumber}, empty heading drop zone`;
  return `<button id="passage-matching-zone-${escapeAttribute(zone.questionId)}" type="button" class="matching-heading-dropzone${zone.active ? ' is-active' : ''}" data-passage-matching-zone="${escapeAttribute(zone.questionId)}" data-matching-heading-group="${escapeAttribute(zone.groupId)}" data-matching-heading-option="${escapeAttribute(zone.optionValue)}" data-matching-heading-display="${escapeAttribute(display)}" aria-label="${escapeAttribute(accessibleName)}" data-annotation-ui="true"${hasAnswer ? ' draggable="true"' : ''}></button>`;
};

/** Adds answer zones only when every question in a heading group maps unambiguously
 * to a labelled section in the stored passage. The original passage text is untouched. */
export const renderMatchingHeadingPassage = (html: string, groups: MatchingHeadingZoneGroup[]) => {
  if (!html || typeof DOMParser === 'undefined') {
    return { html, mappedGroupIds: new Set<string>() };
  }

  let renderedHtml = html.replace(/\[\[HEADING:\s*(\d+)\s*\]\]/gi, (_match, number) => `<span data-heading-gap-marker="${number}" aria-hidden="true"></span>`)
    .replace(/\[\[HEADING:[^\]]*\]\]/gi, '');
  const mappedGroupIds = new Set<string>();

  groups.forEach((group) => {
    if (!group.zones.length || group.zones.some((zone) => !zone.sectionLabel && !zone.markerQuestionNumber)) return;
    const document = new DOMParser().parseFromString(renderedHtml, 'text/html');
    const root = document.body;
    const markers = getSectionMarkers(root);
    const usedMarkers = new Set<Element>();
    const mapped = group.zones.map((zone) => {
      const matches = zone.markerQuestionNumber
        ? Array.from(root.querySelectorAll(`[data-heading-gap-marker="${zone.markerQuestionNumber}"]`)).map((element) => ({ element, label: '' }))
        : markers.filter((marker) => marker.label === zone.sectionLabel);
      if (matches.length !== 1 || usedMarkers.has(matches[0].element)) return null;
      usedMarkers.add(matches[0].element);
      return { zone, marker: matches[0].element };
    });

    if (mapped.some((item) => !item)) return;

    mapped.forEach((item) => {
      if (item!.zone.markerQuestionNumber) item!.marker.insertAdjacentHTML('afterend', buildDropZoneHtml(item!.zone));
      else insertDropZoneAfterLabel(item!.marker, item!.zone.sectionLabel!, buildDropZoneHtml(item!.zone));
    });
    renderedHtml = root.innerHTML;
    mappedGroupIds.add(group.groupId);
  });

  return { html: renderedHtml, mappedGroupIds };
};
