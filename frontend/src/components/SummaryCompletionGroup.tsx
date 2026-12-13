import React from 'react';
import { renderFormattedBlockText, renderFormattedText, splitQuestionInstruction } from '../utils/renderFormattedText';
import { findReadingBlankMarkers, mapReadingBlankMarkers, normalizeReadingBlankText } from '../utils/readingBlankMarkers';
import ReadingNumberedAnswerInput from './ReadingNumberedAnswerInput';

interface SummaryCompletionGroupProps {
  questions: any[];
  values: Record<string, any>;
  onChange: (questionId: string, value: any) => void;
  mode?: 'dark' | 'light';
  onActivateQuestion?: (questionId: string) => void;
  activeQuestionId?: string | null;
  groupInstruction?: string;
  onPasteText?: (event: React.ClipboardEvent<HTMLInputElement>) => string | null;
  numberedReadingInputs?: boolean;
  numberedListeningInputs?: boolean;
  readOnly?: boolean;
}

const optionLineRe = /^\s*([A-Z])[\.\)]?\s+(.+?)\s*$/;
// Kept for the option-based drag/drop variant; plain text blanks use the shared parser below.
const blankTokenRe = /\b(\d{1,2})\s*[\.\)]?\s*(?:\[\s*blank\s*\]|\.{3,}|_+|-+|…+)/gi;

const restoreTargetBlank = (question: any) =>
  String(question.question_text || '').replace('[blank]', `${question.question_number}........`);

const canonicalizeSummaryText = (text: string) => normalizeReadingBlankText(text);

const splitTableRow = (line: string) => {
  const trimmed = line.trim();

  if (trimmed.includes('|')) {
    const isWrappedMarkdownRow = trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.slice(1, -1).includes('|');

    if (isWrappedMarkdownRow) {
      return trimmed.slice(1, -1).split('|').map((cell) => cell.trim());
    }

    if (trimmed.startsWith('|')) {
      return ['', ...trimmed.slice(1).replace(/\|\s*$/, '').split('|').map((cell) => cell.trim())];
    }

    return trimmed.replace(/\|\s*$/, '').split('|').map((cell) => cell.trim());
  }

  if (line.includes('\t')) {
    return line.split('\t').map((cell) => cell.trim());
  }

  return null;
};

const tableSeparatorRe = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/;

const parseTableRows = (source: string) => {
  const rows: string[][] = [];
  let lastTableRow: string[] | null = null;

  source
    .split('\n')
    .map((line) => line.trimEnd())
    .forEach((line) => {
      if (!line.trim() || tableSeparatorRe.test(line)) return;

      const row = splitTableRow(line);

      if (!row || row.length < 2) {
        if (lastTableRow && line.trim()) {
          const targetIndex = Math.max(lastTableRow.length - 1, 0);
          lastTableRow[targetIndex] = [lastTableRow[targetIndex], line.trim()].filter(Boolean).join('\n');
        }
        return;
      }

      const previous = rows[rows.length - 1];
      const isContinuationRow = previous && row[0] === '' && row.slice(1).some(Boolean);

      if (isContinuationRow) {
        row.slice(1).forEach((cell, index) => {
          if (!cell) return;
          const targetIndex = index + 1;
          previous[targetIndex] = [previous[targetIndex], cell].filter(Boolean).join('\n\n');
        });
        lastTableRow = previous;
        return;
      }

      rows.push(row);
      lastTableRow = row;
    });

  if (rows.length < 2) return null;

  const columnCount = Math.max(...rows.map((row) => row?.length || 0));

  return rows.map((row) => {
    const padded = [...(row || [])];
    while (padded.length < columnCount) padded.push('');
    return padded;
  });
};

const normalizeIeltsTableRows = (rows: string[][]) => {
  const columnCount = Math.max(...rows.map((row) => row.length));

  return rows.map((row) => {
    const trimmed = row.map((cell) => cell.trim());

    if (trimmed.length === columnCount) return trimmed;

    const hasDayCell = /^day\s*\d+/i.test(trimmed[0] || '');
    if (columnCount === 4 && trimmed.length === 3 && hasDayCell) {
      return [trimmed[0], trimmed[1], trimmed[2], ''];
    }

    const padded = [...trimmed];
    while (padded.length < columnCount) padded.push('');
    return padded;
  });
};

const isTitleRow = (row: string[]) => {
  const filledCells = row.filter((cell) => cell.trim());
  return filledCells.length === 1 && !new RegExp(blankTokenRe.source, 'i').test(filledCells[0]);
};

const isHeaderRow = (row: string[]) => {
  const normalized = row.map((cell) => cell.trim().toLowerCase());
  return normalized.includes('activity') && normalized.includes('notes');
};

