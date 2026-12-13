const READING_BLANK_PATTERN = String.raw`(?:(\d{1,3})\s*[.)]?\s*)?(\[\s*blank(?:\s*[:#-]\s*\d{1,3})?\s*\]|\{\{\s*(?:blank|gap)(?:\s*[:#-]\s*\d{1,3})?\s*\}\}|\.{3,}|_{2,}|…+|⋯{2,})`;

/**
 * Finds legacy answer markers without changing ordinary punctuation. A leading
 * question number is treated as part of the marker only when it is in the
 * supplied scored question range.
 */
export const findReadingBlankMarkers = (source, questionNumbers = []) => {
  const validNumbers = new Set(questionNumbers.map(Number).filter(Number.isFinite));
  const matcher = new RegExp(READING_BLANK_PATTERN, 'gi');
  const markers = [];
  let match;

  while ((match = matcher.exec(String(source || ''))) !== null) {
    const raw = match[0];
    const token = match[2];
    const explicitTokenNumber = token.match(/\b(?:blank|gap)\s*[:#-]\s*(\d{1,3})\b/i)?.[1];
    const prefixNumber = match[1] ? Number(match[1]) : null;
    const prefixIsQuestionNumber = prefixNumber !== null
      && (!validNumbers.size || validNumbers.has(prefixNumber));
    const isShortAmbiguousEllipsis = token === '...' || token === '…';
    if (isShortAmbiguousEllipsis && !prefixIsQuestionNumber) continue;
    const tokenOffset = raw.lastIndexOf(token);
    const start = match.index + (prefixIsQuestionNumber ? 0 : tokenOffset);

    markers.push({
      start,
      end: match.index + raw.length,
      text: String(source || '').slice(start, match.index + raw.length),
      number: explicitTokenNumber ? Number(explicitTokenNumber) : (prefixIsQuestionNumber ? prefixNumber : null),
      format: token.startsWith('[') ? 'bracket' : token.startsWith('{{') ? 'structured' : token.startsWith('_') ? 'underscore' : (token.startsWith('…') || token.startsWith('⋯')) ? 'unicode-ellipsis' : 'period-run',
    });
  }

  return markers;
};

/** Stable segment key that treats equivalent legacy blanks as the same gap. */
export const normalizeReadingBlankText = (source, questionNumbers = []) => {
  const text = String(source || '');
  const markers = findReadingBlankMarkers(text, questionNumbers);
  if (!markers.length) return text.replace(/\s+/g, ' ').trim();

  let cursor = 0;
  let normalized = '';
  markers.forEach((marker, index) => {
    normalized += text.slice(cursor, marker.start);
    normalized += `{{reading-blank-${marker.number ?? `ordered-${index + 1}`}}}`;
    cursor = marker.end;
  });
  normalized += text.slice(cursor);
  return normalized.replace(/\s+/g, ' ').trim();
};

/** Assign explicit markers first, then unnumbered markers in question order. */
export const mapReadingBlankMarkers = (source, questions = []) => {
  const orderedQuestions = [...questions].sort((a, b) => Number(a.question_number) - Number(b.question_number));
  const byNumber = new Map(orderedQuestions.map((question) => [Number(question.question_number), question]));
  const markers = findReadingBlankMarkers(source, orderedQuestions.map((question) => question.question_number));
  const claimed = new Set();

  markers.forEach((marker) => {
    if (marker.number === null) return;
    const question = byNumber.get(marker.number);
    if (question && !claimed.has(String(question.id))) {
      marker.question = question;
      marker.mapping = 'explicit';
      claimed.add(String(question.id));
    } else {
      marker.mapping = 'unmapped';
    }
  });

  let nextQuestionIndex = 0;
  markers.forEach((marker) => {
    if (marker.mapping) return;
    while (nextQuestionIndex < orderedQuestions.length && claimed.has(String(orderedQuestions[nextQuestionIndex].id))) {
      nextQuestionIndex += 1;
    }
    const question = orderedQuestions[nextQuestionIndex];
    if (question) {
      marker.question = question;
      marker.mapping = 'ordered';
      claimed.add(String(question.id));
      nextQuestionIndex += 1;
    } else {
      marker.mapping = 'unmapped';
    }
  });

  return {
    markers,
    unmappedQuestions: orderedQuestions.filter((question) => !claimed.has(String(question.id))),
    unmappedMarkers: markers.filter((marker) => marker.mapping === 'unmapped'),
  };
};