const parseTableSegment = (source: string) => {
  const lines = source.split('\n');
  const firstTableLineIndex = lines.findIndex((line) => Boolean(splitTableRow(line)) || tableSeparatorRe.test(line));

  if (firstTableLineIndex >= 0) {
    const rows = parseTableRows(lines.slice(firstTableLineIndex).join('\n'));

    if (rows) {
      return {
        rows: normalizeIeltsTableRows(rows),
        beforeLines: lines.slice(0, firstTableLineIndex).map((line) => line.trim()).filter(Boolean),
        afterLines: [],
      };
    }
  }

  const groups: Array<{ start: number; end: number; lines: string[] }> = [];
  let current: { start: number; end: number; lines: string[] } | null = null;

  lines.forEach((line, index) => {
    const isTableLike = Boolean(splitTableRow(line)) || tableSeparatorRe.test(line);

    if (isTableLike) {
      if (!current) {
        current = { start: index, end: index, lines: [line] };
      } else {
        current.end = index;
        current.lines.push(line);
      }
      return;
    }

    if (current) {
      groups.push(current);
      current = null;
    }
  });

  if (current) groups.push(current);

  const parsedGroups = groups
    .map((group) => ({ group, rows: parseTableRows(group.lines.join('\n')) }))
    .filter((item): item is { group: { start: number; end: number; lines: string[] }; rows: string[][] } => Boolean(item.rows));

  if (!parsedGroups.length) return null;

  const best = parsedGroups.sort((a, b) => b.rows.length - a.rows.length)[0];

  return {
    rows: normalizeIeltsTableRows(best.rows),
    beforeLines: lines.slice(0, best.group.start).map((line) => line.trim()).filter(Boolean),
    afterLines: lines.slice(best.group.end + 1).map((line) => line.trim()).filter(Boolean),
  };
};

const splitSummarySegments = (questions: any[]) => {
  const groups = new Map<string, { source: string; questions: any[] }>();

  questions.forEach((question) => {
    const source = question.extra_data_json?.bulk_source || restoreTargetBlank(question);
    const key = canonicalizeSummaryText(source);
    const current = groups.get(key);

    if (current) {
      current.questions.push(question);
    } else {
      groups.set(key, { source, questions: [question] });
    }
  });

  return Array.from(groups.values()).map((segment) => ({
    ...segment,
    questions: segment.questions.sort((a, b) => Number(a.question_number) - Number(b.question_number)),
  }));
};

const optionLetter = (index: number) => String.fromCharCode(65 + index);

const getSegmentRange = (questions: any[]) => {
  const ordered = [...questions].sort((a, b) => Number(a.question_number) - Number(b.question_number));
  const first = ordered[0]?.question_number;
  const last = ordered[ordered.length - 1]?.question_number;

  if (!first) return '';
  return first === last ? `Question ${first}` : `Questions ${first}-${last}`;
};

const getInstructionRange = (instruction: string) => {
  const match = instruction.match(/questions?\s*(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?/i);

  if (!match) return null;

  const start = Number(match[1]);
  const end = Number(match[2] || match[1]);

  return start && end ? { start, end } : null;
};

const instructionMatchesQuestions = (instruction: string, questions: any[]) => {
  const range = getInstructionRange(instruction);

  if (!range) return false;

  return questions.some((question) => {
    const number = Number(question.question_number);
    return number >= range.start && number <= range.end;
  });
};

const getSegmentInstruction = (questions: any[], groupInstruction = '') => {
  const explicitInstruction = questions.find((question) =>
    question.extra_data_json?.bulk_instruction || question.instruction
  );
  const instruction = explicitInstruction?.extra_data_json?.bulk_instruction || explicitInstruction?.instruction || '';

  if (instruction) return instruction;
  if (groupInstruction && instructionMatchesQuestions(groupInstruction, questions)) return groupInstruction;

  return '';
};

const formatInstructionLines = (instruction: string, fallbackHeading: string) => {
  const splitInstruction = splitQuestionInstruction(instruction);
  const normalized = (splitInstruction.body || instruction)
    .replace(/\s+/g, ' ')
    .replace(/\.([A-Z])/g, '. $1')
    .trim();

  if (!normalized) return { heading: splitInstruction.heading || fallbackHeading, lines: [] };

  const match = normalized.match(/^(Questions?\s*\d{1,2}(?:\s*[–-]\s*\d{1,2})?)(.*)$/i);
  const heading = splitInstruction.heading || match?.[1]?.replace(/\s*[–-]\s*/g, '-') || fallbackHeading;
  const body = (match?.[2] || normalized).trim();
  const lines = body
    .replace(/\s+(Complete|Write|Choose|Answer|Label|Match|Do|Which)\b/g, '\n$1')
    .replace(/\.\s+(Write|Choose|Answer|Label|Match|Do|Which)\b/g, '.\n$1')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return { heading, lines };
};

const extractOptionBank = (source: string) => {
  const lineOptions = source
    .split('\n')
    .map((line) => line.match(optionLineRe))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({ letter: match[1].toUpperCase(), text: match[2].trim() }));
  if (lineOptions.length) return lineOptions;

  // Older uploads can arrive with the lettered word bank flattened into one line.
  // Only recognize a consecutive A–H style run, avoiding ordinary capitalized prose.
  let sourceOffset = 0;
  for (const line of source.split('\n')) {
    const labels = [...line.matchAll(/(?:^|\s)([A-Z])[.)]?\s+/g)];
    for (let start = 0; start < labels.length; start += 1) {
      const run: RegExpMatchArray[] = [labels[start]];
      for (let index = start + 1; index < labels.length; index += 1) {
        const priorLetter = run[run.length - 1][1].charCodeAt(0);
        if (labels[index][1].charCodeAt(0) !== priorLetter + 1) break;
        run.push(labels[index]);
      }
      if (run.length < 3) continue;
      return run.map((label, index) => {
        const labelStart = label.index! + (label[0].startsWith(' ') ? 1 : 0);
        const textStart = label.index! + label[0].length;
        const next = run[index + 1];
        const textEnd = next ? next.index! + (next[0].startsWith(' ') ? 1 : 0) : line.length;
        return { letter: label[1], text: line.slice(textStart, textEnd).trim(), _start: sourceOffset + labelStart };
      }).filter((option) => Boolean(option.text));
    }
    sourceOffset += line.length + 1;
  }
  return [];
};

const stripSummaryOptionBank = (source: string) => {
  const optionLines = source.split('\n');
  const firstOptionLine = optionLines.findIndex((line) => optionLineRe.test(line.trim()));
  if (firstOptionLine >= 0) return optionLines.slice(0, firstOptionLine).join('\n').trimEnd();

  const flattened = extractOptionBank(source) as Array<SummaryOption & { _start?: number }>;
  const firstInline = flattened.find((option) => Number.isInteger(option._start));
  if (firstInline?._start === undefined) return source;
  return source.slice(0, firstInline._start).trimEnd();
};

const getDropdownOptionBank = (questions: any[], source: string) => {
  const options = questions.find((question) =>
    question.question_type === 'SUMMARY_COMPLETION_OPTIONS' &&
    Array.isArray(question.options_json) &&
    question.options_json.length > 0
  )?.options_json;

  if (Array.isArray(options) && options.length > 0) {
    return options.map((option: string, index: number) => ({
      letter: optionLetter(index),
      text: option,
    }));
  }

  return extractOptionBank(source);
};

type SummaryOption = { letter: string; text: string };

const normalizeOptionAnswer = (value: unknown, options: SummaryOption[]) => {
  const answer = String(value ?? '').trim();
  if (!answer) return '';
  const byLetter = options.find((option) => option.letter.toLowerCase() === answer.toLowerCase());
  if (byLetter) return byLetter.letter;
  return options.find((option) => option.text.toLowerCase() === answer.toLowerCase())?.letter || '';
};

const parseSummaryTitle = (source: string, questions: any[]) => {
  const lines = source.split('\n');
  const titleIndex = lines.findIndex((line) => Boolean(line.trim()));
  const titleLine = titleIndex >= 0 ? lines[titleIndex].trim() : '';
  const metadata = questions.find((question) => question.extra_data_json?.summary_title || question.extra_data_json?.section_heading)?.extra_data_json;
  const explicitTitle = String(metadata?.summary_title || '').trim();
  const sectionTitle = String(metadata?.section_heading || '').trim();
  const markedTitle = titleLine.match(/^(?:#{1,3}\s+|\*\*)(.+?)(?:\*\*)?$/)?.[1]?.replace(/\*+$/, '').trim() || '';
  const validSectionTitle = sectionTitle.length > 0 && sectionTitle.length <= 120 && !blankTokenRe.test(sectionTitle);
  blankTokenRe.lastIndex = 0;
  const title = explicitTitle || (validSectionTitle ? sectionTitle : '') || markedTitle || (sectionTitle && titleLine.length <= 120 && !blankTokenRe.test(titleLine) ? titleLine : '');
  blankTokenRe.lastIndex = 0;
  if (!title) return { title: '', content: source };
  if (titleLine.replace(/^#{1,3}\s+|\*\*/g, '').replace(/\*+$/, '').trim().toLowerCase() === title.toLowerCase()) {
    lines.splice(titleIndex, 1);
  }
  return { title, content: lines.join('\n').replace(/^\s*\n/, '') };
};

const SummaryCompletionOptionsSegment = ({
  segment,
  options,
  values,
  onChange,
  onActivateQuestion,
  heading,
  lines,
  segmentKey,
  activeQuestionId,
}: {
  segment: { source: string; questions: any[] };
  options: SummaryOption[];
  values: Record<string, any>;
  onChange: (questionId: string, value: any) => void;
  onActivateQuestion?: (questionId: string) => void;
  heading: string;
  lines: string[];
  segmentKey: string;
  activeQuestionId?: string | null;
}) => {
  const [keyboardChoice, setKeyboardChoice] = React.useState<{ letter: string; sourceQuestionId?: string } | null>(null);
  const [dragging, setDragging] = React.useState<{ letter: string; sourceQuestionId?: string } | null>(null);
  const questionsByNumber = new Map(segment.questions.map((question) => [Number(question.question_number), question]));
  const assigned = new Set(segment.questions.map((question) => normalizeOptionAnswer(values[question.id], options)).filter(Boolean));
  const allowReuse = segment.questions.some((question) => question.extra_data_json?.allow_option_reuse === true);
  const available = allowReuse ? options : options.filter((option) => !assigned.has(option.letter));
  const { title, content: sourceWithoutOptions } = parseSummaryTitle(stripSummaryOptionBank(segment.source), segment.questions);
  const content = sourceWithoutOptions.replace(/\n\s*(?:Answer\s*Key|Answers)\s*:?[\s\S]*$/i, '').trimEnd();
  const marker = new RegExp(blankTokenRe.source, 'gi');

  const commitDrop = (targetQuestionId: string, payload: { letter: string; sourceQuestionId?: string }) => {
    const target = segment.questions.find((question) => String(question.id) === String(targetQuestionId));
    const selectedOption = options.find((option) => option.letter === payload.letter);
    if (!target || !selectedOption) return;
    const sourceQuestion = payload.sourceQuestionId
      ? segment.questions.find((question) => String(question.id) === String(payload.sourceQuestionId))
      : null;
    if (payload.sourceQuestionId && !sourceQuestion) return;
    if (sourceQuestion?.id === target.id) return;

    const targetCurrent = normalizeOptionAnswer(values[target.id], options);
    if (!allowReuse && !sourceQuestion && assigned.has(payload.letter) && targetCurrent !== payload.letter) return;

    if (sourceQuestion) onChange(String(sourceQuestion.id), targetCurrent || '');
    onChange(String(target.id), payload.letter);
    setKeyboardChoice(null);
    onActivateQuestion?.(String(target.id));
  };

  const readDragPayload = (event: React.DragEvent) => {
    try {
      const encoded = event.dataTransfer.getData('application/x-jawaaf-summary-option');
      return encoded ? JSON.parse(encoded) as { letter: string; sourceQuestionId?: string } : dragging;
    } catch {
      return dragging;
    }
  };

  const onDragStart = (event: React.DragEvent, payload: { letter: string; sourceQuestionId?: string }) => {
    setDragging(payload);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/x-jawaaf-summary-option', JSON.stringify(payload));
    event.dataTransfer.setData('text/plain', options.find((option) => option.letter === payload.letter)?.text || payload.letter);
  };

  const dropZone = (question: any) => {
    const questionId = String(question.id);
    const letter = normalizeOptionAnswer(values[question.id], options);
    const option = options.find((candidate) => candidate.letter === letter);
    const active = String(activeQuestionId || '') === questionId;
    const zoneClass = `inline-flex min-w-[4.25rem] min-h-[2rem] max-w-full items-center justify-center rounded-[4px] border border-dashed px-2 py-0.5 align-baseline text-center text-[14px] leading-5 transition-colors ${active ? 'border-[#438BC8] border-2' : 'border-[#8b8b8b]'} ${option ? 'bg-white' : 'bg-transparent'}`;
    return (
      <button
        type="button"
        key={questionId}
        id={`question-${questionId}`}
        data-summary-option-zone={questionId}
        aria-label={`Question ${question.question_number}${option ? `, ${option.text}` : ', empty drop zone'}`}
        className={zoneClass}
        onClick={() => {
          onActivateQuestion?.(questionId);
          if (keyboardChoice) commitDrop(questionId, keyboardChoice);
          else if (letter) onChange(questionId, '');
        }}
        onFocus={() => onActivateQuestion?.(questionId)}
        onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }}
        onPointerUp={() => {
          if (dragging && dragging.sourceQuestionId !== questionId) {
            commitDrop(questionId, dragging);
            setDragging(null);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          const payload = readDragPayload(event);
          if (payload) commitDrop(questionId, payload);
          setDragging(null);
        }}
        draggable={Boolean(option)}
        onPointerDown={() => option && setDragging({ letter, sourceQuestionId: questionId })}
        onDragStart={(event) => option && onDragStart(event, { letter, sourceQuestionId: questionId })}
        onDragEnd={() => setDragging(null)}
      >
        {option ? <span className="break-words">{option.text}</span> : question.question_number}
      </button>
    );
  };

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = marker.exec(content)) !== null) {
    const number = Number(match[1]);
    const question = questionsByNumber.get(number);
    if (match.index > lastIndex) parts.push(<React.Fragment key={`${segmentKey}-text-${lastIndex}`}>{renderFormattedBlockText(content.slice(lastIndex, match.index), `${segmentKey}-text-${lastIndex}`)}</React.Fragment>);
    parts.push(question ? <React.Fragment key={`${segmentKey}-zone-${number}`}>{dropZone(question)}</React.Fragment> : <React.Fragment key={`${segmentKey}-unknown-${number}`}>{match[0]}</React.Fragment>);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < content.length) parts.push(<React.Fragment key={`${segmentKey}-text-${lastIndex}`}>{renderFormattedBlockText(content.slice(lastIndex), `${segmentKey}-text-${lastIndex}`)}</React.Fragment>);

  return (
    <section className="bg-white font-times text-[#05162E]" aria-label={heading}>
      <header className="mb-4">
        <h3 className="text-[17px] font-bold">{renderFormattedText(heading, `${segmentKey}-heading`)}</h3>
        {lines.length > 0 && <div className="mt-2 space-y-1 text-[14px] leading-[1.4]">{lines.map((line, index) => <p key={index}>{renderFormattedText(line)}</p>)}</div>}
      </header>
      {title && <h4 className="mb-4 text-center text-[16px] font-bold">{renderFormattedText(title, `${segmentKey}-title`)}</h4>}
      <div className="whitespace-pre-wrap text-[15px] leading-[1.55]">{parts}</div>
      <div
        id={`summary-option-bank-${segmentKey}`}
        className="mt-5 flex min-h-9 flex-wrap items-center gap-2"
        aria-label="Available answer options"
        onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }}
        onPointerUp={() => {
          if (dragging?.sourceQuestionId) onChange(String(dragging.sourceQuestionId), '');
          setDragging(null);
        }}
        onDrop={(event) => {
          event.preventDefault();
          const payload = readDragPayload(event);
          if (payload?.sourceQuestionId) onChange(String(payload.sourceQuestionId), '');
          setDragging(null);
        }}
      >
        {available.map((option) => {
          const selected = keyboardChoice?.letter === option.letter && !keyboardChoice.sourceQuestionId;
          return (
            <button
              type="button"
              key={option.letter}
              draggable
              aria-pressed={selected}
              aria-label={`Answer option: ${option.text}`}
              className={`rounded-[4px] border px-2.5 py-1 text-[14px] font-normal leading-5 text-[#05162E] ${selected ? 'border-[#438BC8] outline outline-1 outline-[#438BC8]' : 'border-[#9a9a9a]'} bg-white`}
              onClick={() => setKeyboardChoice(selected ? null : { letter: option.letter })}
              onPointerDown={() => setDragging({ letter: option.letter })}
              onDragStart={(event) => onDragStart(event, { letter: option.letter })}
              onDragEnd={() => setDragging(null)}
            >
              {option.text}
            </button>
          );
        })}
        {segment.questions.some((question) => normalizeOptionAnswer(values[question.id], options)) && (
          <span className="sr-only">Drag an assigned answer here to remove it.</span>
        )}
      </div>
    </section>
  );
};

export const SummaryCompletionGroup = ({
  questions,
  values,
  onChange,
  mode = 'light',
  onActivateQuestion,
  activeQuestionId,
  groupInstruction = '',
  onPasteText,
  numberedReadingInputs = false,
  numberedListeningInputs = false,
  readOnly = false,
}: SummaryCompletionGroupProps) => {
  const orderedQuestions = [...questions].sort((a, b) => Number(a.question_number) - Number(b.question_number));
  const questionNumbers = orderedQuestions.map((question) => question.question_number);
  const questionByNumber = new Map(orderedQuestions.map((question) => [Number(question.question_number), question]));
  const segments = splitSummarySegments(orderedQuestions);
  const isDark = mode === 'dark';
  const optionsOnlyGroup = orderedQuestions.length > 0 && orderedQuestions.every((question) => question.question_type === 'SUMMARY_COMPLETION_OPTIONS');
  const useNumberedInputs = numberedReadingInputs || (numberedListeningInputs && !optionsOnlyGroup);

  const inputClass = isDark
    ? 'inline-block w-32 mx-1 bg-slate-950 border-b-2 border-slate-600 focus:border-emerald-500 text-white px-2 py-0.5 text-center outline-none rounded-t-sm text-[14px] font-times'
    : 'inline-block w-36 mx-1 bg-slate-50 border-b-2 border-slate-300 focus:border-[#1E3A6E] text-[#05162E] px-2 py-0.5 text-center outline-none rounded-t-sm text-[14px] font-times';

  const selectClass = isDark
    ? 'inline-block min-w-32 mx-1 bg-slate-950 border-2 border-slate-700 focus:border-emerald-500 text-white px-2 py-0.5 rounded-lg outline-none text-[14px] font-times'
    : 'inline-block min-w-36 mx-1 bg-slate-50 border-2 border-slate-200 focus:border-[#1E3A6E] text-[#05162E] px-2 py-0.5 rounded-lg outline-none text-[14px] font-times';

  const textClass = useNumberedInputs
    ? 'text-[15px] text-black leading-6 font-sans'
    : isDark
    ? 'text-[15px] text-slate-300 leading-[1.25] font-times'
    : 'text-[15px] text-[#05162E] leading-[1.25] font-medium font-times';

  const panelClass = optionsOnlyGroup
    ? 'font-times'
    : useNumberedInputs
    ? 'font-sans'
    : isDark
    ? 'p-6 rounded-2xl border-2 bg-slate-900 border-[#1E3A6E]/40 shadow-lg font-times'
    : 'bg-white border border-slate-200 rounded-2xl p-6 shadow-sm font-times';

  const renderTextWithBlanks = (source: string, segmentKey: string, mapping: any, markerCursor: { value: number }) => {
    const parts: React.ReactNode[] = [];
    const sourceOptionBank = extractOptionBank(source);
    let lastIndex = 0;
    const pushFormattedText = (text: string, key: string) => {
      if (!text) return;
      parts.push(...(renderFormattedBlockText(text, key) || []));
    };

    const pasteTextIntoInput = (
      event: React.ClipboardEvent<HTMLInputElement>,
      answerKey: string
    ) => {
      if (!onPasteText) return;

      const pasteText = onPasteText(event);
      if (pasteText === null) return;

      const input = event.currentTarget;
      const currentValue = String(values[answerKey] || '');
      const start = input.selectionStart ?? currentValue.length;
      const end = input.selectionEnd ?? currentValue.length;
      const nextValue = `${currentValue.slice(0, start)}${pasteText}${currentValue.slice(end)}`;
      onChange(answerKey, nextValue);

      window.requestAnimationFrame(() => {
        const cursor = start + pasteText.length;
        input.setSelectionRange(cursor, cursor);
      });
    };

    const markers = findReadingBlankMarkers(source, questionNumbers);
    markers.forEach((marker, markerIndex) => {
      const orderedMarker = mapping.markers[markerCursor.value++];
      // Explicit blank numbers are the strongest link to a scored question.
      // Use them directly so line-by-line rendering cannot drift from the
      // segment's marker list when source formatting differs between lines.
      const mappedMarker = marker.number !== null
        ? { question: questionByNumber.get(Number(marker.number)) || orderedMarker?.question }
        : orderedMarker;
      const question = mappedMarker?.question;
      const number = question?.question_number ?? marker.number;

      pushFormattedText(source.slice(lastIndex, marker.start), `${segmentKey}-text-${lastIndex}`);

      if (question) {
        const isDropdown = question.question_type === 'SUMMARY_COMPLETION_OPTIONS';
        const answerKey = question.id || `q-${question.question_number}`;
        const dropdownOptions = question.options_json?.length
          ? question.options_json.map((option: string, optionIndex: number) => ({
            letter: optionLetter(optionIndex),
            text: option,
          }))
          : sourceOptionBank;
        parts.push(
          <React.Fragment key={`${segmentKey}-${answerKey}-${marker.start}-${markerIndex}`}>
            {isDropdown ? (
              <>
                <span className={isDark ? 'font-bold text-white' : 'font-black text-[#05162E]'}>{number}</span>
              <select
                id={`question-${answerKey}`}
                value={values[answerKey] || ''}
                onFocus={() => onActivateQuestion?.(answerKey)}
                onChange={(event) => onChange(answerKey, event.target.value)}
                className={selectClass}
              >
                <option value="">Select</option>
                {dropdownOptions.map((option: { letter: string; text: string }) => (
                  <option key={option.letter} value={option.text}>{option.letter}</option>
                ))}
              </select>
              </>
            ) : (
              useNumberedInputs ? (
                <ReadingNumberedAnswerInput
                  questionId={String(answerKey)}
                  questionNumber={question.question_number}
                  variant={numberedListeningInputs ? 'listening' : 'reading'}
                  value={values[answerKey] || ''}
                  onActivateQuestion={onActivateQuestion}
                  onChange={(nextValue) => onChange(answerKey, nextValue)}
                  onPaste={onPasteText ? (event) => pasteTextIntoInput(event, answerKey) : undefined}
                  readOnly={readOnly}
                  className="mx-1"
                />
              ) : (
                <>
                  <span className={isDark ? 'font-bold text-white' : 'font-black text-[#05162E]'}>{number}</span>
                  <input
                    id={`question-${answerKey}`}
                    type="text"
                    value={values[answerKey] || ''}
                    onFocus={() => onActivateQuestion?.(answerKey)}
                    onChange={(event) => onChange(answerKey, event.target.value)}
                    onPaste={(event) => pasteTextIntoInput(event, answerKey)}
                    data-reading-answer={onPasteText ? 'true' : undefined}
                    className={inputClass}
                  />
                </>
              )
            )}
          </React.Fragment>
        );
      } else {
        // Extra ellipses or punctuation without a corresponding scored question
        // stay as source text; they are not guessed to belong to another answer.
        pushFormattedText(source.slice(marker.start, marker.end), `${segmentKey}-missing-${marker.start}`);
      }

      lastIndex = marker.end;
    });

    pushFormattedText(source.slice(lastIndex), `${segmentKey}-text-${lastIndex}`);
    return parts;
  };

  const renderFallbackInputs = (segment: { source: string; questions: any[] }, segmentKey: string, mapping: any) => {
    const { unmappedQuestions } = mapping;
    if (mapping.unmappedMarkers.length > 0) {
      console.warn('[Reading answer input integrity]', {
        questionIds: segment.questions.map((question) => question.id),
        expected: segment.questions.length,
        inline: mapping.markers.filter((marker: any) => marker.question).length,
        fallback: unmappedQuestions.length,
        unmappedMarkers: mapping.unmappedMarkers.length,
      });
    }
    if (!unmappedQuestions.length) return null;

    return (
      <div className="mt-4 space-y-3" aria-label="Additional answer fields">
        {unmappedQuestions.map((question: any) => {
          const answerKey = String(question.id);
          return (
            <div key={`${segmentKey}-fallback-${answerKey}`} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] leading-6 text-black">
              <ReadingNumberedAnswerInput
                questionId={answerKey}
                questionNumber={question.question_number}
                variant={numberedListeningInputs ? 'listening' : 'reading'}
                value={values[answerKey] || ''}
                onActivateQuestion={onActivateQuestion}
                onChange={(nextValue) => onChange(answerKey, nextValue)}
                onPaste={onPasteText ? (event) => {
                  const pasteText = onPasteText(event);
                  if (pasteText === null) return;
                  const input = event.currentTarget;
                  const currentValue = String(values[answerKey] || '');
                  const start = input.selectionStart ?? currentValue.length;
                  const end = input.selectionEnd ?? currentValue.length;
                  onChange(answerKey, `${currentValue.slice(0, start)}${pasteText}${currentValue.slice(end)}`);
                } : undefined}
                readOnly={readOnly}
              />
            </div>
          );
        })}
      </div>
    );
  };

  const renderSpacedQuestionLines = (source: string, segmentKey: string, mapping: any, markerCursor: { value: number }) => {
    const lines = source.split('\n');
    const numberedMarkerLineCount = lines.filter((line) => {
      const isNumberedPrompt = /^\s*(?:[-*•]\s*)?(?:Q(?:uestion)?\s*)?\d{1,3}[.)]?\s+/.test(line);
      const isBulletedPrompt = /^\s*[•*–—-]\s+/.test(line);
      return (isNumberedPrompt || isBulletedPrompt) && findReadingBlankMarkers(line, questionNumbers).length > 0;
    }).length;

    // Only change layout when the source is clearly a list of numbered answer
    // prompts. Continuous summary prose keeps its original line wrapping.
    if (numberedMarkerLineCount < 2) {
      return <div className={`${textClass} whitespace-pre-wrap`}>{renderTextWithBlanks(source, segmentKey, mapping, markerCursor)}</div>;
    }

    return (
      <div className={`${textClass} space-y-4`}>
        {lines.map((originalLine, lineIndex) => {
          if (!originalLine.trim()) return <div key={`${segmentKey}-line-${lineIndex}`} aria-hidden="true" className="h-2" />;

          let line = originalLine;
          const prefixMatch = line.match(/^(\s*)([-*•]\s*)?((?:Q(?:uestion)?\s*)?\d{1,3}[.)]?)\s+/);
          if (prefixMatch && findReadingBlankMarkers(line, questionNumbers).length > 0) {
            const leadingNumber = Number(prefixMatch[3].match(/\d{1,3}/)?.[0]);
            const mappedQuestion = mapping.markers[markerCursor.value]?.question;
            if (mappedQuestion && Number(mappedQuestion.question_number) === leadingNumber) {
              line = `${prefixMatch[1]}${prefixMatch[2] || ''}${line.slice(prefixMatch[0].length)}`;
            }
          }

          return (
            <div key={`${segmentKey}-line-${lineIndex}`} className="min-h-7">
              {renderTextWithBlanks(line, `${segmentKey}-line-${lineIndex}`, mapping, markerCursor)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className={panelClass}>
      <div className="space-y-8">
        {segments.map((segment, segmentIndex) => {
          const firstQuestionNumber = Number(segment.questions[0]?.question_number);
          const lastQuestionNumber = Number(segment.questions[segment.questions.length - 1]?.question_number);
          const source = numberedListeningInputs
            ? segment.source.split('\n').filter((line) => {
              const comparableLine = line.trim().replace(/^#{1,3}\s*/, '').replace(/^\*\*|\*\*$/g, '').trim();
              const rangeHeading = comparableLine.match(/^questions?\s+(\d{1,3})\s*[-–]\s*(\d{1,3})$/i);
              return !rangeHeading || Number(rangeHeading[1]) !== firstQuestionNumber || Number(rangeHeading[2]) !== lastQuestionNumber;
            }).join('\n')
            : segment.source;
          const mapping = mapReadingBlankMarkers(source, segment.questions);
          const markerCursor = { value: 0 };
          const tableSegment = parseTableSegment(source);
          const fallbackHeading = getSegmentRange(segment.questions);
          const instruction = getSegmentInstruction(segment.questions, groupInstruction);
          const { heading, lines } = formatInstructionLines(instruction, fallbackHeading);
          const rangeKey = heading.toLowerCase().replace(/[^a-z0-9]/g, '');
          const optionInstructionLines = lines.filter((line) => line.replace(/\*/g, '').toLowerCase().replace(/[^a-z0-9]/g, '') !== rangeKey);
          const dropdownOptionBank = getDropdownOptionBank(segment.questions, source);
          if (segment.questions.every((question) => question.question_type === 'SUMMARY_COMPLETION_OPTIONS')) {
            return (
              <SummaryCompletionOptionsSegment
                key={`${segmentIndex}-${segment.questions[0]?.id || 'summary-options'}`}
                segment={segment}
                options={dropdownOptionBank}
                values={values}
                onChange={onChange}
                onActivateQuestion={onActivateQuestion}
                heading={heading}
                lines={optionInstructionLines}
                segmentKey={`${segmentIndex}-${segment.questions[0]?.id || 'summary-options'}`}
                activeQuestionId={activeQuestionId}
              />
            );
          }
          const instructionBlock = (
            <div className={segmentIndex === 0 ? 'mb-4' : 'mb-4 border-t border-slate-200 pt-5'}>
              <h3 className={`text-[17px] font-bold mb-2 ${isDark ? 'text-white' : 'text-[#05162E]'}`}>
                {renderFormattedText(heading, `summary-heading-${segmentIndex}`)}
              </h3>
              {lines.length > 0 && (
                <div className={`space-y-1 text-[14px] leading-[1.25] ${isDark ? 'text-slate-300' : 'text-[#05162E]'}`}>
                  {lines.map((line, lineIndex) => (
                    <p key={lineIndex}>{renderFormattedText(line)}</p>
                  ))}
                </div>
              )}
              {dropdownOptionBank.length > 0 && (
                <div className={`mt-3.5 rounded-xl border p-3.5 ${isDark
                  ? 'border-slate-700 bg-slate-950/40 text-slate-200'
                  : 'border-[#1E3A6E]/15 bg-[#EFF4FB] text-[#05162E]'
                  }`}>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {dropdownOptionBank.map((option: { letter: string; text: string }) => (
                      <div key={option.letter} className="grid grid-cols-[28px_1fr] gap-2 text-[14px] leading-[1.25]">
                        <span className={isDark ? 'font-black text-white' : 'font-black text-[#1E3A6E]'}>
                          {option.letter}.
                        </span>
                        <span>{renderFormattedText(option.text, `summary-option-${segmentIndex}-${option.letter}`)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );

          if (tableSegment) {
            return (
              <div key={segmentIndex}>
                {instructionBlock}
                {tableSegment.beforeLines.length > 0 && (
                  <div className={`${textClass} mb-3 space-y-1`}>
                    {tableSegment.beforeLines.map((line, lineIndex) => (
                      <div key={lineIndex}>
                        {renderFormattedBlockText(line, `table-before-${segmentIndex}-${lineIndex}`)}
                      </div>
                    ))}
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className={`w-full border-collapse text-left ${isDark ? 'text-slate-300' : 'text-[#05162E]'}`}>
                    <tbody>
                      {tableSegment.rows.map((row, rowIndex) => {
                        if (isTitleRow(row)) {
                          const title = row.find((cell) => cell.trim()) || '';
                          return (
                            <tr key={rowIndex}>
                              <td
                                colSpan={row.length}
                                className={`border px-3.5 py-2.5 text-[16px] font-bold leading-tight ${isDark ? 'border-slate-700 bg-slate-950/40 text-white' : 'border-slate-200 bg-white text-[#05162E]'
                                  }`}
                              >
                                {renderFormattedBlockText(title, `table-title-${segmentIndex}-${rowIndex}`)}
                              </td>
                            </tr>
                          );
                        }

                        const headerRow = isHeaderRow(row);

                        return (
                          <tr key={rowIndex}>
                            {row.map((cell, cellIndex) => (
                              <td
                                key={cellIndex}
                                className={`align-middle border px-3 py-2 leading-[1.25] whitespace-pre-wrap ${isDark
                                  ? 'border-slate-700 bg-slate-950/40'
                                  : 'border-slate-200 bg-white'
                                  } ${headerRow ? 'text-center text-[15px] font-bold' : 'text-[14.5px] font-medium'} ${cellIndex === 0 ? 'w-[15%]' : cellIndex === 1 ? 'w-[25%]' : 'w-[30%]'
                                  }`}
                              >
                                {renderTextWithBlanks(cell, `${segmentIndex}-${rowIndex}-${cellIndex}`, mapping, markerCursor)}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {tableSegment.afterLines.length > 0 && (
                  <div className={`${textClass} mt-4 space-y-2`}>
                    {tableSegment.afterLines.map((line, lineIndex) => (
                      <p key={lineIndex}>{renderFormattedText(line, `table-after-${segmentIndex}-${lineIndex}`)}</p>
                    ))}
                  </div>
                )}
                {renderFallbackInputs(segment, `${segmentIndex}-table`, mapping)}
              </div>
            );
          }

          return (
            <div key={segmentIndex}>
              {instructionBlock}
              {renderSpacedQuestionLines(source, String(segmentIndex), mapping, markerCursor)}
              {renderFallbackInputs(segment, String(segmentIndex), mapping)}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const isSummaryCompletionQuestion = (question: any) =>
  ['FILL_IN_THE_BLANK', 'TABLE_COMPLETION', 'SUMMARY_COMPLETION', 'SUMMARY_COMPLETION_OPTIONS'].includes(question?.question_type);
